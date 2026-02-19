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
            "https://www.googleapis.com/auth/drive.readonly", // For watching changes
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

    // Simple parser to find messages
    parseMessages(fullText: string): BoardroomMessage[] {
        const lines = fullText.split("\n");
        const messages: BoardroomMessage[] = [];

        // Regex 1: [TIMESTAMP] [SENDER]: CONTENT
        const fullRegex = /^\[(.*?)\].*?\[(.*?)\].*?: (.*)$/;
        // Regex 2: [SENDER]: CONTENT (No timestamp)
        const shortRegex = /^\[(.*?)\].*?: (.*)$/;

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;

            let match = trimmed.match(fullRegex);
            if (match) {
                messages.push({
                    timestamp: match[1],
                    sender: match[2],
                    content: match[3].trim(),
                });
                continue;
            }

            match = trimmed.match(shortRegex);
            if (match) {
                messages.push({
                    timestamp: new Date().toISOString(),
                    sender: match[1],
                    content: match[2].trim(),
                });
            }
        }
        return messages;
    }
}
