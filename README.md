# premarket-agensystem

Manual pre-market momentum **shortlist desk**.

The system researches and calculates. **You place the trades.**

## Quick start

```bash
pnpm install
pnpm exec playwright install chromium
pnpm verify

# One offline session cycle → HTML shortlist
pnpm session -- --once --fixture --now 09:10
open fixtures/browser-research/sessions/*/shortlist.html
```

## Commands

| Command | Purpose |
|---|---|
| `pnpm session -- --once --fixture --now 09:10` | Full offline cycle |
| `pnpm session -- --once` | One cycle using default live gainers source |
| `pnpm session` | Loop until after entry window |
| `pnpm capture` | Gainers only (default source or `--url` / `--fixture`) |
| `pnpm enrich -- --packet P --plan-only` | Missing fields |
| `pnpm enrich -- --packet P --from enrichments.json` | Merge research |
| `pnpm shortlist -- --packet P --now 09:10` | Text shortlist |
| `pnpm shortlist:html -- --packet P --now 09:10` | HTML shortlist |

## Docs

- **Your workflow:** [`docs/USER_WORKFLOW.md`](docs/USER_WORKFLOW.md)
- **Status:** [`docs/CURRENT_STATUS.md`](docs/CURRENT_STATUS.md)
- **Mission / architecture:** [`docs/TEAM_MISSION.md`](docs/TEAM_MISSION.md)
- **Sources research:** [`docs/research/premarket-sources.md`](docs/research/premarket-sources.md)
- Blueprint: [`pre-market-momentum-trading-workflow.agent.json`](pre-market-momentum-trading-workflow.agent.json)

## Mode

- Execution: human places orders  
- Data: browser research (default gainers: StockAnalysis)  
- No broker auto-trading  
