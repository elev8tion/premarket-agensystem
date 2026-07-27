# Integration architecture map

## Capability map

| Need | Target | Status |
|---|---|---|
| Machine-checkable integration facts | `packages/contracts/src/*-registry.ts` | Applied |
| Fail-closed configuration | `packages/contracts/src/validation.ts`, `scripts/validate-config.ts` | Applied |
| Separate broker, data, catalyst, and venue decisions | `config/registries/`, `config/decisions/integration-matrix.json` | Applied |
| Provider discovery dimensions | Service kinds, environments, capabilities, hard gates | Applied |
| Official vs independent source roles | `source-registry.ts` | Applied |
| Venue, timezone, session, calendar config | `exchange-registry.ts` | Applied |
| Candidate intake and evidence requirements | `config/contribution-policy.json`, `CONTRIBUTING.md`, PR template, CI | Applied |
| Future immutable evidence and fixture integrity | Event-store hashing | Later phase |

## Identity rules

- Project records use neutral identifiers: `provider-NNNN`, `source-NNNN`, `exchange-NNNN`, `evidence-NNNN`, `decision-*`, and `criterion-*`.
- Registry records contain no credentials, account identifiers, authenticated URLs, or secret-bearing query parameters.

## What is in place

1. Node 22, pnpm, TypeScript, TypeBox, and Vitest foundation.
2. Provider, catalyst-source, exchange, decision-matrix, and contribution-policy contracts.
3. Seeded candidate registries and five unresolved paper-only owner decisions.
4. Immutable hard-gate and scoring specifications.
5. Evidence-backed selection validation, paper-capability checks, cross-reference checks, and operator-independence checks.
6. Contribution governance, generated JSON Schemas, deterministic CI validation, and tests.
7. Readiness command that fails closed until all five owner decisions are approved and selected.

## Remaining roadmap

### Gate A — Complete Phase 0 selections

- Approve candidates from official operator documentation.
- Complete hard gates and scores.
- Record owner rationale.
- Require `pnpm readiness` to pass.

### Gate B — Operational risk configuration

Define maximum order notional, shares, symbol/gross exposure, concurrent positions, buying-power reserve, daily loss/drawdown, quote age, spread/slippage, liquidity, stop loss, hard flat deadline, late-fill policy, halt policy, extended-hours/TIF policy, tick policy, missing-07:00 policy, and country policy.

### Gate C — Deterministic simulator

Implement configuration snapshots, pure strategy calculations, exchange-aware scheduling, the state machine, SQLite WAL event store, transactional outbox, market/news/broker simulators, and blueprint evals as tests.

### Gate D — Reconciliation proof

Inject timeout-after-acceptance, duplicate delivery, partial fills, cancellation races, stale data, halts, database failure, and process crashes. Every run must converge to authoritative broker truth.

### Gate E — Supervisory surfaces

Add bounded Pi agents, authenticated APIs, WebSocket projections, operator UI, and Pi TUI extension. Keep broker credentials and arbitrary broker HTTP outside Pi.

### Gate F — Paper and shadow operation

Run historical replay, deterministic simulation, paper broker with live data, and multi-week shadow operation. Live mode remains hard-disabled until security, broker, and risk-owner reviews approve a signed live configuration.
