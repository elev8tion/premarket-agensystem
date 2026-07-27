# Reference inspiration map

## Separation statement

The pre-market agent system and the external stock-trading reference toolchest are independent projects. They are not affiliated, integrated, endorsed, or jointly branded. The reference remains outside this repository and is not a dependency, fixture, generator input, runtime fallback, or source of approved providers.

This repository uses only independently implemented software patterns. It does not incorporate the reference catalog's records, selection, ordering, descriptions, code, schemas, contribution text, identifiers, images, hashes, or branding.

## Capability map

| Reference concept reviewed | Relevant need in this system | Independent target | Status |
|---|---|---|---|
| Typed catalog records | Machine-checkable integration facts | `packages/contracts/src/*-registry.ts` | Applied with project-native fields and IDs |
| Validated local loading | Fail-closed configuration | `packages/contracts/src/validation.ts` and `scripts/validate-config.ts` | Applied |
| Resource grouping and lookup | Separate broker, data, catalyst, and venue decisions | `config/registries/` and `config/decisions/integration-matrix.json` | Applied; registries intentionally empty |
| API-resource categories | Provider discovery dimensions | Provider service kinds, environments, capabilities, hard gates | Applied as original operational criteria; no providers transferred |
| News-resource categories | Separate official evidence from independent corroboration | `source-registry.ts` roles and operator-independence validation | Applied; no sources transferred |
| Exchange references | Explicit venue, timezone, currency, session, calendar, and notice-source configuration | `exchange-registry.ts` | Applied; no exchanges transferred |
| Contribution rules | Candidate intake, evidence requirements, duplicate controls, and human approval | `config/contribution-policy.json`, `CONTRIBUTING.md`, PR template, CI | Applied in original wording and code |
| Asset manifests and hashes | Future immutable evidence and fixture integrity | Planned evidence/config hashing in the event store | Pattern retained for a later phase; source assets excluded |
| Research/book taxonomies | Test vocabulary for momentum, risk, uncertainty, and operator bias | Future strategy, risk, and fault-injection fixtures | Inspiration only; no titles or catalog data transferred |
| Brand presentation | No operational value | None | Excluded |

## Identity boundary

- Project records use neutral identifiers: `provider-NNNN`, `source-NNNN`, `exchange-NNNN`, `evidence-NNNN`, `decision-*`, and `criterion-*`.
- External project names, module numbers, source lines, record order, commit IDs, and asset names are not runtime identifiers.
- Real provider or exchange names may be added only after independent primary-source research and only when operationally necessary.
- Third-party names are nominative references, not branding or endorsement.
- Registry records contain no credentials, account identifiers, authenticated URLs, or secret-bearing query parameters.

## What was applied now

1. A Node 22, pnpm, TypeScript, TypeBox, and Vitest foundation.
2. Original provider, catalyst-source, exchange, decision-matrix, and contribution-policy contracts.
3. Empty provider, source, and exchange registries to prevent unreviewed transfer or implicit endorsement.
4. Five explicit paper-only owner decisions: broker, market data, official catalyst sources, independent corroboration, and primary exchange.
5. Immutable hard-gate and scoring specifications that cannot be removed to bypass readiness.
6. Evidence-backed selection validation, paper-capability checks, cross-reference checks, and operator-independence checks.
7. Original contribution governance, clean-room attestations, generated JSON Schemas, deterministic CI validation, and adversarial tests.
8. A readiness command that fails closed until all five owner decisions are independently researched, approved, and selected.

## Remaining roadmap

### Gate A — Complete independent Phase 0 research

- Research candidate broker sandboxes from official operator documentation.
- Research timestamped pre-market data and entitlement terms.
- Research official issuer/regulatory/exchange publication sources.
- Research independent corroboration sources and operator identity.
- Select the primary exchange, IANA timezone, and authoritative calendar source.
- Add every candidate with primary evidence and `candidate` status.
- Review candidates, mark approved records, complete all hard gates and scores, and record owner rationale.
- Require `pnpm readiness` to pass.

### Gate B — Finish operational risk configuration

Define maximum order notional, shares, symbol/gross exposure, concurrent positions, buying-power reserve, daily loss/drawdown, quote age, spread/slippage, liquidity, stop loss, hard flat deadline, late-fill policy, halt policy, extended-hours/TIF policy, tick policy, missing-07:00 policy, and country policy.

### Gate C — Build the deterministic simulator slice

Implement configuration snapshots, pure strategy calculations, exchange-aware scheduling, the state machine, SQLite WAL event store, transactional outbox, market/news/broker simulators, and all blueprint evals as executable tests.

### Gate D — Prove safe reconciliation

Inject timeout-after-acceptance, duplicate delivery, partial fills, cancellation races, stale data, halts, database failure, and process crashes. Demonstrate that every run converges to authoritative broker truth and never marks unknown exposure flat.

### Gate E — Add supervisory surfaces

Only after the deterministic core passes: add bounded Pi agents, authenticated APIs, WebSocket projections, the operator UI, and the Pi TUI extension. Keep broker credentials and arbitrary broker HTTP outside Pi.

### Gate F — Paper and shadow operation

Run historical replay, deterministic simulation, paper broker with live data, and multi-week shadow operation. Live mode remains hard-disabled until security, broker, legal/compliance, and risk-owner reviews approve a separately signed live configuration.
