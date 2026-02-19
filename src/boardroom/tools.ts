import { Env } from "./agent-runner";

export interface Tool {
    name: string;
    description: string;
    parameters: any;
    execute: (args: any, env: Env) => Promise<string>;
}

export const GoogleSearchTool: Tool = {
    name: "google_search",
    description: "Search Google for information, news, or data. Use this for deep research.",
    parameters: {
        type: "object",
        properties: {
            query: {
                type: "string",
                description: "The search query."
            }
        },
        required: ["query"]
    },
    execute: async (args: { query: string }, env: Env) => {
        if (!env.GOOGLE_CX || !env.GEMINI_API_KEY) {
            // Fallback: Using GEMINI_API_KEY as Google API Key is common if it's from same project? 
            // Actually Internal doc says we need GOOGLE_API_KEY. 
            // Let's use GEMINI_API_KEY as a fallback or assume it's same param if not distinct.
            // But Custom Search is a different API.
            // We will check for GOOGLE_API_KEY in env, if not, try GEMINI_API_KEY.
            // But actually, Custom Search API key is usually distinct from pure Gemini AI Studio key, 
            // although an API Key from Google Cloud Console can work for both if enabled.
        }

        const apiKey = env.GOOGLE_API_KEY || env.GEMINI_API_KEY;
        const url = `https://customsearch.googleapis.com/customsearch/v1?key=${apiKey}&cx=${env.GOOGLE_CX}&q=${encodeURIComponent(args.query)}`;

        try {
            const res = await fetch(url);
            if (!res.ok) {
                return `Error searching Google: ${res.status} ${res.statusText}`;
            }
            const data: any = await res.json();
            if (!data.items || data.items.length === 0) return "No results found.";

            return data.items.slice(0, 5).map((item: any) =>
                `- [${item.title}](${item.link})\n  ${item.snippet}`
            ).join("\n\n");
        } catch (e: any) {
            return `Search failed: ${e.message}`;
        }
    }
};

export const StockDataTool: Tool = {
    name: "get_stock_price",
    description: "Get real-time stock price and basic market data for a ticker symbol.",
    parameters: {
        type: "object",
        properties: {
            ticker: {
                type: "string",
                description: "The stock ticker symbol (e.g. AAPL, NVDA)."
            }
        },
        required: ["ticker"]
    },
    execute: async (args: { ticker: string }, env: Env) => {
        const symbol = args.ticker.toUpperCase();
        // Yahoo Finance chart API is open and returns JSON without strict auth for simple queries
        const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=5d`;

        try {
            const res = await fetch(url, {
                headers: {
                    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko)"
                }
            });

            if (!res.ok) {
                return `Error fetching stock data: ${res.status}`;
            }

            const data: any = await res.json();
            const result = data.chart?.result?.[0];

            if (!result) return `No data found for ${symbol}`;

            const meta = result.meta;
            const price = meta.regularMarketPrice;
            const prevClose = meta.previousClose;
            const currency = meta.currency;
            const exchange = meta.exchangeName;

            return JSON.stringify({
                symbol,
                price,
                currency,
                exchange,
                previousClose: prevClose,
                change: (price - prevClose).toFixed(2),
                changePercent: (((price - prevClose) / prevClose) * 100).toFixed(2) + "%"
            }, null, 2);

        } catch (e: any) {
            return `Stock data failed: ${e.message}`;
        }
    }
};



export const CreateDocTool: Tool = {
    name: "create_document",
    description: "Create a new Google Doc for a specific thesis or report. Returns the URL.",
    parameters: {
        type: "object",
        properties: {
            title: {
                type: "string",
                description: "The title of the document (e.g., 'NVDA Thesis')."
            },
            content: {
                type: "string",
                description: "Initial content for the document."
            }
        },
        required: ["title"]
    },
    execute: async (args: { title: string, content: string }, env: Env) => {
        // We need to instantiate the client here because it's not passed in
        // Note: We import BoardroomClient dynamically or assume it's available?
        // tools.ts is in the same folder as client.ts, so we can import it.
        // But we need to make sure we don't have circular dependency issues if client uses tools (it doesn't).

        const { BoardroomClient } = require("./client");
        const client = new BoardroomClient(
            env.GOOGLE_DOC_ID,
            env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
            env.GOOGLE_PRIVATE_KEY
        );

        try {
            const result = await client.createDocument(args.title, args.content || "", env.GOOGLE_DRIVE_FOLDER_ID);
            return `Document created: ${result.url}`;
        } catch (e: any) {
            return `Failed to create document: ${e.message}`;
        }
    }
};

export const TOOLS = [GoogleSearchTool, StockDataTool, CreateDocTool];
