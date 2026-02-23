import { BoardroomClient } from "./client.js";
import fs from "fs";

async function run() {
    const envContent = fs.readFileSync("../../../openclaw/apps/dashboard/.env.local", "utf8");
    const env: any = {};
    for (const line of envContent.split("\n")) {
        const match = line.match(/^([^=]+)=(.*)$/);
        if (match) {
            let val = match[2].trim();
            if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
            env[match[1]] = val.replace(/\\n/g, '\n');
        }
    }

    const client = new BoardroomClient(
        env.GOOGLE_DOC_ID,
        env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
        env.GOOGLE_PRIVATE_KEY
    );

    try {
        console.log("-> Testing Google Drive API Access");
        const driveUrl = "https://www.googleapis.com/drive/v3/about?fields=user";
        const res = await (client as any).fetchWithAuth(driveUrl);
        const data = await res.json();
        console.log("Drive API Response:", data);
        console.log("Success");
    } catch (e: any) {
        console.error("Error accessing Drive API:", e.message);
    }
}
run();
