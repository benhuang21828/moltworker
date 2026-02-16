const { google } = require('googleapis');

async function main() {
    const docId = process.argv[2];
    const text = process.argv[3];

    if (!docId || !text) {
        console.error('Usage: node write_doc.js <documentId> <text>');
        process.exit(1);
    }

    const auth = new google.auth.GoogleAuth({
        scopes: ['https://www.googleapis.com/auth/documents'],
    });

    const docs = google.docs({ version: 'v1', auth });

    try {
        const requests = [
            {
                insertText: {
                    endOfSegmentLocation: { segmentId: '' }, // Body
                    text: text + '\n'
                }
            }
        ];

        await docs.documents.batchUpdate({
            documentId: docId,
            requestBody: { requests }
        });

        console.log('Successfully appended text.');
    } catch (err) {
        console.error('Error writing to doc:', err);
        process.exit(1);
    }
}

main();
