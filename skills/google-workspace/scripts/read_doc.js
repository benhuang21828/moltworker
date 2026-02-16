const { google } = require('googleapis');
const fs = require('fs');

async function main() {
    const docId = process.argv[2];
    if (!docId) {
        console.error('Usage: node read_doc.js <documentId>');
        process.exit(1);
    }

    // Auth setup (Simplified for brevity, assumes Env Var)
    // In a real scenario, we'd parse GOOGLE_SERVICE_ACCOUNT_JSON or use default credentials
    const auth = new google.auth.GoogleAuth({
        scopes: ['https://www.googleapis.com/auth/documents.readonly'],
    });

    const docs = google.docs({ version: 'v1', auth });

    try {
        const res = await docs.documents.get({ documentId: docId });
        const content = res.data.body.content;
        let text = '';

        // Simple text extraction
        content.forEach(element => {
            if (element.paragraph) {
                element.paragraph.elements.forEach(el => {
                    if (el.textRun) {
                        text += el.textRun.content;
                    }
                });
            }
        });

        console.log(text);
    } catch (err) {
        console.error('Error reading doc:', err);
        process.exit(1);
    }
}

main();
