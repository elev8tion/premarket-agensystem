# Current status

Last updated: 2026-07-27  
Head: manual pre-market shortlist desk (human places trades)

**Your day-to-day path:** [`docs/USER_WORKFLOW.md`](USER_WORKFLOW.md)

## Goal (from blueprint)

Each pre-market session:

1. Find top pre-market gainers  
2. Filter: volume, catalyst, country, price  
3. Track morning gain from the **07:00** baseline  
4. Compute dip buy limit and profit target  
5. Show a shortlist only inside the **09:00–09:28** entry window rules  
6. You place and manage the trade  

Auto-broker execution is **out of scope for now**.

## What is built

| Piece | Location | Role |
|---|---|---|
| Strategy defaults | `config/strategy.defaults.json` | Blueprint variables |
| Money + config | `packages/strategy` | Fixed-scale math, validation, config emit |
| Qualify | `packages/strategy` | Volume / country / catalyst / price filters |
| Momentum | `packages/strategy` | 07:00→peak gain, dip buy, profit target, decay |
| Browser packet types | `packages/browser-ingest` | Research packet schema |
| Capture gainers | `pnpm capture` | Playwright public table → packet |
| Enrich symbols | `pnpm enrich` | Volume, country, 07:00, peak, catalysts |
| Shortlist desk | `pnpm shortlist` | Operator action list (you trade) |
| Fixtures | `fixtures/browser-research/` | Offline samples |
| Tests | `tests/` | 57 tests (verify suite) |

## Operating mode

- `operatingMode`: `manual-shortlist`  
- `executionMode`: `human-places-orders`  
- `dataMode`: `browser-research`  

No broker credentials. No automatic orders.

## Daily workflow

```bash
# 1) Capture ranked pre-market gainers from a public page
pnpm capture -- --url <public-gainers-url> --out fixtures/browser-research/session-YYYY-MM-DD.json

# 2) See what each symbol still needs
pnpm enrich -- --packet fixtures/browser-research/session-YYYY-MM-DD.json --plan-only

# 3) Merge research (JSON file and/or symbol detail pages)
pnpm enrich -- --packet fixtures/browser-research/session-YYYY-MM-DD.json --from enrichments.json
# or:
# pnpm enrich -- --packet ... --pages '[{"symbol":"ABCD","url":"https://..."}]'

# 4) Produce shortlist (exchange-local time)
pnpm shortlist -- --packet fixtures/browser-research/session-YYYY-MM-DD.json --now 09:10
```

Offline demo:

```bash
pnpm shortlist -- --packet fixtures/browser-research/sample-session.json --now 09:10
pnpm capture:plan
pnpm enrich -- --packet fixtures/browser-research/sample-session.json --plan-only
```

## Default strategy numbers

From `pre-market-momentum-trading-workflow.agent.json` / `config/strategy.defaults.json`:

- Scan start **07:00**, every **15** minutes  
- Top **20** gainers  
- Unusual volume: morning volume / 3-month ADV **> 1** (prefer **≥ 50×**)  
- Price floor **$1.00**; stable tier **≥ $5.00**  
- Safe countries: US, UK, Canada; high-risk (e.g. China) needs independent confirmation  
- Buy window **09:00–09:28** (inclusive)  
- High run **≥ 100%** from 07:00 → buy **25%** off peak, target **+20%**  
- Low run **50–100%** → dip **10–15%** interpolated, target **+10%**  
- Gain baseline fixed at **07:00** (not scan start)  
- If target not hit in **15** minutes, decay profit target over time  

## What “done” looks like for a session

Shortlist text includes:

- `CONFIG_VALID` with effective variables  
- `SCAN_COMPLETE` selected symbols  
- Actionable rows: `BUY_LIMIT_IF_IN_WINDOW` or `WATCH` with buy limit + sell target  
- Rejected rows with reason codes  
- Explicit note that **you** place the order  

## What is blocking real (non-demo) use

1. **No default live gainers URL** — capture requires a public page our HTML table parser understands.  
2. **Enrichment is still operator-heavy** — volume, country, 07:00, peak, catalysts are not auto-filled from most live sites.  
3. **No single morning button** — capture / enrich / shortlist are separate commands.  
4. **No 15-minute auto rescan** — re-run manually.  

The shortlist **math and UI work**. Live **data collection** is the gap. See [`USER_WORKFLOW.md`](USER_WORKFLOW.md).

## Next work (priority order)

### 1. Real morning dry-run

Run capture → enrich → shortlist against a live public pre-market gainers page. Note parser gaps and missing fields.

### 2. Harden the loop

- Default gainers source that works every morning  
- Faster / less manual enrichment  
- Single command: capture → enrich → shortlist HTML  
- Dated operator report file  

### 3. After the loop is reliable

- Session history / replay of past shortlists  
- Exit reminders (15-minute profit decay)  
- Optional broker integration only if you later want automation  

## Related docs

- Blueprint: `pre-market-momentum-trading-workflow.agent.json`  
- Long-range architecture notes: `AGENTIC_SYSTEM_BUILD_PLAN.md` (broader than current manual path)  
- Integration map: `docs/reference-inspiration-map.md`  
- Optional provider research notes: `docs/phase0-candidate-brief.md` (not required while browser-research + manual execution is the path)  
