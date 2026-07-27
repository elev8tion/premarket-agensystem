# premarket-agensystem

Manual pre-market momentum **shortlist desk**.

The system researches and calculates. **You place the trades.**

## What it does

1. Capture top pre-market gainers (browser)  
2. Enrich each symbol (volume, country, 07:00 price, peak, catalyst)  
3. Filter and compute dip buy + profit target  
4. Print an operator shortlist for the 09:00–09:28 window  

Strategy rules come from `pre-market-momentum-trading-workflow.agent.json` and `config/strategy.defaults.json`.

## Setup

```bash
pnpm install
pnpm exec playwright install chromium
pnpm verify
```

## Commands

```bash
# Offline demo shortlist
pnpm shortlist -- --packet fixtures/browser-research/sample-session.json --now 09:10

# Capture gainers from a public HTML table page
pnpm capture -- --url <public-gainers-url> --out fixtures/browser-research/session-YYYY-MM-DD.json

# Enrichment gap plan / merge research
pnpm enrich -- --packet fixtures/browser-research/session-YYYY-MM-DD.json --plan-only
pnpm enrich -- --packet fixtures/browser-research/session-YYYY-MM-DD.json --from enrichments.json

# Shortlist for a given exchange-local time
pnpm shortlist -- --packet fixtures/browser-research/session-YYYY-MM-DD.json --now 09:10
```

## Layout

```text
packages/strategy/         # config, qualify, momentum math
packages/browser-ingest/   # capture, enrich, research packet
packages/manual-desk/      # shortlist builder
packages/contracts/        # optional provider/source registries
config/strategy.defaults.json
fixtures/browser-research/
docs/CURRENT_STATUS.md
```

## Docs

- **Your workflow (start here):** [`docs/USER_WORKFLOW.md`](docs/USER_WORKFLOW.md)  
- **Status + blockers:** [`docs/CURRENT_STATUS.md`](docs/CURRENT_STATUS.md)  
- Blueprint: [`pre-market-momentum-trading-workflow.agent.json`](pre-market-momentum-trading-workflow.agent.json)  
- Architecture map: [`docs/reference-inspiration-map.md`](docs/reference-inspiration-map.md)  

## Mode

- Execution: human places orders  
- Data: browser research packets  
- No broker auto-trading in this path  
