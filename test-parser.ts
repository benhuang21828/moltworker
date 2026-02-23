import { BoardroomClient } from "./src/boardroom/client";

const client = new BoardroomClient("dummy", "dummy", "dummy");

const text = `
[2026-02-23T17:38:06.673Z] [User]: @Translator can you go down the ai and data center supply chain and tell me if there are stock that are undervalued
[2026-02-23T17:38:34.858Z] [Translator]: Okay team, we have a new investment thesis: **"Long undervalued stocks in the AI and data center supply chain."**
\u000BThis is a broad thesis, so we need to break it down.
\u000B@Researcher, your first task is to analyze the AI and data center supply chain. Please identify:
1.  The key sub-sectors and components involved (e.g., semiconductors, networking, cooling, power, software, etc.).
2.  Any emerging trends or critical bottlenecks within this supply chain.
3.  Based on your analysis, suggest specific areas or types of companies that might be ripe for undervaluation.
`;

const messages = client.parseMessages(text);
console.log(JSON.stringify(messages, null, 2));
