# Your user workflow

System researches and calculates. **You place trades in your broker.**

## Morning path (preferred)

```bash
cd /Users/kc/premarket-agensystem
pnpm install
pnpm exec playwright install chromium   # once

# Offline dry-run (fixture gainers, no live site)
pnpm session -- --once --fixture --now 09:10

# Open latest shortlist
open fixtures/browser-research/sessions/*/shortlist.html
```

Live capture (default source: StockAnalysis premarket gainers):

```bash
# One cycle against default live URL (needs market hours / page available)
pnpm session -- --once --now 09:10

# Capture + auto enrich (Finviz volume/ADV + Yahoo volume/news), then shortlist
pnpm capture -- --out fixtures/browser-research/session-$(date +%F).json
pnpm enrich -- --packet fixtures/browser-research/session-$(date +%F).json --auto
pnpm enrich -- --packet fixtures/browser-research/session-$(date +%F).json --plan-only
# Optional: merge hand research for official catalysts / 07:00 print
# pnpm enrich -- --packet ... --from enrichments.json
pnpm shortlist -- --packet fixtures/browser-research/session-$(date +%F).json --now 09:10
pnpm shortlist:html -- --packet fixtures/browser-research/session-$(date +%F).json --now 09:10
```

Loop until after the entry window (live machine):

```bash
pnpm session
```

## What each step does

| Command | Result |
|---|---|
| `pnpm session -- --once --fixture` | Full cycle offline → `sessions/DATE/packet.json` + `shortlist.html` |
| `pnpm capture` | Gainers list via default source (or `--url` / `--fixture`) |
| `pnpm enrich -- --plan-only` | Missing volume / country / 07:00 / peak / catalysts |
| `pnpm enrich -- --from file.json` | Merge research JSON |
| `pnpm enrich -- --auto` | Finviz + Yahoo site parsers + gap report |
| `pnpm shortlist` | Text action list |
| `pnpm shortlist:html` | Browser view |

## Artifacts

```text
fixtures/browser-research/sessions/YYYY-MM-DD/
  packet.json
  shortlist.json
  shortlist.html
  run.log
  enrichment-gaps.json
  cycles/HHMM/…
```

## You trade

For each `BUY_LIMIT_IF_IN_WINDOW` row:

1. Buy limit at printed price  
2. Only **09:00–09:28** ET (default)  
3. On fill, sell limit at printed target  
4. After ~15 min, decay target per strategy rules  

System does **not** send orders.

## Practice without live markets

```bash
pnpm shortlist -- --packet fixtures/browser-research/sample-session.json --now 09:10
pnpm shortlist:html -- --packet fixtures/browser-research/sample-session.json --now 09:10
pnpm session -- --once --fixture --now 09:10
```

## Defaults

- Gainers source: `config/browser-sources.defaults.json` → StockAnalysis  
- Strategy: `config/strategy.defaults.json` + blueprint  
- Research notes: `docs/research/premarket-sources.md`  
- Status: `docs/CURRENT_STATUS.md`  
