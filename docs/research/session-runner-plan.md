# Session Runner Implementation Plan

Concrete plan for D1–D6 in `docs/TEAM_MISSION.md`. Builder-ready; no code in this artifact.

---

## 0. Current baseline (reuse, do not rewrite)

| Layer | Path | Role today |
|---|---|---|
| Strategy config + fail-closed validation | `packages/strategy/src/config.ts` | `loadStrategyConfig`, `emitCanonicalConfig`, `isWithinEntryWindow` |
| Qualify | `packages/strategy/src/qualify.ts` | volume/country/catalyst/price |
| Momentum + decay | `packages/strategy/src/momentum.ts` | 07:00→peak, dip buy, profit, decay |
| Money micros | `packages/strategy/src/money.ts` | fixed-scale integers |
| Packet types | `packages/browser-ingest/src/types.ts` | `BrowserResearchPacket` |
| Capture | `packages/browser-ingest/src/playwright-capture.ts` + `parse-gainers-html.ts` | URL → gainers table → packet |
| Enrich merge/gaps | `packages/browser-ingest/src/enrich.ts` | `mergeEnrichments`, `assessEnrichmentGaps` |
| Symbol page scrape | `packages/browser-ingest/src/playwright-enrich.ts` + `parse-enrichment-html.ts` | HTML → `CandidateEnrichment` |
| Shortlist | `packages/manual-desk/src/shortlist.ts` | report + text |
| CLIs | `scripts/{capture,enrich,shortlist,render-shortlist-html}-*.ts` | operator commands |
| Defaults | `config/strategy.defaults.json` | blueprint vars |
| Fixtures | `fixtures/browser-research/*` | offline sample |

**Gap vs mission:** no default gainers URL, no best-effort auto-enrich orchestration, no session loop, no dated session artifact dir, no named blueprint-eval suite.

---

## 1. New files / modules (exact paths)

### Config
1. **`config/browser-sources.defaults.json`** (new)  
   Default public gainers source(s) + optional per-symbol page templates. Config-driven; not hard-coded only in TS.

2. Optional later (not required for MVP if defaults live in browser-sources file): extend strategy defaults is **not** preferred for URLs—keep market-source config separate from strategy math defaults.

### Package: `packages/browser-ingest`
3. **`packages/browser-ingest/src/sources.ts`** (new)  
   Types + loader for `browser-sources.defaults.json`; resolve default source; `exactOptionalPropertyTypes`-safe.

4. **`packages/browser-ingest/src/adapters/gainers-adapter.ts`** (new)  
   Adapter interface + registry. Default adapter wraps existing `captureGainersPacket` with resolved URL/selector/parser id.

5. **`packages/browser-ingest/src/adapters/parse-gainers-finviz.ts`** (new, site-specific OK)  
   Optional specialized parser if generic table parser fails on default source HTML. Keep generic `parse-gainers-html.ts` as fallback.

6. **`packages/browser-ingest/src/adapters/parse-gainers-barchart.ts`** (new, only if researcher picks Barchart as default/secondary)  
   Same pattern: site parser → `BrowserGainerRow[]`.

7. **`packages/browser-ingest/src/enrichment-pipeline.ts`** (new)  
   Best-effort multi-step enrich orchestrator (see §4). Calls existing merge/assess/playwright-enrich; does not rewrite strategy.

8. **`packages/browser-ingest/src/session-paths.ts`** (new)  
   Pure helpers for session artifact layout under `fixtures/browser-research/sessions/YYYY-MM-DD/`.

9. **`packages/browser-ingest/src/session-runner.ts`** (new)  
   Core loop: validate → capture → enrich best-effort → shortlist → write artifacts → sleep/interval. No broker code.

10. **`packages/browser-ingest/src/index.ts`** (edit)  
    Re-export new modules only; do not change existing export semantics.

### Package: `packages/manual-desk` (minimal)
11. **`packages/manual-desk/src/render-html.ts`** (new)  
    Extract HTML rendering from `scripts/render-shortlist-html.ts` into a pure function `renderShortlistHtml(report, meta) → string` so session runner can call it without spawning a process. Keep script as thin CLI wrapper.

12. **`packages/manual-desk/src/index.ts`** (edit)  
    Export `renderShortlistHtml`.

### Scripts / root CLI
13. **`scripts/session.ts`** (new)  
    CLI for `pnpm session` (`--once`, loop, `--fixture`, flags).

14. **`scripts/capture-research.ts`** (edit)  
    If no `--url`, resolve default from `config/browser-sources.defaults.json`. Keep `--url` override.

15. **`scripts/enrich-research.ts`** (edit)  
    Add `--auto` path that runs enrichment pipeline (best-effort) without requiring hand-written full JSON when pages/config available. Keep `--from` / `--pages` / `--plan-only`.

16. **`scripts/render-shortlist-html.ts`** (edit)  
    Delegate body generation to `renderShortlistHtml`; preserve CLI flags.

17. **`package.json`** (edit)  
    Add scripts:
    - `"session": "tsx scripts/session.ts"`
    - optionally `"session:once": "tsx scripts/session.ts -- --once"`

### Fixtures
18. **`fixtures/browser-research/sources/`** (new dir)
    - `default-gainers.fixture.html` — real-structure snapshot of default source (sanitized, committed).
    - `default-symbol-detail.fixture.html` — if auto-enrich uses a page template.
    - Keep existing `sample-*.html` for regression.

19. **`fixtures/browser-research/sessions/.gitkeep`** (new)  
    Directory reserved for dated runs; gitignore generated contents except `.gitkeep` (add rule in `.gitignore`).

20. **`.gitignore`** (edit)  
    Ignore `fixtures/browser-research/sessions/*/packet.json`, `shortlist.*`, `run.log`, cycle subdirs—or ignore whole `sessions/*` except `.gitkeep`. Prefer:
    ```
    fixtures/browser-research/sessions/**
    !fixtures/browser-research/sessions/.gitkeep
    ```

### Tests
21. **`tests/browser-sources.test.ts`** (new)  
22. **`tests/gainers-adapter.test.ts`** (new)  
23. **`tests/enrichment-pipeline.test.ts`** (new)  
24. **`tests/session-runner.test.ts`** (new)  
25. **`tests/blueprint-evals.test.ts`** (new) — D5 subset  
26. Extend **`tests/browser-ingest.test.ts`** only if generic parser regressions appear.

### Docs (D6 — documenter after builder; note in plan)
27. **`docs/USER_WORKFLOW.md`**, **`docs/CURRENT_STATUS.md`**, **`README.md`** — update to `pnpm session` as primary morning path (documenter role; builder leaves TODOs only if needed).  
28. **`docs/research/premarket-sources.md`** — researcher output; builder consumes recommended default into `browser-sources.defaults.json`.  
29. **`docs/research/session-runner-plan.md`** — this plan (committed copy of planner artifact).

### Do **not** create
- New package for session (keep in `browser-ingest` + script).
- Broker/order modules.
- Provider-registry readiness gates for morning path.
- Rewrite of strategy money/qualify/momentum.

---

## 2. Default gainers adapter design (config-driven)

### 2.1 Config schema (`config/browser-sources.defaults.json`)

```json
{
  "schemaVersion": 1,
  "defaultGainersSourceId": "finviz-premarket-gainers",
  "gainersSources": [
    {
      "id": "finviz-premarket-gainers",
      "displayName": "Finviz premarket gainers (public screener)",
      "enabled": true,
      "url": "https://finviz.com/screener.ashx?v=111&s=ta_topgainers&f=sh_price_u20&t=premarket",
      "tableSelector": "#screener-table table.screener_table, table.screener_table",
      "parserId": "generic-table",
      "fallbackParserId": "finviz-screener",
      "timeoutMs": 45000,
      "notes": "URL/selector finalized from docs/research/premarket-sources.md; update if DOM drifts",
      "fixtureHtmlPath": "fixtures/browser-research/sources/default-gainers.fixture.html"
    }
  ],
  "symbolEnrichment": {
    "maxSymbols": 20,
    "pageTemplates": [
      {
        "id": "generic-quote",
        "enabled": false,
        "urlTemplate": "https://example.invalid/quote/{symbol}",
        "notes": "Enable only when a public quote page matches parse-enrichment-html or a dedicated parser"
      }
    ],
    "allowPartial": true,
    "retryOnce": true
  },
  "session": {
    "artifactRoot": "fixtures/browser-research/sessions",
    "writeCycleSubdirs": true
  }
}
```

**Builder rule:** Replace placeholder URL/selectors with researcher’s **#1 recommended default** from `docs/research/premarket-sources.md` before claiming D1 done. If researcher is late, ship with:
- enabled default pointing at **fixture file URL** for CI, and
- a second source entry `live-public` disabled until URL verified,
- or use researcher’s provisional URL + committed fixture for parser tests.

### 2.2 Types (`sources.ts`)

```ts
export type GainersParserId = "generic-table" | "finviz-screener" | "barchart-premarket";

export type GainersSourceConfig = {
  id: string;
  displayName: string;
  enabled: boolean;
  url: string;
  tableSelector?: string;
  parserId: GainersParserId;
  fallbackParserId?: GainersParserId;
  timeoutMs?: number;
  notes?: string;
  fixtureHtmlPath?: string;
};

export type BrowserSourcesConfig = {
  schemaVersion: 1;
  defaultGainersSourceId: string;
  gainersSources: GainersSourceConfig[];
  symbolEnrichment: { ... };
  session: { artifactRoot: string; writeCycleSubdirs: boolean };
};
```

Functions:
- `loadBrowserSourcesConfig(path?)` — fail closed on bad schema.
- `resolveDefaultGainersSource(config)` — enabled source matching `defaultGainersSourceId`, else first enabled.
- `resolveGainersSourceById(config, id)`.

### 2.3 Adapter interface (`gainers-adapter.ts`)

```ts
export type GainersCaptureRequest = {
  sessionLocalDate: string;
  timezone: string;
  topN: number;
  headless?: boolean;
  /** Override URL (CLI --url) */
  urlOverride?: string;
  /** Override selector */
  tableSelectorOverride?: string;
  /** Force source id */
  sourceId?: string;
  /** Use fixtureHtmlPath as file:// URL (session --fixture / tests) */
  fixtureMode?: boolean;
};

export type GainersAdapter = {
  id: string;
  capture(req: GainersCaptureRequest): Promise<BrowserResearchPacket>;
};
```

**Default implementation:**
1. Resolve source config.
2. Choose URL:
   - `urlOverride` if set
   - else if `fixtureMode` and `fixtureHtmlPath` → `pathToFileURL(resolve(fixtureHtmlPath)).href`
   - else `source.url`
3. Launch capture via existing `captureGainersPacket` **or** internal path that:
   - fetches HTML (Playwright, same as today)
   - selects parser by `parserId`
   - on parse failure, if `fallbackParserId`, retry parse once
   - on network failure: throw typed `GainersCaptureError` with retryable flag (runner retries once)
4. `buildResearchPacket` as today.

### 2.4 Parser strategy
- **Keep** `parseGainersHtmlTable` as `generic-table`.
- Add site parser only if fixture from real default source fails generic headers (`Symbol` / `Change%` / `Price|Last`).
- Site parser still returns `BrowserGainerRow[]` with same shape.
- Unit tests must use **committed fixture HTML** (no live network in unit tests).

### 2.5 CLI behavior for `pnpm capture`
| Flag | Behavior |
|---|---|
| no `--url` | Use default source from config |
| `--url X` | Override URL; default parser unless `--selector` |
| `--source <id>` | Pick named source from config |
| `--fixture` | Use source’s `fixtureHtmlPath` |
| `--plan-only` | Unchanged |
| `--selector` | Unchanged override |

Exit code 2 if no default source enabled and no `--url`/`--fixture`.

---

## 3. Session runner design

### 3.1 Module: `session-runner.ts`

**Public API:**

```ts
export type SessionRunnerOptions = {
  once?: boolean;
  fixtureMode?: boolean;
  sourceId?: string;
  date?: string;               // YYYY-MM-DD override
  nowLocalHHmm?: string;       // force shortlist clock (tests / replay)
  topN?: number;
  intervalMinutes?: number;    // default config.SCAN_INTERVAL_MINUTES
  startTimeHHmm?: string;      // default config.SCAN_START_TIME
  endTimeHHmm?: string;        // default: DIP_BUY_WINDOW_END + small grace OR 09:45; see below
  headed?: boolean;
  enrichAuto?: boolean;        // default true
  skipEnrich?: boolean;
  artifactRoot?: string;       // default from browser-sources.session.artifactRoot
  signal?: AbortSignal;
  /** injectable for tests */
  deps?: SessionRunnerDeps;
};

export type SessionCycleResult = {
  cycleIndex: number;
  sessionLocalDate: string;
  localTimeHHmm: string;
  paths: SessionArtifactPaths;
  packet: BrowserResearchPacket;
  report: ShortlistReport;
  enrichmentSummary: { ready: number; total: number; gaps: EnrichmentGap[] };
  errors: string[];
};

export async function runSession(options: SessionRunnerOptions): Promise<SessionCycleResult[]>;
export async function runSessionCycle(...): Promise<SessionCycleResult>;
```

### 3.2 Cycle algorithm (each scan)

1. **Validate config**  
   `loadStrategyConfig()` + `loadBrowserSourcesConfig()`. Fail closed → exit process code 2 (do not loop).

2. **Compute session clock** (timezone `PRIMARY_EXCHANGE_TIMEZONE`, default `America/New_York`)  
   - `sessionLocalDate` = options.date ?? today-in-zone  
   - `localTimeHHmm` = options.nowLocalHHmm ?? format now in zone as `HH:mm`  
   - **Baseline rule:** never pass scan start into momentum; strategy already fixes `GAIN_BASELINE_TIME = "07:00"`.

3. **Arm / wait (loop mode only)**  
   - If now < `SCAN_START_TIME` (default 07:00): sleep until start (log “armed, waiting”).  
   - If now > session end (see §3.3): stop loop cleanly.  
   - `--once` skips wait-for-start (runs immediately for dry-run).

4. **Capture**  
   - Call default gainers adapter.  
   - On failure: log error, **retry once** after 5s; if still fail, write `run.log` error, keep previous packet if any (loop), or exit 1 on `--once` with no prior success.  
   - Never silent-swallow.

5. **Enrich (best effort)**  
   - Unless `skipEnrich`.  
   - Run `runEnrichmentPipeline(packet, sourcesConfig)`.  
   - Partial results OK; attach gap summary to log.

6. **Shortlist**  
   - `buildShortlist(packet, {}, { nowLocalHHmm: localTimeHHmm })`.  
   - Do not invent fill/order state.

7. **Write artifacts** (see §5)  
   - Always write/overwrite latest pointers + cycle snapshot if enabled.

8. **Log human banner**  
   - Explicit: `executionMode=human-places-orders` / “You place the trade”.  
   - Counts: actionable BUY / WATCH / REJECT / readyForEntryMath.

9. **Sleep** `SCAN_INTERVAL_MINUTES` (default 15) unless `--once` or past end.

### 3.3 Session end condition (MVP)

Mission: “Session ends only when decisions complete and no open-position tracking is left hanging.”

**MVP scope (no position tracker yet):**
- End loop when local time > `DIP_BUY_WINDOW_END` + 2 minutes (default **09:30**), OR
- `--once` completed one cycle, OR
- SIGINT/SIGTERM (flush log, exit 0 if at least one cycle wrote artifacts).

**Do not implement** full fill/exit/decay desk in this mission beyond:
- shortlist already embeds sell targets when math ready;
- optional log line reminding operator of 15-min decay rule (text only; no timer daemon required for D3 acceptance).

Post-MVP (out of scope here): position journal + decay reminders.

### 3.4 Dependency injection (testability)

```ts
export type SessionRunnerDeps = {
  capture: (req: GainersCaptureRequest) => Promise<BrowserResearchPacket>;
  enrich: (packet: BrowserResearchPacket) => Promise<{ packet: BrowserResearchPacket; gaps: EnrichmentGap[] }>;
  shortlist: typeof buildShortlist;
  renderHtml: typeof renderShortlistHtml;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  writeFile: typeof writeFile;
  mkdir: typeof mkdir;
};
```

Default deps wire real Playwright + fs. Unit tests inject fixture capture/enrich.

### 3.5 `scripts/session.ts` flow

```
parseArgs → runSession → print summary paths → exit code
  0: at least one successful cycle
  1: runtime failure after retries
  2: bad config / bad args
```

---

## 4. Enrichment pipeline (best-effort)

### 4.1 Goals
- For top symbols, attempt: morning volume, 3m ADV, country, 07:00 price, peak, catalysts.
- Prefer browser automation when page templates enabled.
- Allow partial results with **explicit gaps** (`assessEnrichmentGaps`).
- `pnpm enrich -- --auto` works without hand-written full JSON when pages available.
- Never fail the session solely because enrichment is incomplete.

### 4.2 Pipeline stages (`enrichment-pipeline.ts`)

```ts
export type EnrichmentPipelineOptions = {
  sources: BrowserSourcesConfig;
  headless?: boolean;
  maxSymbols?: number;
  externalEnrichments?: CandidateEnrichment[]; // from --from
  pageTargets?: SymbolPageTarget[];           // from --pages
};

export async function runEnrichmentPipeline(
  packet: BrowserResearchPacket,
  options: EnrichmentPipelineOptions,
): Promise<{ packet: BrowserResearchPacket; gaps: EnrichmentGap[]; notes: string[] }>;
```

**Stage A — Operator / external JSON**  
If `externalEnrichments` provided, `mergeEnrichments`.

**Stage B — Explicit page targets**  
If `pageTargets` provided, `captureSymbolEnrichments` (existing), merge. On per-symbol failure: log, continue others; retry once per failed symbol if `retryOnce`.

**Stage C — Config page templates**  
If templates `enabled` and URL template has `{symbol}`:
- Build targets for top N incomplete symbols (`!readyForEntryMath`).
- Scrape + parse (generic enrichment HTML or site-specific parser if added).
- Merge partial fields only (existing `applyEnrichment` already field-wise).

**Stage D — In-packet peak/price heuristics (safe, limited)**  
If `peakPrice` missing but gainer `lastPrice` and `preMarketGainPercent` present:
- **Do not invent** `baselinePrice0700` from % gain (error-prone; not official 07:00).
- **May** set `currentPrice` from latest gainer lastPrice if missing.
- **May** raise `peakPrice` to max(existing peak, lastPrice) only when peak already present or when a source explicitly provides “high”; otherwise leave gap.
- Record researchNote: `peak inferred from last only if ...` — prefer **no silent inference** for baseline.

**Stage E — Gap report**  
`assessEnrichmentGaps`; append sourceNotes summarizing ready counts.

### 4.3 Failure policy
| Failure | Behavior |
|---|---|
| Single symbol page timeout | Log, skip symbol, continue |
| All enrichment stages empty | Return original packet + full gaps (session continues) |
| Invalid enrichment JSON | Fail that stage only if `--from` invalid (CLI exit 2); pipeline throws validation error |
| Playwright launch failure | Retry once; then return partial |

### 4.4 CLI mapping
- `pnpm enrich -- --packet P --plan-only` → unchanged.
- `pnpm enrich -- --packet P --from F` → Stage A.
- `pnpm enrich -- --packet P --pages pages.json` → Stage B.
- `pnpm enrich -- --packet P --auto` → Stages A–E with config templates; write packet.
- Session runner always uses `--auto` equivalent.

---

## 5. Artifact layout

Root: `fixtures/browser-research/sessions/YYYY-MM-DD/`

```text
fixtures/browser-research/sessions/2026-07-27/
  packet.json              # latest merged research packet (overwrite each cycle)
  shortlist.json           # latest ShortlistReport
  shortlist.html           # latest operator HTML
  run.log                  # append-only cycle log
  enrichment-gaps.json     # latest gap array (optional but recommended)
  cycles/                  # if writeCycleSubdirs true
    0700/
      packet.json
      shortlist.json
      shortlist.html
    0715/
      ...
    0900/
      ...
```

### 5.1 Path helper (`session-paths.ts`)

```ts
export type SessionArtifactPaths = {
  sessionDir: string;
  packet: string;
  shortlistJson: string;
  shortlistHtml: string;
  runLog: string;
  enrichmentGaps: string;
  cycleDir?: string;
};

export function buildSessionPaths(sessionLocalDate: string, localHHmm: string, root?: string): SessionArtifactPaths;
```

- `cycle` folder name = `localHHmm` with colon stripped → `0900`.
- Create dirs with `mkdir(..., { recursive: true })`.

### 5.2 `run.log` format (append)

```
[2026-07-27T11:15:02.123Z] cycle=0715 local=07:15 capture=ok gainers=20 enrich_ready=3/20 shortlist_buy=0 watch=3 reject=17
[2026-07-27T11:15:02.200Z] wrote packet.json shortlist.json shortlist.html
[2026-07-27T11:15:03.000Z] capture error: net::ERR...; retrying once
```

### 5.3 HTML requirements (D4)
- Reuse extracted `renderShortlistHtml`.
- Header must show: `execution=human-places-orders`, data mode, local `now`, session date.
- Sections: Actionable vs Rejected.
- Footer: “You place the trade · not live brokerage”.
- Optional: `<meta http-equiv="refresh" content="60">` **only if** easy; not required if file is regenerated every cycle (operator can leave browser open and reload). Prefer regenerating file each cycle over complex live server.

---

## 6. Tests to add

### 6.1 Adapter / sources
| Test file | Cases |
|---|---|
| `tests/browser-sources.test.ts` | load defaults; fail closed bad schema; resolve default id; fixture path present |
| `tests/gainers-adapter.test.ts` | parse committed `default-gainers.fixture.html` → ≥1 rows; fixtureMode capture via Playwright file URL; `--url` override path unit-level; generic parser still passes sample-gainers-table |

### 6.2 Enrichment pipeline
| Case | Expect |
|---|---|
| Bare packet + empty stages | gaps all missing; no throw |
| Merge sample-enrichments | readyForEntryMath true for ABCD |
| Playwright local detail fixture | fields populated |
| Partial merge | missing fields remain listed |
| Per-symbol failure isolation | other symbols still enriched |

### 6.3 Session runner
| Case | Expect |
|---|---|
| `--once` + fixtureMode + injected clock `09:10` | writes `packet.json`, `shortlist.json`, `shortlist.html`, `run.log` under `sessions/YYYY-MM-DD/` |
| capture fails twice | cycle errors recorded; `--once` exit failure |
| capture fails once then succeeds | retry path works |
| loop with fake sleep + 2 intervals | two cycle subdirs |
| config invalid | throws before capture |
| action outside window | WATCH not BUY |

Use temp dir as `artifactRoot` in tests (os.tmpdir), not real fixtures sessions.

### 6.4 Blueprint evals subset (`tests/blueprint-evals.test.ts`)

Name tests with ids for traceability:

| Id | Spec | Implementation mapping |
|---|---|---|
| **ev1** | defaults emit | Exact `emitCanonicalConfig(loadStrategyConfig())` string equals current gold line in `strategy-config.test.ts` (can re-export assertion here or move single source of truth) |
| **ev7** | high-momentum entry | `baseline 3.50`, `peak 9.00` → `HIGH_MOMENTUM_ENTRY`, `buyLimit 6.75`, profit `20%`, `gainBaseline "07:00"` |
| **ev8** | low-momentum interpolation | gain in [50,100): `LOW_MOMENTUM_ENTRY`; `interpolateLowRunDip(50%)==10%`; near 100% closer to 15% than 10% |
| **ev9** | outside window blocked | shortlist with sample packet `now=08:00` → ABCD `action !== "BUY_LIMIT_IF_IN_WINDOW"` (WATCH) |
| **ev14** | volume denominator | qualify uses `currentMorningVolume / threeMonthAverageDailyVolume`; ratio `==1` rejects `VOLUME_NOT_UNUSUAL`; ratio `>1` can qualify with other fields; document ADV is **3-month average daily volume** field |
| **ev15** | inclusive window | `isWithinEntryWindow("09:00")===true`, `"09:28"===true`, `"08:59"===false`, `"09:29"===false` |
| **ev16** | scan start override ≠ baseline | `loadStrategyConfig({ SCAN_START_TIME: "06:30" })` → `GAIN_BASELINE_TIME==="07:00"` and momentum still uses 07:00 baseline field (not scan start) |

Existing tests already cover much of this; **blueprint-evals** is the named mission suite (may call shared helpers to avoid duplication, but must exist as named cases).

### 6.5 Regression
- Keep all existing 57+ tests green.
- `pnpm verify` must pass.

---

## 7. Exact CLI surface

### Root `package.json` scripts

```json
"session": "tsx scripts/session.ts",
"capture": "tsx scripts/capture-research.ts",
"enrich": "tsx scripts/enrich-research.ts",
"shortlist": "tsx scripts/shortlist.ts",
"shortlist:html": "tsx scripts/render-shortlist-html.ts"
```

### `pnpm session`

```text
pnpm session -- [options]

Options:
  --once                 Run a single capture→enrich→shortlist cycle and exit
  --fixture              Use configured fixture HTML instead of live URL
  --source <id>          Gainers source id from browser-sources config
  --date YYYY-MM-DD      Session local date (default: today in exchange TZ)
  --now HH:mm            Force operator clock for shortlist window logic
  --top N                Override TOP_N_GAINERS
  --interval M           Override SCAN_INTERVAL_MINUTES (loop mode)
  --start HH:mm          Override SCAN_START_TIME (arming only; not baseline)
  --end HH:mm            Override loop end time (default ~09:30)
  --headed               Show browser
  --skip-enrich          Capture + shortlist only
  --no-auto-enrich       Alias of skip enrich stages C (if needed); prefer --skip-enrich
  --out-root <path>      Override artifact root (default fixtures/browser-research/sessions)
  --help
```

**Acceptance commands:**
```bash
pnpm session -- --once --fixture --now 09:10
pnpm capture -- --fixture
# or live:
pnpm capture
pnpm session -- --once --now 09:10
```

### `pnpm capture` (updated)

```text
pnpm capture -- [--url <url>] [--source <id>] [--fixture] [--out path] [--date YYYY-MM-DD]
               [--top N] [--selector css] [--headed] [--plan-only]
```

- Zero `--url` ⇒ default source config.
- `--fixture` ⇒ file URL from source.fixtureHtmlPath.

### `pnpm enrich` (updated)

```text
pnpm enrich -- --packet <session.json> --plan-only
pnpm enrich -- --packet <session.json> --from <enrichments.json> [--out path]
pnpm enrich -- --packet <session.json> --pages <pages.json> [--out path] [--headed]
pnpm enrich -- --packet <session.json> --auto [--out path] [--headed]
```

### Unchanged
```text
pnpm shortlist -- [--packet path] [--now HH:mm] [--json]
pnpm shortlist:html -- [--packet path] [--now HH:mm] [--out path]
pnpm verify
```

### Morning path (docs target)

```bash
pnpm verify   # once per setup
pnpm session -- --once --now 09:10          # dry-run / first live attempt
pnpm session                                # armed loop from SCAN_START_TIME
open fixtures/browser-research/sessions/$(date +%F)/shortlist.html
# Human places orders from shortlist; system does not.
```

---

## 8. What NOT to rewrite

| Do not rewrite | Why |
|---|---|
| `packages/strategy/src/money.ts` | Fixed-scale micros contract |
| `packages/strategy/src/qualify.ts` logic | Mission says reuse; only call it |
| `packages/strategy/src/momentum.ts` formulas | High/low dip math already correct |
| `loadStrategyConfig` baseline invariant | GAIN_BASELINE_TIME fixed 07:00 |
| `BrowserResearchPacket` schemaVersion/shape | Unless additive optional fields only |
| `mergeEnrichments` / gap assessment core | Extend via pipeline wrapper |
| Provider/exchange registry readiness as session gate | Explicit non-goal |
| Broker order routing / Alpaca/etc. | Human places orders |
| Voltage Garden / full state machine from AGENTIC_SYSTEM_BUILD_PLAN | Out of mission scope |
| `packages/contracts` contribution policy | Unrelated to morning loop |
| Demo fixture symbols as “product” | Keep for tests; docs remove “demo is product” language (documenter) |

**Allowed thin edits:** export surfaces, CLI arg parsing, HTML extract to library function, capture default URL resolution, `.gitignore`.

---

## 9. Implementation order for builder

1. **Config + types**  
   `config/browser-sources.defaults.json`, `sources.ts`, loader tests.  
   Wire researcher’s default URL when available; otherwise fixture-backed default + documented live URL TODO.

2. **Fixture HTML**  
   Commit `default-gainers.fixture.html` matching real structure; parser tests green offline.

3. **Gainers adapter**  
   `gainers-adapter.ts` + optional site parser; update `capture-research.ts` for zero-`--url`.

4. **HTML render extract**  
   `manual-desk/src/render-html.ts`; thin CLI wrapper.

5. **Enrichment pipeline**  
   `enrichment-pipeline.ts`; `enrich --auto`; tests with fixtures.

6. **Session paths + runner**  
   `session-paths.ts`, `session-runner.ts`, `scripts/session.ts`, package.json script.

7. **Blueprint evals**  
   `tests/blueprint-evals.test.ts` for ev1/7/8/9/14/15/16.

8. **Verify**  
   `pnpm verify`; manual `pnpm session -- --once --fixture --now 09:10`.

9. **Hand off to documenter**  
   USER_WORKFLOW / CURRENT_STATUS / README morning path.

---

## 10. Engineering constraints checklist

- TypeScript monorepo, Vitest, Playwright (existing).
- `exactOptionalPropertyTypes`: use conditional spreads (as in `shortlist.ts` / `enrich.ts`), never assign bare `undefined` to optional props.
- Money stays integer micros inside strategy.
- Fail closed on bad config.
- Network/browser failures: log + retry once; do not crash loop silently.
- No secrets in repo.
- `executionMode` remains human-places-orders.
- Deterministic unit tests offline; browser tests use local HTML fixtures.

---

## 11. Acceptance mapping

| Mission acceptance | How plan satisfies |
|---|---|
| `pnpm verify` green | Full test suite + typecheck + validate |
| `pnpm session -- --once` artifacts | Session runner writes under `sessions/YYYY-MM-DD/` |
| Default or `--fixture` | Config default + fixture mode |
| `pnpm capture` without `--url` | Default source resolution |
| Docs one morning path | D6 documenter; plan defines command |
| D5 evals | Named `blueprint-evals` tests |
| Human execution explicit | Shortlist HTML/text + session log banner |

---

## 12. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Public site DOM changes / anti-bot | Config-driven URL/selector; committed fixture for CI; site-specific parser; retry once; partial session still writes shortlist from last good packet |
| Researcher default source delayed | Ship fixtureMode acceptance first; plug live URL without code rewrite |
| Enrichment rarely fully auto on public pages | Best-effort + gaps; keep `--from` JSON path; session never blocks on full readiness |
| Over-inferring 07:00 baseline from % change | **Forbidden** in pipeline; leave gap |
| Loop runs outside market days | MVP OK; optional later calendar check (non-goal now) |
| Accidental commit of session PII/URLs | gitignore sessions/* |
| Scope creep into broker/state machine | Explicit §8 denylist |

---

## 13. Builder file-touch summary

**Create:**  
`config/browser-sources.defaults.json`  
`packages/browser-ingest/src/sources.ts`  
`packages/browser-ingest/src/adapters/gainers-adapter.ts`  
`packages/browser-ingest/src/adapters/parse-gainers-*.ts` (only if needed)  
`packages/browser-ingest/src/enrichment-pipeline.ts`  
`packages/browser-ingest/src/session-paths.ts`  
`packages/browser-ingest/src/session-runner.ts`  
`packages/manual-desk/src/render-html.ts`  
`scripts/session.ts`  
`fixtures/browser-research/sources/default-gainers.fixture.html`  
`fixtures/browser-research/sessions/.gitkeep`  
`tests/browser-sources.test.ts`  
`tests/gainers-adapter.test.ts`  
`tests/enrichment-pipeline.test.ts`  
`tests/session-runner.test.ts`  
`tests/blueprint-evals.test.ts`  
`docs/research/session-runner-plan.md` (this plan)

**Edit:**  
`packages/browser-ingest/src/index.ts`  
`packages/manual-desk/src/index.ts`  
`scripts/capture-research.ts`  
`scripts/enrich-research.ts`  
`scripts/render-shortlist-html.ts`  
`package.json`  
`.gitignore`  

**Later (documenter):**  
`docs/USER_WORKFLOW.md`, `docs/CURRENT_STATUS.md`, `README.md`

**Do not rewrite:** strategy math packages, packet schema (non-additive), contracts registries as session dependency.

---

## 14. Definition of done for builder

1. `pnpm capture` with no `--url` resolves config default (or clear error if misconfigured).  
2. `pnpm session -- --once --fixture --now 09:10` creates the four required artifacts under `fixtures/browser-research/sessions/<date>/`.  
3. Enrichment pipeline returns partial gaps without throwing.  
4. Shortlist HTML states human execution.  
5. `tests/blueprint-evals.test.ts` covers ev1, ev7, ev8, ev9, ev14, ev15, ev16.  
6. `pnpm verify` green.  
7. No broker code; no strategy formula rewrites.