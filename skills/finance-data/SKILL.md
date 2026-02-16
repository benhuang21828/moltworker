---
name: finance-data
description: Access financial data such as stock prices and SEC filings.
---

# Finance Data Skill

This skill provides access to stock market data and SEC EDGAR filings.

## Scripts

### Stock Data

- `get_stock_price.js <ticker>`: Fetches the current price and basic info for a stock ticker.
  - Requires `FINANCE_API_KEY` (e.g., AlphaVantage, Finnhub) or uses a public fallback if available.

### SEC Data

- `get_edgar_filing.js <ticker> <formType>`: Fetches the latest filing of a specific type (e.g., 10-K, 10-Q) from SEC EDGAR.
  - Requires a valid User-Agent string in `SEC_USER_AGENT` env var (format: "Name admin@domain.com").

## Usage Examples

```bash
# Get AAPL price
node /root/clawd/skills/finance-data/scripts/get_stock_price.js AAPL

# Get latest 10-K for TSLA
node /root/clawd/skills/finance-data/scripts/get_edgar_filing.js TSLA 10-K
```
