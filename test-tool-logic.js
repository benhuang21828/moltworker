
// Mock Env
const env = {
    GOOGLE_CX: process.env.GOOGLE_CX,
    GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY
};

async function testStock() {
    console.log("Testing StockDataTool...");
    const ticker = "AAPL";
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=5d`;

    try {
        const res = await fetch(url, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko)"
            }
        });

        if (!res.ok) {
            console.error(`Error fetching stock data: ${res.status}`);
            return;
        }

        const data = await res.json();
        const result = data.chart?.result?.[0];

        if (!result) {
            console.log(`No data found for ${ticker}`);
            return;
        }

        const meta = result.meta;
        console.log("Success! Data received:");
        console.log(JSON.stringify({
            symbol: meta.symbol,
            price: meta.regularMarketPrice,
            currency: meta.currency
        }, null, 2));

    } catch (e) {
        console.error(`Stock data failed: ${e.message}`);
    }
}

testStock();
