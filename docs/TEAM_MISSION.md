# Team mission — live pre-market shortlist desk

## Product intent (source of truth)

Blueprint: `pre-market-momentum-trading-workflow.agent.json`

**Goal:** Every pre-market session, produce a trustworthy shortlist so the human can place dip-buy / profit-exit orders.

**User constraint (owner):**  
- Human places trades (no broker auto-execution).  
- Market data + news via browser research agents.  
- Not a demo-only CLI.

**Session playbook:**
1. Validate config  
2. From **07:00** ET (default), rescan every **15** minutes  
3. Top **N** pre-market gainers  
4. Qualify: unusual volume vs 3-month ADV, official catalyst, country, price floors  
5. Track **07:00 baseline → peak** (baseline fixed at 07:00 even if scan start changes)  
6. Compute dip buy + profit target  
7. Only treat entries as actionable **09:00–09:28** inclusive  
8. After human fill (manual), support exit target + **15 min** profit decay reminders  
9. Session ends only when decisions complete and no open-position tracking is left hanging for the desk  

## Non-goals (this mission)

- Live broker order routing  
- Provider registry readiness as a blocker  
- More process docs without working morning loop  

## Existing code to reuse (do not rewrite)

| Package | Use for |
|---|---|
| `packages/strategy` | config, qualify, momentum, decay, money |
| `packages/browser-ingest` | packet types, capture, enrich merge, parsers |
| `packages/manual-desk` | shortlist builder + text/HTML |
| `config/strategy.defaults.json` | defaults |
| `scripts/shortlist.ts`, `capture-research.ts`, `enrich-research.ts`, `render-shortlist-html.ts` | CLIs |

## Deliverables (this mission)

### D1 — Default live gainers adapter
- Configured default public source(s) for pre-market gainers  
- Robust parser (site-specific OK)  
- `pnpm capture` works with zero `--url` using default  
- Fixture HTML from real structure + tests  

### D2 — Enrichment that does real work
- For top symbols, gather or structure: morning volume, 3m ADV, country, 07:00 price, peak, catalysts  
- Prefer browser automation; allow partial results with explicit gaps  
- `pnpm enrich` can run against a captured session without hand-written full JSON for every field when pages available  

### D3 — Session runner
- `pnpm session` (or equivalent)  
- Arms from config times (timezone `America/New_York` default)  
- Loop: capture → enrich (best effort) → shortlist → write dated artifacts  
- Interval = `SCAN_INTERVAL_MINUTES`  
- Writes under `fixtures/browser-research/sessions/YYYY-MM-DD/`  
  - `packet.json`  
  - `shortlist.json`  
  - `shortlist.html`  
  - `run.log`  

### D4 — Operator surface
- HTML shortlist auto-refreshed or regenerated each cycle  
- Clear actionable vs rejected  
- “You place the trade” always explicit  

### D5 — Blueprint evals (minimum set automated)
Implement tests for at least:
- ev1 defaults emit  
- ev7 high-momentum entry  
- ev8 low-momentum interpolation  
- ev9 outside window blocked (action not BUY)  
- ev14 volume denominator  
- ev15 inclusive window  
- ev16 scan start override does not move 07:00 baseline  

### D6 — Docs
- Update `docs/USER_WORKFLOW.md` and `docs/CURRENT_STATUS.md` to the real session command  
- No more “demo is the product” language  

## Engineering rules

1. TypeScript, existing monorepo, Vitest, Playwright already present  
2. `exactOptionalPropertyTypes` on — no sloppy undefined assigns  
3. Fixed-scale money in strategy stays integer micros  
4. Fail closed on bad config  
5. Network/browser failures must not crash the runner silently — log and continue/retry once  
6. No secrets in repo  
7. Human execution mode remains default  
8. All new behavior covered by tests where deterministic; browser tests may use local HTML fixtures  

## Acceptance

- `pnpm verify` green  
- `pnpm session -- --once` produces shortlist artifacts from default source **or** documented fallback fixture mode `--fixture`  
- `pnpm capture` without `--url` uses default source config  
- Docs describe the one morning path  

## Agent roles

| Role | Responsibility |
|---|---|
| researcher | Find viable public premarket gainers sources + field availability |
| planner | Design session runner + adapters against existing packages |
| builder | Implement D1–D5 in code |
| reviewer | Verify acceptance, gaps, regressions |
| documenter | Align USER_WORKFLOW / CURRENT_STATUS / README |

## Implementation order

1. researcher + planner (parallel)  
2. builder (unified)  
3. reviewer  
4. documenter  
