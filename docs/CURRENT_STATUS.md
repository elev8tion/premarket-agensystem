# Current status

Last updated: 2026-07-27  
Path: **manual pre-market shortlist desk** (human places trades)

**Workflow:** [`docs/USER_WORKFLOW.md`](USER_WORKFLOW.md)  
**Team mission:** [`docs/TEAM_MISSION.md`](TEAM_MISSION.md)

## Built

| Piece | Command / location |
|---|---|
| Strategy math + filters | `packages/strategy` |
| Default gainers source config | `config/browser-sources.defaults.json` (StockAnalysis) |
| Capture (default or `--url` / `--fixture`) | `pnpm capture` |
| Enrich + gaps + `--auto` | `pnpm enrich` |
| Session runner (once / loop) | `pnpm session` / `pnpm session:once` |
| Shortlist text + HTML | `pnpm shortlist` / `pnpm shortlist:html` |
| Blueprint eval subset | `tests/blueprint-evals.test.ts` |
| Session artifacts | `fixtures/browser-research/sessions/YYYY-MM-DD/` |

## Operating mode

- execution: **human-places-orders**  
- data: **browser-research**  
- no broker auto-trading  

## Live enrichment (hard gap addressed)

Auto site enrichment is **on** for incomplete symbols:

| Source | Fields |
|---|---|
| **Finviz quote** | Volume, Avg Volume (~3m), Price, country when present, news links |
| **Yahoo quote** | Volume, Avg Volume, price, news headlines |
| **StockAnalysis gainers table** | Symbol, % change, premkt price, **Pre. Volume** |
| **Session tracker** | Peak from last prints; 07:00 baseline when first cycle is 07:00–07:20 ET |

`pnpm enrich -- --auto` and `pnpm session` both use this path.

## Still limited

1. Live site DOM can change — fixtures cover parsers offline.  
2. True official catalysts still need issuer/filing/exchange pages; news headlines are `other` until classified.  
3. 07:00 baseline is best-effort (near-open capture or Prev Close note), not an exchange “07:00 print” API.  
4. Session loop end is time-based; no full position journal / push alerts yet.  

## Verify

```bash
pnpm verify
pnpm session -- --once --fixture --now 09:10
```

## Next

1. Validate StockAnalysis DOM in a real pre-market window; freeze fixture HTML from live page.  
2. Enable site-specific enrichment parsers (Yahoo ADV, Finviz country, news).  
3. Operator refresh UX / exit reminders.  
