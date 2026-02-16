const { google } = require('googleapis');

async function main() {
    const spreadsheetId = process.argv[2];
    const range = process.argv[3];
    // Expecting comma-separated values for simplicity in this MVP
    const valuesStr = process.argv[4];

    if (!spreadsheetId || !range || !valuesStr) {
        console.error('Usage: node write_sheet.js <spreadsheetId> <range> <val1,val2,...>');
        process.exit(1);
    }

    const values = [valuesStr.split(',')];

    const auth = new google.auth.GoogleAuth({
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    const sheets = google.sheets({ version: 'v4', auth });

    try {
        await sheets.spreadsheets.values.append({
            spreadsheetId,
            range,
            valueInputOption: 'USER_ENTERED',
            requestBody: { values },
        });

        console.log('Successfully appended row.');
    } catch (err) {
        console.error('Error writing to sheet:', err);
        process.exit(1);
    }
}

main();
