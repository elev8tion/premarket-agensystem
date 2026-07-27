# Your user workflow

This is how **you** use the system day-to-day.

You do **not** need broker APIs.  
The system finds candidates and numbers. **You place trades in your own broker.**

---

## What the demo is

`shortlist-demo.html` is a **fake session**:

- symbols like ABCD / EFGH are made up  
- prices/volumes/news are fixture data  
- it only proves: math + filters + shortlist UI work  

It is **not** connected to live markets.

---

## What is stopping real use right now

| Blocker | Why it matters | Status |
|---|---|---|
| **No default live gainers source** | Capture needs a real public pre-market gainers page URL that our table parser understands | You must supply `--url` (or we hard-wire one later) |
| **Capture only gets the ranked list** | Live capture fills symbol + % change + last price. It does **not** auto-fill volume, country, 07:00 price, peak, or catalysts | Needs **enrich** step |
| **Enrich is still partly manual** | Unless symbol pages use our simple HTML format (`data-field` / labeled rows), you (or a browser agent) fill `enrichments.json` | Biggest daily friction |
| **No one-button morning run** | Today: capture → enrich → shortlist are separate commands | Works, but not seamless |
| **No live refresh loop** | No auto re-scan every 15 minutes | Manual re-run |
| **No broker connection** | By design for now — you trade | Not a bug |

**Bottom line:** the calculator and shortlist are real. The **live data plumbing** (gainers site + per-symbol research) is what still stands between you and a smooth morning use.

---

## Your real morning workflow

### Once (setup)

```bash
cd /Users/kc/premarket-agensystem
pnpm install
pnpm exec playwright install chromium
pnpm verify
```

### Every pre-market session

#### Step 1 — Capture gainers

Pick a **public** pre-market gainers page that has an HTML table with columns like Symbol / Change% / Price.

```bash
pnpm capture -- \
  --url "https://YOUR-PUBLIC-GAINERS-PAGE" \
  --out "fixtures/browser-research/session-$(date +%F).json" \
  --date "$(date +%F)"
```

If the table is nested, add:

```bash
  --selector "table#gainers"
```

**Output:** session JSON with ranked symbols (thin candidates).

#### Step 2 — See what’s missing

```bash
pnpm enrich -- \
  --packet "fixtures/browser-research/session-$(date +%F).json" \
  --plan-only
```

You’ll see per symbol: missing volume / country / 07:00 / peak / catalysts.

#### Step 3 — Enrich (research)

For each important symbol, gather:

- current morning volume  
- 3-month average daily volume  
- country of incorporation  
- **07:00** price (exchange local)  
- morning **peak** so far  
- official catalyst (issuer release / filing / exchange notice)

**Option A — JSON file** (most reliable today):

Create `enrichments.json`:

```json
[
  {
    "symbol": "AAPL",
    "currentMorningVolume": 1200000,
    "threeMonthAverageDailyVolume": 40000,
    "country": "US",
    "baselinePrice0700": "3.50",
    "peakPrice": "9.00",
    "catalysts": [
      {
        "kind": "issuer-release",
        "headline": "…",
        "source": "company IR",
        "publishedAt": "2026-07-27T10:00:00Z",
        "url": "https://…"
      }
    ],
    "sources": ["https://…"]
  }
]
```

```bash
pnpm enrich -- \
  --packet "fixtures/browser-research/session-$(date +%F).json" \
  --from enrichments.json
```

**Option B — symbol detail pages** (if pages match our simple HTML shape):

```bash
pnpm enrich -- \
  --packet "fixtures/browser-research/session-$(date +%F).json" \
  --pages pages.json
```

`pages.json`:

```json
[{ "symbol": "AAPL", "url": "https://…" }]
```

#### Step 4 — Shortlist (use this to trade)

Terminal:

```bash
pnpm shortlist -- \
  --packet "fixtures/browser-research/session-$(date +%F).json" \
  --now 09:10
```

Browser view:

```bash
pnpm shortlist:html -- \
  --packet "fixtures/browser-research/session-$(date +%F).json" \
  --now 09:10 \
  --out fixtures/browser-research/shortlist-today.html

open fixtures/browser-research/shortlist-today.html
```

#### Step 5 — You trade

For each `BUY_LIMIT_IF_IN_WINDOW` row:

1. Open **your** broker  
2. Place **buy limit** at the printed price  
3. Only between **09:00–09:28** exchange local  
4. On fill, place **sell limit** at printed target  
5. If not hit in ~15 minutes, manually trail/decay per your rules  

The system does **not** send orders.

---

## How to practice without live markets

```bash
pnpm shortlist -- --packet fixtures/browser-research/sample-session.json --now 09:10
pnpm shortlist:html -- --packet fixtures/browser-research/sample-session.json --now 09:10
open fixtures/browser-research/shortlist-demo.html
```

That is the demo you already saw.

---

## Minimum to call it “usable tomorrow morning”

1. One real gainers URL that `pnpm capture` can parse  
2. A way you actually fill enrichments (hand JSON is fine at first)  
3. Run shortlist at ~09:00 and trade from the list  

Until (1) and (2) exist for **live** pages, you can only use the **demo path**.

---

## Commands cheat sheet

| Intent | Command |
|---|---|
| Demo shortlist | `pnpm shortlist -- --packet fixtures/browser-research/sample-session.json --now 09:10` |
| Demo in browser | `pnpm shortlist:html -- --packet fixtures/browser-research/sample-session.json --now 09:10 && open fixtures/browser-research/shortlist-demo.html` |
| Capture live gainers | `pnpm capture -- --url <url> --out fixtures/browser-research/session-DATE.json` |
| What’s missing | `pnpm enrich -- --packet <session.json> --plan-only` |
| Merge research | `pnpm enrich -- --packet <session.json> --from enrichments.json` |
| Trade shortlist | `pnpm shortlist -- --packet <session.json> --now HH:mm` |
| Browser shortlist | `pnpm shortlist:html -- --packet <session.json> --now HH:mm --out … && open …` |

---

## Next build that unblocks you most

1. **Wire a real default gainers source** (one site that works every morning)  
2. **Reduce enrich friction** (templates + better scrapers, or agent-assisted fill)  
3. **One command:** `pnpm session` = capture → enrich plan → shortlist HTML  

Until then, workflow is real but **operator-heavy on data gathering**.
