const https = require('https');

async function main() {
    const ticker = process.argv[2];
    if (!ticker) {
        console.error('Usage: node get_stock_price.js <ticker>');
        process.exit(1);
    }

    // Placeholder for real API integration
    // In a real environment, you would call AlphaVantage, IEX, Finnhub, etc.
    // For now, we mimic a response or allow for a custom URL via env.

    const apiKey = process.env.FINANCE_API_KEY;
    if (!apiKey) {
        console.log(JSON.stringify({
            symbol: ticker,
            price: "MISSING_API_KEY",
            note: "Set FINANCE_API_KEY to fetch real data."
        }));
        return;
    }

    // Example: AlphaVantage (Demo logic)
    const url = `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${ticker}&apikey=${apiKey}`;

    https.get(url, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
            try {
                const parsed = JSON.parse(data);
                console.log(JSON.stringify(parsed));
            } catch (e) {
                console.error("Error parsing response", e);
            }
        });
    }).on('error', (err) => {
        console.error("Error fetching data: " + err.message);
    });
}

main();
