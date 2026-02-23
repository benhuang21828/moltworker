import { BoardroomClient } from "./client.js";
import fs from "fs";
import path from "path";

import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function run() {
    console.log("=========================================");
    console.log("   Google API Verification Script");
    console.log("=========================================\n");

    // 1. Load Environment Variables
    console.log("[1/4] Loading Environment Variables...");
    const envPath = path.resolve(__dirname, "../../../.env");
    const dashboardEnvPath = path.resolve(__dirname, "../../../openclaw/apps/dashboard/.env.local");

    const env: any = {};

    // Load root .env (for Search API)
    if (fs.existsSync(envPath)) {
        const rootEnv = fs.readFileSync(envPath, "utf8");
        for (const line of rootEnv.split("\n")) {
            const match = line.match(/^([^=]+)=(.*)$/);
            if (match) {
                let val = match[2].trim();
                if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
                env[match[1]] = val.replace(/\\n/g, '\n');
            }
        }
    } else {
        console.warn(`⚠️ Warning: Root .env not found at ${envPath}`);
    }

    // Load dashboard .env.local (for Service Account)
    if (fs.existsSync(dashboardEnvPath)) {
        const dashboardEnv = fs.readFileSync(dashboardEnvPath, "utf8");
        for (const line of dashboardEnv.split("\n")) {
            const match = line.match(/^([^=]+)=(.*)$/);
            if (match) {
                let val = match[2].trim();
                if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
                env[match[1]] = val.replace(/\\n/g, '\n');
            }
        }
    } else {
        console.warn(`⚠️ Warning: Dashboard .env.local not found at ${dashboardEnvPath}`);
    }

    const {
        GOOGLE_API_KEY,
        GOOGLE_CX,
        GOOGLE_DOC_ID,
        GOOGLE_SERVICE_ACCOUNT_EMAIL,
        GOOGLE_PRIVATE_KEY,
        GOOGLE_DRIVE_FOLDER_ID
    } = env;

    let hasErrors = false;

    // 2. Test DuckDuckGo Web Search API (Replaced Google Custom Search)
    console.log("\n[2/5] Testing DuckDuckGo Web Search API...");
    try {
        const ddgUrl = `https://html.duckduckgo.com/html/?q=test`;
        const ddgRes = await fetch(ddgUrl, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            }
        });

        if (!ddgRes.ok) {
            console.error(`❌ DuckDuckGo API Error: ${ddgRes.status} ${ddgRes.statusText}`);
            hasErrors = true;
        } else {
            console.log(`✅ DuckDuckGo Web Search is working! (Headers and connection successful)`);
        }
    } catch (e: any) {
        console.error(`❌ DuckDuckGo API Request Failed: ${e.message}`);
        hasErrors = true;
    }

    // 2b. Test Yahoo Finance API (StockDataTool)
    console.log("\n[3/5] Testing Yahoo Finance API (Stock Prices)...");
    try {
        const yahooUrl = `https://query1.finance.yahoo.com/v8/finance/chart/AAPL?interval=1d&range=5d`;
        const yahooRes = await fetch(yahooUrl);
        const yahooData: any = await yahooRes.json();

        if (!yahooRes.ok) {
            console.error(`❌ Yahoo Finance API Error: ${yahooRes.status}`);
            hasErrors = true;
        } else if (yahooData.chart?.result?.[0]?.meta) {
            console.log(`✅ Yahoo Finance API is working! (Found current AAPL price: $${yahooData.chart.result[0].meta.regularMarketPrice})`);
        } else {
            console.error(`❌ Yahoo Finance API returned malformed data.`);
            hasErrors = true;
        }
    } catch (e: any) {
        console.error(`❌ Yahoo Finance API Request Failed: ${e.message}`);
        hasErrors = true;
    }

    // Initialize Boardroom Client for Docs/Drive tests
    if (!GOOGLE_DOC_ID || !GOOGLE_SERVICE_ACCOUNT_EMAIL || !GOOGLE_PRIVATE_KEY) {
        console.error("\n❌ Error: Missing Google Service Account credentials or Doc ID.");
        process.exit(1);
    }

    const client = new BoardroomClient(
        GOOGLE_DOC_ID,
        GOOGLE_SERVICE_ACCOUNT_EMAIL,
        GOOGLE_PRIVATE_KEY
    );

    // 3. Test Google Docs API (Read Access)
    console.log("\n[3/4] Testing Google Docs API (Read Access to Boardroom)...");
    try {
        const text = await client.readFullText();
        console.log(`✅ Docs API is working! (Successfully read ${text.length} characters from the Boardroom doc)`);
    } catch (e: any) {
        console.error(`❌ Docs API Error: ${e.message}`);
        hasErrors = true;
    }

    // 4. Test Google Drive API (Permissions to create/move docs)
    console.log("\n[4/4] Testing Google Drive API Access...");
    try {
        const driveUrl = "https://www.googleapis.com/drive/v3/about?fields=user";
        const driveRes = await (client as any).fetchWithAuth(driveUrl);
        const driveData: any = await driveRes.json();

        if (!driveRes.ok) {
            console.error(`❌ Drive API Error: ${driveData.error?.message || driveRes.status}`);
            hasErrors = true;
        } else if (driveData.user) {
            console.log(`✅ Drive API is working! (Authenticated as ${driveData.user.emailAddress})`);
        }
    } catch (e: any) {
        console.error(`❌ Drive API Request Failed: ${e.message}`);
        hasErrors = true;
    }

    console.log("\n=========================================");
    if (hasErrors) {
        console.log("❌ Some API tests failed. Please review the errors above.");
        process.exit(1);
    } else {
        console.log("✅ All Google APIs are configured correctly and working!");
        process.exit(0);
    }
}

run();
