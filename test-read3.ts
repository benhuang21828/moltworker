import { BoardroomClient } from "./src/boardroom/client";
import fs from "fs";
import { webcrypto } from "crypto";

// Inject Web Crypto for Node.js
if (!globalThis.crypto) {
    globalThis.crypto = webcrypto as any;
}

const sa = JSON.parse(fs.readFileSync("./service-account.json", "utf8"));
const docId = "1a7Ym1mzLBmOx2yET0gp6AmWuA70-YjLW"; 
const client = new BoardroomClient(docId, sa.client_email, sa.private_key);

async function main() {
    try {
        const text = await client.readFullText();
        const messages = client.parseMessages(text);
        
        console.log("Raw Text parsed length:", text.length);
        console.log("Messages Parsed:", messages.length);
        console.log(JSON.stringify(messages.slice(-2), null, 2));

    } catch (e) {
        console.error("Failed:", e);
    }
}
main();
