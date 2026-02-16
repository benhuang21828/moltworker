const { google } = require('googleapis');

async function main() {
    const spreadsheetId = process.argv[2];
    const range = process.argv[3];

    if (!spreadsheetId || !range) {
        console.error('Usage: node read_sheet.js <spreadsheetId> <range>');
        process.exit(1);
    }

    const auth = new google.auth.GoogleAuth({
        scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
    });

    const sheets = google.sheets({ version: 'v4', auth });

    try {
        const res = await sheets.spreadsheets.values.get({
            spreadsheetId,
            range,
        });

        const rows = res.data.values;
        if (!rows || rows.length === 0) {
            console.log('No data found.');
        } else {
            console.log(JSON.stringify(rows));
        }
    } catch (err) {
        console.error('Error reading sheet:', err);
        process.exit(1);
    }
}

main();
