import { Env } from "./agent-runner";

export interface Tool {
    name: string;
    description: string;
    parameters: any;
    execute: (args: any, env: Env) => Promise<string>;
}

export const GoogleSearchTool: Tool = {
    name: "google_search",
    description: "Search DuckDuckGo (web) for information, news, or data. Use this for deep research.",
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
        try {
            const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(args.query)}`;
            const res = await fetch(url, {
                headers: {
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
                }
            });

            if (!res.ok) {
                return `Search failed: ${res.status} ${res.statusText}`;
            }

            const html = await res.text();

            const results: string[] = [];
            // Basic regex to extract results from DuckDuckGo HTML version
            const snippetRegex = /<a class="result__snippet[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
            let match;

            while ((match = snippetRegex.exec(html)) !== null && results.length < 5) {
                let link = match[1];
                if (link.startsWith('//duckduckgo.com/l/?')) {
                    try {
                        const urlObj = new URL('https:' + link);
                        link = decodeURIComponent(urlObj.searchParams.get('uddg') || link);
                    } catch (e) { }
                }
                const snippet = match[2].replace(/<\/?[^>]+(>|$)/g, "").trim();
                results.push(`- [Link](${link})\n  ${snippet}`);
            }

            if (results.length === 0) return "No results found.";

            return results.join("\n\n");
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



// CreateDocTool removed due to Service Account 0-byte quota restrictions
export const GetHoldingsTool: Tool = {
    name: "get_holdings",
    description: "Get the current portfolio holdings from the R2 bucket.",
    parameters: {
        type: "object",
        properties: {},
    },
    execute: async (_args: any, env: Env) => {
        if (!env.HOLDINGS) {
            return "Error: HOLDINGS R2 bucket not bound.";
        }
        try {
            const object = await env.HOLDINGS.get("holdings.csv");
            if (object === null) {
                return "No holdings file found.";
            }
            const text = await object.text();
            return text;
        } catch (e: any) {
            return `Failed to fetch holdings: ${e.message}`;
        }
    }
};

export const TOOLS = [GoogleSearchTool, StockDataTool, GetHoldingsTool];
