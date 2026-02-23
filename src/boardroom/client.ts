import { GoogleAuth } from "./google-auth";

export interface BoardroomMessage {
    timestamp: string;
    sender: string;
    content: string;
}

export class BoardroomClient {
    private auth: GoogleAuth;
    private docId: string;

    constructor(docId: string, email: string, privateKey: string) {
        this.docId = docId;
        this.auth = new GoogleAuth(email, privateKey, [
            "https://www.googleapis.com/auth/documents",
            "https://www.googleapis.com/auth/drive", // Full drive access for creation/listing
        ]);
    }

    private async fetchWithAuth(url: string, options: RequestInit = {}) {
        const token = await this.auth.getAccessToken();
        const headers = new Headers(options.headers);
        headers.set("Authorization", `Bearer ${token}`);

        const res = await fetch(url, {
            ...options,
            headers,
        });

        if (!res.ok) {
            const text = await res.text();
            throw new Error(`Google API Error ${res.status}: ${text}`);
        }
        return res;
    }

    async readFullText(): Promise<string> {
        const url = `https://docs.googleapis.com/v1/documents/${this.docId}`;
        const res = await this.fetchWithAuth(url);
        const doc: any = await res.json();

        let text = "";
        if (doc.body && doc.body.content) {
            for (const elem of doc.body.content) {
                if (elem.paragraph) {
                    for (const encoded of elem.paragraph.elements) {
                        if (encoded.textRun) {
                            text += encoded.textRun.content;
                        }
                    }
                }
            }
        }
        return text;
    }

    async append(text: string): Promise<void> {
        const url = `https://docs.googleapis.com/v1/documents/${this.docId}:batchUpdate`;
        const body = {
            requests: [
                {
                    insertText: {
                        endOfSegmentLocation: {
                            segmentId: "", // Empty for body
                        },
                        text: text + "\n",
                    },
                },
            ],
        };

        await this.fetchWithAuth(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
    }

    async postMessage(sender: string, content: string): Promise<void> {
        const timestamp = new Date().toISOString();
        const message = `[${timestamp}] [${sender}]: ${content}`;
        await this.append(message);
    }

    // New: Create a document in a specific folder
    async createDocument(title: string, content: string, folderId?: string): Promise<{ id: string, url: string }> {
        // 1. Create the Doc
        const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
        const finalTitle = `Molt-Fund-Research-[${timestamp}] - ${title}`;

        const createUrl = "https://docs.googleapis.com/v1/documents";
        const createRes = await this.fetchWithAuth(createUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: finalTitle })
        });
        const doc: any = await createRes.json();
        const docId = doc.documentId;

        // 2. Insert Initial Content
        if (content) {
            const updateUrl = `https://docs.googleapis.com/v1/documents/${docId}:batchUpdate`;
            await this.fetchWithAuth(updateUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    requests: [{
                        insertText: {
                            endOfSegmentLocation: { segmentId: "" },
                            text: content + "\n"
                        }
                    }]
                })
            });
        }

        // 3. Move to Folder (if provided)
        if (folderId) {
            // Drive API v3: update file parents
            // First get current parents
            const fileUrl = `https://www.googleapis.com/drive/v3/files/${docId}?fields=parents`;
            const fileRes = await this.fetchWithAuth(fileUrl);
            const fileData: any = await fileRes.json();
            const previousParents = fileData.parents ? fileData.parents.join(",") : "";

            const moveUrl = `https://www.googleapis.com/drive/v3/files/${docId}?addParents=${folderId}&removeParents=${previousParents}`;
            await this.fetchWithAuth(moveUrl, { method: "PATCH" });
        }

        return {
            id: docId,
            url: `https://docs.google.com/document/d/${docId}/edit`
        };
    }

    // New: List documents in a folder
    async listDocuments(folderId: string): Promise<{ id: string, name: string, url: string }[]> {
        if (!folderId) return [];

        const query = `'${folderId}' in parents and mimeType = 'application/vnd.google-apps.document' and trashed = false`;
        const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)&orderBy=createdTime desc`;

        const res = await this.fetchWithAuth(url);
        const data: any = await res.json();

        return (data.files || []).map((f: any) => ({
            id: f.id,
            name: f.name,
            url: `https://docs.google.com/document/d/${f.id}/edit`
        }));
    }

    // Robust state-machine parser to handle multi-line Google Doc paragraphs
    parseMessages(fullText: string): BoardroomMessage[] {
        const messages: BoardroomMessage[] = [];

        // Google Docs often inserts vertical tabs (\u000b) or weird carriage returns. Normalize them.
        const normalizedText = fullText.replace(/\u000B/g, '\n');
        const lines = normalizedText.split('\n');

        let currentMsg: BoardroomMessage | null = null;

        // Regex to identify the start of a NEW message
        // Format: [2026-02-23T17:38:34.858Z] [Translator]: Okay team...
        const startRegex = /^\[(.*?)\] \[(.*?)\]: (.*)$/;
        const legacyRegex = /^\[(.*?)\].*?: (.*)$/;

        for (const line of lines) {
            const match = line.match(startRegex);
            const legacyMatch = line.match(legacyRegex);

            if (match) {
                // Save the previous message before starting a new one
                if (currentMsg) messages.push(currentMsg);

                currentMsg = {
                    timestamp: match[1],
                    sender: match[2],
                    content: match[3].trim()
                };
            } else if (legacyMatch && !legacyMatch[0].includes("] [")) {
                // Save the previous message
                if (currentMsg) messages.push(currentMsg);

                currentMsg = {
                    timestamp: new Date().toISOString(),
                    sender: legacyMatch[1],
                    content: legacyMatch[2].trim()
                };
            } else if (currentMsg && line.trim() !== '') {
                // If this line doesn't start a new message, it belongs to the current multi-line message
                currentMsg.content += '\n' + line.trim();
            }
        }

        // Push the very last message in the file
        if (currentMsg) {
            messages.push(currentMsg);
        }

        return messages;
    }
}
