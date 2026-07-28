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

## Still limited

1. Live site DOM can change — fixture mode always works offline.  
2. Full auto-enrichment of volume / country / 07:00 / catalysts from live pages is only partial (templates disabled until parsers are validated).  
3. Session loop end is time-based (after entry window), not full position journal.  
4. Exit/decay is calculated in strategy; no push notifications yet.  

## Verify

```bash
pnpm verify
pnpm session -- --once --fixture --now 09:10
```

## Next

1. Validate StockAnalysis DOM in a real pre-market window; freeze fixture HTML from live page.  
2. Enable site-specific enrichment parsers (Yahoo ADV, Finviz country, news).  
3. Operator refresh UX / exit reminders.  
