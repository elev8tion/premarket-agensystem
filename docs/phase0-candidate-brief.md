# Phase 0 candidate brief

Retrieved: 2026-07-27. All registry entries remain `candidate`. No owner selection has been made. `pnpm readiness` still fails closed.

Third-party names are nominative references only. Inclusion is not endorsement and not approval.

## Broker candidates

### `provider-0001` — Alpaca Trading and Market Data API
- Operator: Alpaca Securities LLC
- Environments: paper, live
- Documented:
  - free paper environment with same API surface as live
  - client-provided `client_order_id`
  - order lifecycle states including partial fills
  - trade-update websocket with fill / partial_fill events
  - extended-hours limit orders (`extended_hours=true`, day/gtc)
  - real-time stock quotes/trades with RFC-3339 timestamps
  - free IEX real-time data for paper; SIP recent data requires paid Algo Trader Plus
- Evidence:
  - https://docs.alpaca.markets/docs/paper-trading
  - https://docs.alpaca.markets/docs/orders-at-alpaca
  - https://docs.alpaca.markets/docs/websocket-streaming
  - https://docs.alpaca.markets/docs/real-time-stock-pricing-data
  - https://docs.alpaca.markets/docs/market-data-faq
  - https://files.alpaca.markets/disclosures/library/TermsAndConditions.pdf
- Open risks:
  - paper fills are simulated and can diverge from live liquidity
  - free feed is IEX, not full SIP
  - account eligibility and automation terms require owner legal review of the customer agreement

### `provider-0003` — Tradier Brokerage API
- Operator: Tradier Brokerage Inc.
- Environments: sandbox, paper, live
- Documented:
  - sandbox paper trading environment
  - sandbox market data delayed 15 minutes
  - no delayed streaming endpoint for paper trading
  - production real-time equities data for brokerage account holders
- Evidence:
  - https://docs.tradier.com/docs/faq
  - https://docs.tradier.com/docs/trading
  - https://docs.tradier.com/docs/endpoints
  - https://tradier.com/legal
- Open risks:
  - sandbox delay is incompatible with timestamped pre-market hard gate unless production data is used under a separate approved arrangement
  - client-order-id / partial-fill / reconciliation details remain unknown from the reviewed pages and must be confirmed before approval

## Market-data candidates

### `provider-0001` again
- Can serve market data and broker execution from one operator
- Free IEX path is weaker for pre-market movers; SIP needs paid plan

### `provider-0002` — Massive Stocks Market Data API
- Operator: Massive.com, Inc.
- Documented:
  - NBBO quotes with participant and SIP nanosecond timestamps
  - top market movers snapshot endpoint
  - trade history with timestamps
  - market-status endpoint covering pre-market / after-hours and NYSE/Nasdaq status
- Evidence:
  - https://massive.com/docs/rest/stocks/trades-quotes/quotes
  - https://massive.com/docs/rest/stocks/snapshots/top-market-movers
  - https://massive.com/docs/rest/stocks/trades-quotes/trades
  - https://massive.com/docs/rest/stocks/market-operations/market-status
  - https://massive.com/legal/market-data-terms-of-service
- Hard legal risk:
  - Market Data Terms grant personal, non-business, non-commercial use for Non-Professionals and restrict redistribution and non-display/commercial use without further licensing
  - `criterion-automation-permitted` cannot pass for product/commercial use until owner confirms professional/commercial licensing

## Official catalyst sources

### `source-0001` — SEC EDGAR Public Filings
- Operator: U.S. Securities and Exchange Commission
- Role: official-regulatory-filing
- Hosts: www.sec.gov, data.sec.gov
- Documented free public access with fair-access rate limit of 10 requests/second and required User-Agent declaration
- Evidence:
  - https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data
  - https://data.sec.gov/

### `source-0002` — Nasdaq Trader notices/calendar
- Operator: The Nasdaq Stock Market LLC
- Role: official-exchange-notice
- Evidence:
  - https://www.nasdaqtrader.com/Trader.aspx?id=Calendar
  - https://www.nasdaqtrader.com/content/technicalsupport/tradingcalendar.pdf

### `source-0003` — NYSE holidays/hours
- Operator: New York Stock Exchange LLC
- Role: official-exchange-notice
- Evidence:
  - https://www.nyse.com/markets/hours-calendars
  - https://www.nyse.com/publicdocs/nyse/ICE_NYSE_2026_Yearly_Trading_Calendar.pdf

## Independent corroboration

### `source-0004` — Benzinga News and Press Releases API
- Operator: Accretive Capital LLC d/b/a Benzinga
- Role: independent-corroboration
- Documented structured news and press-release APIs
- Evidence:
  - https://docs.benzinga.com/api-reference/news-api/overview
  - https://docs.benzinga.com/api-reference/news-api/press-releases/overview
  - https://www.benzinga.com/terms-and-conditions
- Open risks:
  - press releases are company communications, not independent wires by themselves
  - commercial API pricing and redistribution terms require owner review
  - for high-risk-country corroboration, owner must confirm whether Benzinga qualifies as a reputable independent wire under product policy

## Primary exchange candidates

### `exchange-0001` — Nasdaq (XNAS)
- Timezone: America/New_York
- Regular session: 09:30–16:00
- Early closes documented on Nasdaq calendar
- Calendar provider reference: `provider-0002`
- Official notice source: `source-0002`

### `exchange-0002` — NYSE (XNYS)
- Timezone: America/New_York
- Regular session: 09:30–16:00
- Early closes documented on NYSE calendar
- Calendar provider reference: `provider-0002`
- Official notice source: `source-0003`

## Recommended shortlist for owner review

These are recommendations only. Approval still requires explicit owner decisions and hard-gate assessments.

1. Broker: `provider-0001` (Alpaca paper)
2. Market data: either
   - `provider-0001` if free IEX is acceptable for paper, or
   - `provider-0002` only after commercial-use licensing is confirmed
3. Official catalysts: `source-0001` plus the exchange notice source for the chosen primary venue
4. Independent corroboration: leave unresolved until a wire/source with confirmed independent-operator and commercial terms is chosen; Benzinga is a candidate, not a default pass
5. Primary exchange: choose `exchange-0001` or `exchange-0002` based on the first market scope you want the paper system to optimize for

## Still required before `pnpm readiness` can pass

1. Owner approves selected candidates and promotes them from `candidate` to `approved`.
2. Decision matrix assessments are completed for every hard gate and scored criterion.
3. Automation/commercial terms are confirmed for every selected provider and source.
4. Missing-07:00, risk limits, and other operational policy decisions remain separate and still open.
