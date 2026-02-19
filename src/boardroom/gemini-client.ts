export interface GeminiMessage {
    role: "user" | "model" | "function";
    parts: {
        text?: string;
        functionCall?: { name: string; args: any };
        functionResponse?: { name: string; response: any };
    }[];
}

export class GeminiClient {
    constructor(private apiKey: string, private model: string = "gemini-2.5-flash") { }

    async generateContent(
        contents: GeminiMessage[],
        systemInstruction?: string,
        tools?: any[]
    ): Promise<{ text?: string, functionCall?: { name: string, args: any } }> {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;

        const body: any = {
            contents,
            generationConfig: {
                maxOutputTokens: 8192,
                temperature: 0.7,
            },
        };

        if (tools && tools.length > 0) {
            body.tools = [{ functionDeclarations: tools }];
        }

        if (systemInstruction) {
            body.systemInstruction = {
                parts: [{ text: systemInstruction }],
            };
        }

        const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });

        if (!res.ok) {
            const text = await res.text();
            throw new Error(`Gemini API Error ${res.status}: ${text}`);
        }

        const data: any = await res.json();
        const candidate = data.candidates?.[0];

        if (!candidate) return {};

        const part = candidate.content?.parts?.[0];

        if (part?.functionCall) {
            return {
                functionCall: {
                    name: part.functionCall.name,
                    args: part.functionCall.args
                }
            };
        }

        return { text: part?.text || "" };
    }
}
