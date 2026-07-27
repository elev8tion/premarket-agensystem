# Integration architecture map

## Current product path

**Manual shortlist desk** — browser research in, calculations out, human places orders.

See [`docs/CURRENT_STATUS.md`](CURRENT_STATUS.md) for the live workflow and next steps.

## Capability map

| Need | Target | Status |
|---|---|---|
| Strategy defaults from blueprint | `config/strategy.defaults.json`, `packages/strategy` | Applied |
| Qualification filters | `packages/strategy` qualify | Applied |
| 07:00 baseline momentum + dip/profit math | `packages/strategy` momentum | Applied |
| Browser research packet | `packages/browser-ingest` | Applied |
| Capture public gainers table | `pnpm capture` | Applied |
| Per-symbol enrichment | `pnpm enrich` | Applied |
| Operator shortlist | `pnpm shortlist` / `packages/manual-desk` | Applied |
| Machine-checkable provider/source registries | `packages/contracts`, `config/registries` | Available; not required for manual path |
| Fail-closed config validation | `packages/contracts` + strategy config | Applied |
| Auto broker execution | — | Deferred (human places trades) |
| Future event-store / UI / Pi extension | later phases | Not started on this path |

## Identity rules

- Strategy symbols are uppercase tickers from research packets.  
- Registry records (if used) use neutral IDs: `provider-NNNN`, `source-NNNN`, `exchange-NNNN`.  
- Registry/research records contain no credentials or secret-bearing URLs.  

## What is in place

1. Node 22, pnpm, TypeScript, Vitest, Playwright.  
2. Strategy engine: config emit, qualify, momentum, profit decay.  
3. Browser capture → enrich → shortlist pipeline.  
4. Fixtures and 57 automated tests.  
5. Optional Phase 0 provider/source registries (candidate research only).  

## Remaining roadmap

### Now — harden manual desk

1. Real morning dry-run on a live public gainers page.  
2. Site-specific parsers as needed.  
3. Batch enrichment + one-shot session command.  
4. Dated operator report output.  

### Next — operator comfort

- Session history / replay  
- Exit reminders (15-minute profit decay)  

### Later — only if requested

- Broker paper API  
- Daemon / event store / web UI / Pi extension from `AGENTIC_SYSTEM_BUILD_PLAN.md`  

## Related docs

- [`docs/CURRENT_STATUS.md`](CURRENT_STATUS.md)  
- [`docs/phase0-candidate-brief.md`](phase0-candidate-brief.md) — optional provider notes; not blocking manual path  
- `AGENTIC_SYSTEM_BUILD_PLAN.md` — long-range architecture beyond current manual desk  
