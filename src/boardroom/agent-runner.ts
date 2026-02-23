import { BoardroomClient } from "./client";
import { GeminiClient, GeminiMessage } from "./gemini-client";

export interface Env {
    // Secrets
    GOOGLE_DOC_ID: string;
    HOLDINGS: R2Bucket;
    GOOGLE_SERVICE_ACCOUNT_EMAIL: string;
    GOOGLE_PRIVATE_KEY: string;
    GEMINI_API_KEY: string;

    // Config
    AGENT_NAME: string;
    AGENT_ID: string; // The folder name (e.g. risk-world)
    AGENT_SYSTEM_PROMPT: string;

    // Tool Config
    GOOGLE_CX?: string;
    GOOGLE_API_KEY?: string;
    GOOGLE_DRIVE_FOLDER_ID?: string;
}

export default {
    // Handle HTTP requests (e.g. for manual triggers or health checks)
    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
        if (request.url.endsWith("/tick")) {
            await runAgentLoop(env);
            return new Response("Ticked");
        }
        return new Response("Agent is running. Use Scheduled Trigger or /tick to act.");
    },

    // Handle Scheduled Events (Cron)
    async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
        ctx.waitUntil(runAgentLoop(env));
    },
};

import { TOOLS } from "./tools";

async function runAgentLoop(env: Env) {
    let activeDocId = env.GOOGLE_DOC_ID; // Fallback to env default

    // Fetch config early to get active_doc_id AND monitor status
    let config: any = null;
    try {
        if (env.HOLDINGS) {
            const configObj = await env.HOLDINGS.get("config.json");
            if (configObj) {
                config = await configObj.json();
                console.log("R2 Config successfully parsed:", JSON.stringify(config));
                if (config?.active_doc_id) {
                    activeDocId = config.active_doc_id;
                    console.log("activeDocId set from R2:", activeDocId);
                }
            } else {
                console.log("R2 config.json not found in bucket.");
            }
        } else {
            console.log("env.HOLDINGS binding is missing/undefined in worker.");
        }
    } catch (e) {
        console.error("Failed to read config.json from R2:", e);
    }

    console.log(`Agent Boot: Name=${env.AGENT_NAME}, ID=${env.AGENT_ID}, ActiveDocId=${activeDocId}`);

    const boardroom = new BoardroomClient(
        activeDocId,
        env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
        env.GOOGLE_PRIVATE_KEY
    );

    const ai = new GeminiClient(env.GEMINI_API_KEY, "gemini-2.5-flash");

    try {
        // 1. Read Boardroom
        const fullText = await boardroom.readFullText();
        const messages = boardroom.parseMessages(fullText);

        if (messages.length === 0) {
            console.log("No messages in boardroom.");
            return;
        }

        const lastMsg = messages[messages.length - 1];
        console.log(`Parsed Last Message: Sender="${lastMsg.sender}", TargetId="${env.AGENT_ID}", TargetName="${env.AGENT_NAME}", Content="${lastMsg.content.slice(0, 50)}..."`);

        // 2. Decide if we should reply
        // Check if message is from me
        if (lastMsg.sender === env.AGENT_NAME || lastMsg.sender === env.AGENT_ID) {
            console.log("Last message is from me. Sleeping.");
            return;
        }

        // Monitor Control Logic
        if (env.AGENT_ID === 'monitor') {
            if (config && config.monitor_active === false) {
                console.log("Monitor is disabled in config.json. Sleeping.");
                return;
            }
        }


        const mentionRegex = new RegExp(`@(${env.AGENT_NAME}|${env.AGENT_ID})`, 'i');
        const isMentioned = mentionRegex.test(lastMsg.content);

        // Only the Translator is allowed to respond to User messages without an explicit @mention.
        // All other agents MUST be explicitly mentioned to wake up.
        const isTranslatorHandlingUser = lastMsg.sender === "User" && (env.AGENT_ID === "translator" || env.AGENT_NAME === "Translator");

        if (!isMentioned && !isTranslatorHandlingUser) {
            console.log(`Message not for me (Sender: ${lastMsg.sender}, Content: ${lastMsg.content})`);
            return;
        }

        // 3. Generate Response (Loop for tools)
        console.log(`Replying to ${lastMsg.sender}...`);

        let history: GeminiMessage[] = messages.slice(-10).map(m => {
            const isMe = m.sender === env.AGENT_NAME || m.sender === env.AGENT_ID;
            return {
                role: isMe ? "model" : "user",
                parts: [{ text: `[${m.sender}]: ${m.content}` }]
            };
        });

        const toolsForGemini = TOOLS.map(t => ({
            name: t.name,
            description: t.description,
            parameters: t.parameters
        }));

        const MAX_TURNS = 5;
        let responseText = "";

        for (let i = 0; i < MAX_TURNS; i++) {
            const response = await ai.generateContent(history, env.AGENT_SYSTEM_PROMPT, toolsForGemini);

            if (response.functionCall) {
                const { name, args } = response.functionCall;
                console.log(`Tool Call: ${name}`, args);

                const tool = TOOLS.find(t => t.name === name);
                let toolResult = "";

                if (tool) {
                    try {
                        toolResult = await tool.execute(args, env);
                    } catch (e: any) {
                        toolResult = `Error: ${e.message}`;
                    }
                } else {
                    toolResult = `Error: Tool ${name} not found.`;
                }

                // Append function call and result to history
                // Note: Gemini API format for function limits might differ, simplified for REST here:
                // We add the model's function call intent, then the user/function response.
                // ideally we should match the exact Gemini API multi-turn struct.
                // For this custom REST client, we'll try to represent it clearly in text if structured parts fail,
                // but let's try strict structure.

                // Add the model's thought (function call)
                history.push({
                    role: "model",
                    parts: [{ functionCall: { name, args } } as any] // Cast to any to bypass strict type if needed locally
                });

                // Add the function result
                history.push({
                    role: "function", // Gemini often uses 'function' role or 'user' with functionResponse
                    parts: [{
                        functionResponse: {
                            name,
                            response: { name, content: toolResult }
                        }
                    } as any]
                });

                // Continue loop to let model use the result
                continue;
            }

            if (response.text) {
                responseText = response.text;
                break;
            }

            break; // No text, no function? Stop.
        }

        // 4. Post Response
        if (responseText) {
            await boardroom.postMessage(env.AGENT_NAME, responseText);
            console.log("Replied.");
        }

    } catch (err) {
        console.error("Agent Loop Error:", err);
    }
}
