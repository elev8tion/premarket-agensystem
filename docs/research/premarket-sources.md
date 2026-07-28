# Pre-Market Gainers — Public Web Sources

**DEFAULT:** `https://stockanalysis.com/markets/premarket/gainers/`

## Ranked sources

| Rank | Source | URL | Difficulty | Role |
|------|--------|-----|------------|------|
| 1 | StockAnalysis | https://stockanalysis.com/markets/premarket/gainers/ | Easy–Medium | **DEFAULT** |
| 2 | Barchart | https://www.barchart.com/stocks/pre-market-trading/percent-change/advances | Medium | Fallback |
| 3 | Benzinga | https://www.benzinga.com/premarket | Medium | Gainers + news |
| 4 | TradingView | https://www.tradingview.com/markets/stocks-usa/market-movers-pre-market-gainers/ | Hard | Not default |
| 5 | StockMarketWatch | https://stockmarketwatch.com/movers/premarket | Easy–Medium | Emergency fallback |

## Enrichment secondary pages

- Yahoo quote: ADV, price, news — `https://finance.yahoo.com/quote/{SYMBOL}/`
- Finviz quote: country, avg volume — `https://finviz.com/quote.ashx?t={SYMBOL}`
- StockAnalysis symbol: `https://stockanalysis.com/stocks/{symbol}/`
- 07:00 baseline: capture first premarket last at/near 07:00 ET; not a free “07:00 print” field on most sites

## Notes

- Prefer public pages, rate-limit to scan interval.
- Selectors drift; keep fixtures + fallbacks.
- Barchart may filter price > $2.
