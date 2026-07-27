# Voltage Garden Design System

**A self-contained, language-agnostic UI specification.** Give this file to any coding agent, in any stack (React, Vue, Svelte, Flutter, SwiftUI, plain HTML — anything that renders pixels), and it can reproduce this design faithfully. Every value in here is exact and normative. When this document and your instincts disagree, this document wins.

Machine-readable tokens ship alongside this file:
- `tokens/tokens.json` — W3C Design Tokens format (transform with Style Dictionary or read directly)
- `tokens/tokens.css` — CSS custom properties + base styles + entrance animations
- `tokens/tailwind.config.js` — Tailwind v3+ drop-in

---

## 1. Identity — what this design *is*

A dark, cinematic operations console. Near-black void background, bone-white text at stepped opacities, one loud acid-lime accent used sparingly and always meaningfully. Surfaces are barely-there translucent films over the void, separated by hairline borders rather than shadows. Heavy glass blur is reserved for floating chrome (nav, palettes, modals). Everything enters the screen with the same soft cascading rise. A faint film-grain sits over the whole app.

Personality in one line: **quiet dark field, hairline structure, one electric color that means "alive."**

Five rules that make or break the look:
1. Lime `#9DD522` is a *signal*, not a decoration. It marks: the active/selected item, the primary action, and "busy/running" states. Never use it for large fills, headings, or ambient decoration.
2. Depth comes from **border + background alpha steps**, not drop shadows. Shadows exist only under floating chrome (nav island, modals, primary button glow, status glows).
3. Text hierarchy is done with **opacity, not color hue**: one bone-white ink at 100% / 65% / 35% / 20%.
4. Radii are generous: 20px cards, 12px buttons/inputs, full-round pills.
5. Motion is one easing curve everywhere: `cubic-bezier(0.32, 0.72, 0, 1)`.

---

## 2. Color

### Core

| Token | Value | Use |
|---|---|---|
| `void` | `#0A0A0A` | App background. Never pure black. |
| `panel` | `#0C0C10` | Opaque shells: modals, command palette, dropdowns. Slightly blue-black, distinct from void. |
| `surface` | `rgba(233,236,224,0.03)` | Card/panel fill |
| `surface-hover` | `rgba(233,236,224,0.05)` | Card hover fill |
| `surface-raised` | `rgba(233,236,224,0.06)` | Elevated in-page panels, badges |
| `border` | `rgba(233,236,224,0.08)` | Default hairline border |
| `border-hover` | `rgba(233,236,224,0.12)` | Border on hover |
| `border-strong` | `rgba(233,236,224,0.18)` | Inputs, emphasized outlines |

### Accent (acid lime)

| Token | Value | Use |
|---|---|---|
| `accent` | `#9DD522` | Primary buttons, active markers, busy states, sparklines |
| `accent-hover` | `#8BC01E` | Primary button hover |
| `accent-bright` | `#D3ED2F` | Peak highlight, hover text accent, gradients |
| `accent-dark` | `#699520` | Deep accent shade |
| `accent-muted` | `rgba(157,213,34,0.12)` | **The universal "active/selected" wash.** Active nav link, selected list item, selected chip, focused command-palette row — always exactly this value. |
| `accent-glow` | `rgba(157,213,34,0.25)` | Glow shadows around accent elements |

### Support (earth tones — rare, for illustrative/graphic moments only)

`olive-dark #354A21` · `olive-moss #4B5F2C` · `olive-gray #5A6656` · `teal-gunmetal #364948`

### Text (one ink, four opacities)

| Token | Value | Use |
|---|---|---|
| `text-primary` | `#E9ECE0` | Headings, values, active items |
| `text-secondary` | `rgba(233,236,224,0.65)` | Body copy, descriptions |
| `text-tertiary` | `rgba(233,236,224,0.35)` | Labels, metadata, inactive nav |
| `text-muted` | `rgba(233,236,224,0.20)` | Placeholders, hints, disabled |

### Status

| State | Color | Tinted fill |
|---|---|---|
| success / idle / online / connected | `#22C55E` | color at 10% alpha |
| busy / running / active | `#9DD522` | `rgba(157,213,34,0.12)` |
| warning | `#F59E0B` | color at 10% alpha |
| error / danger | `#EF4444` | `rgba(239,68,68,0.15)` |
| stopped / created / offline | `#6B7280` | white at 4–5% alpha |

Status chips/pills always follow the formula: **text = status color, background = same color at 10–15% alpha, optional 1px border = same color at 20% alpha.** Never solid status fills.

---

## 3. Typography

Three families:
- **Display — "Clash Display"** (weights 500–700). Page titles, section titles, hero numbers. Fontshare: `https://api.fontshare.com/v2/css?f[]=clash-display@500,600,700`
- **Body — "Satoshi"** (weights 400–700). Everything else. Fontshare: `https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700`
- **Mono — "JetBrains Mono"** (400–500). Code, terminal, IDs, token counts, keyboard hints, numeric estimates. Google Fonts.

Non-web stacks: bundle the font files, or substitute the nearest geometric grotesque (display) + neutral humanist sans (body) — but keep the *scale and treatment* below exactly.

### Scale (used values, not a theoretical ramp)

| Role | Spec |
|---|---|
| Page title | Display, 26px, weight 600, letter-spacing −0.03em, text-primary |
| Hero stat number | Body/Display, 28px, weight 600, letter-spacing −0.03em, line-height tight |
| Modal title | 17px, weight 600 |
| Section title | Display, 15px, weight 600, letter-spacing −0.01em, text-primary at 85% |
| Card title | 13–14px, weight 600, text-primary |
| Body / list item | 12.5–13px, weight 500, text-secondary |
| Metadata / sub | 11–12px, weight 500, text-tertiary or text-muted |
| Micro / eyebrow label | 10–11px, weight 500–600, UPPERCASE, letter-spacing +0.04 to +0.12em, text-muted |
| Mono values | Mono, 11–20px, weight 500–700 depending on prominence |

**The eyebrow label is a signature move**: `10px · uppercase · tracking 0.06em · muted` above data values (card stat columns use 0.06em; command-palette group labels 0.1em; sidebar section labels 0.12em — more tracking as text gets more structural).

Negative tracking (−0.02 to −0.03em) on anything 17px and up. Positive tracking only on uppercase micro text. Never track body text.

---

## 4. Space, radius, layout

### Spacing rhythm
- Card padding: **16px** (compact cards, list rows) or **18px** (feature cards, feeds)
- Modal padding: 18–20px vertical / 24px horizontal; footer 14px vertical
- Dominant grid gap: **12px** (stat grids, card grids)
- Tight inline gaps: 6–10px; list-row gaps 8px
- Between major page sections: **24px**
- Page padding: **24px top / 32px sides+bottom** desktop; 16px below 968px

### Radii
- Cards: **20px** · Buttons & inputs: **12px** · Modals/palette: **16–24px** (bigger panel → bigger radius) · Pills/dots/avatars: **9999px** · Micro chips: 4–10px

### Layout constants
- Content max-width: **1440px**, centered
- Optional sidebar: **220px** expanded / 60px collapsed; auto-collapse < 1100px, hidden < 968px
- Floating nav island (signature): sticky, `top: 12px`, centered, `width: max-content`, `max-width: calc(100% − 32px)`, pill radius, padding `8px 16px 8px 12px`
- Breakpoints: **768px** (mobile nav), **968px** (sidebar hidden, padding 16px), **1100px** (sidebar auto-collapse)
- z-index ladder: content 2 → nav 100 → detail overlays 200 → toasts/modals 300 → command palette 400
- Grid templates: `repeat(auto-fill, minmax(160–180px, 1fr))` for stat cards; `minmax(280px, 1fr)` for content cards

### Global texture
- Full-screen fixed **noise overlay** at opacity 0.025 (fractal-noise SVG tile, 256px, pointer-events none, above background / below UI). Recipe in `tokens/tokens.css`. On non-web stacks: a subtle static grain texture at ~2.5% opacity.
- Scrollbars: 4px wide, transparent track, `rgba(255,255,255,0.08)` thumb, full-round; 0.15 on hover.

---

## 5. Motion

One easing rules everything: **`cubic-bezier(0.32, 0.72, 0, 1)`** (fast start, long soft landing).

| Motion | Spec |
|---|---|
| Page/section entrance (`fade-up`) | opacity 0→1, translateY 16px→0, **700ms**, house easing |
| Stagger | Siblings enter in DOM order at **+50ms** increments (delay 0.05s…0.35s) |
| Modal/toast entrance (`slide-up`) | opacity 0→1, translateY 20px→0 + scale 0.98→1, **400ms** |
| Overlay scrim fade | 200ms |
| Card hover | background+border transition **400ms** |
| Button/link hover | **300ms** |
| Input focus border | **200ms** |
| Meter/progress fill | width 500ms |
| Status pulse | 2s ease-in-out infinite (glow 8px↔16px) |
| Offline pulse | opacity 1↔0.45, 1.5s infinite |
| Spinner | 14px ring, 2px border `rgba(255,255,255,0.06)`, top border accent, spin 0.6–0.8s linear |

**Always honor `prefers-reduced-motion: reduce`**: kill animations, show final state.

---

## 6. Component recipes

Each recipe is exact. Reproduce structure and values; adapt syntax to the stack.

### Card (base unit of the whole UI)
- Fill `surface`, 1px border `border`, radius 20px
- Hover: fill `surface-hover`, border `border-hover`, 400ms transition
- No drop shadow

### Stat card
- Card + 16px padding
- Row 1 (flex, space-between, margin-bottom 6px): eyebrow-ish label 12px medium `text-tertiary`; optional trend pill 11px semibold, `px 8 / py 2`, radius 8px, success or danger at 10% fill + full-color text
- Row 2: value 28px semibold, −0.03em, tight line-height, `text-primary`
- Row 3 (optional): sub 12px medium `text-muted`

### Feature/agent card
- Card + 18px padding, cursor pointer, `position: relative; overflow: hidden`
- Avatar: 36px circle, 13px bold initial, tinted fill by status (accent at 15% for idle, amber 15% busy, lime-bright 15% running, red 15% error); status dot 10px pinned bottom-right with 2px void-colored ring
- Title 14px semibold + subtitle 11px `text-tertiary`
- Stats row separated by hairline top border (white 4%), padding-top 10px: 3 columns of eyebrow label (10px uppercase 0.06em muted) over value
- Activity sparkline: 28px-tall row of flex bars (div-based), fill accent, per-bar opacity `0.12 + value × 0.55`, top corners 2px
- Tag pills: 10px text, `px 6 / py 1`, radius 8px, white 4% fill
- Live-status glows (the only card shadows): busy → border `rgba(157,213,34,0.35)` + shadow `0 0 0 1px rgba(157,213,34,0.12), 0 0 24px rgba(157,213,34,0.12)`; error → same shape in red (`0.4 / 0.15 / 0.12`); on status change, flash `0 0 32px accent-glow` decaying to none over 2.5s

### Page header
- Flex space-between, wrap, gap 16px, margin-bottom 24px
- Title: Display 26px / 600 / −0.03em; subtitle 13px at white 30%
- Right slot for actions, 8px gap
- Enters with fade-up at stagger step 2

### Section bar
- Flex space-between, margin-bottom 14px
- Title: Display 15px / 600 / −0.01em, primary at 85%; right slot for filters

### Buttons
- **Primary**: accent fill, void text, radius 12px, 12.5px / 500, padding `10px 20px`, shadow `0 2px 12px accent-glow`; hover → `accent-hover`; disabled → 50% opacity
- **Secondary**: white 4% fill, `text-secondary`, 1px border white 15%, same geometry; hover → white 8% fill + `text-primary`
- **Ghost**: transparent, `text-tertiary`; hover → white 5% fill, text at 50%
- All transitions 300ms

### Input
- Transparent fill + 4px backdrop blur, 1px border `border-strong`, radius 12px, padding `10px 12px`, `text-primary`, placeholder `text-muted`
- Hover border white 25%; **focus border = accent** (no glow ring); 200ms

### Floating nav island (signature element)
- Sticky pill centered at top 12px, z 100
- Fill `rgba(10,10,10,0.88)` + `backdrop-blur(32px) saturate(1.4)`
- Shadow: `0 0 0 1px rgba(233,236,224,0.03), 0 8px 32px rgba(0,0,0,0.6)`; hover deepens to `0 12px 48px rgba(0,0,0,0.7)`
- Links: 12.5px / 500 / +0.01em, padding `6px 12px`, radius 8px, `text-tertiary`; **active: `text-primary` on `accent-muted`**
- 1×20px dividers at white 6%; count badges 10px / 700, `px 8 / py 2`, full-round

### Sidebar (alternative nav)
- 220px / collapsed 60px, right padding 20px
- Items 13px / 500 at bone-white 45%, padding `7px 10px`, radius 10px; active same lime wash as nav
- Section labels: 10px / 600 uppercase 0.12em
- Count badges: white 6% fill, `1px 7px`, full-round, 10px / 600

### Status indicator
- Dot 6 / 8 / 12px (sm/md/lg), full-round, glow `0 0 6px currentColor`
- Colors per status table (§2); busy pulses 2s
- Optional label 11px beside

### Runtime/type badge
- Inline-flex with glyph, 4px gap; sm: 10px text `px 6 / py 2` radius 6px; md: 12px `px 8 / py 4` radius 8px
- Formula: brand color at 15% fill + brand-color text (lime + `π`, blue `#60A5FA` + `✦`, etc.)

### Toast
- Fixed bottom-right 24px, z 300; enters slide-up, auto-dismiss 4s
- `px 16 / py 10`, radius 12px, 12px medium, 8px backdrop blur, 1px border
- error: danger 10% fill / 20% border; success: success 10% / 20%; info: white 5% / 8%

### Modal
- Scrim: black 70% + blur(8px), fade 200ms, z 300
- Panel: 520px (standard) wide, max-height 85vh, fill `panel #0C0C10`, radius 24px, shadow `0 24px 80px rgba(0,0,0,0.8)`, slide-up 300ms
- Header `18px 24px` / body `20px 24px` / footer `14px 24px`, hairline dividers
- Selectable chips inside: selected = accent border 50% + accent 10% fill + accent text

### Command palette
- Scrim: black 55% + blur(8px), top padding `min(20vh, 120px)`, z 400; opens on Cmd/Ctrl-K
- Panel: `min(560px, 100vw − 32px)`, max-height `min(70vh, 480px)`, fill `panel`, radius 16px, shadow `0 24px 80px rgba(0,0,0,0.75)`
- Rows 13px / 500; active row = lime wash + `text-primary`; group labels 10px / 600 uppercase 0.1em; shortcut hints 11px mono; ⌘K chip = accent 10% fill

### Capacity meter
- Track 6px tall, white 6%, full-round; fill transitions width 500ms
- Threshold colors: ≥80% danger, ≥50% warning, else success
- Labels 11px, percent 10px

### Sparkline (SVG)
- `viewBox 0 0 100 100`, `preserveAspectRatio: none`, stroke accent, width 2, round caps, height ~24px, opacity 0.6, no fill

### Activity feed / lists
- Card 18px padding; rows flex gap 12px, `py 10px`, hairline bottom border white 3% (none on last)
- Event dot 8px colored by event type (accent = created, success = session, warning = timeout, danger = error)
- **No `<table>` elements** — lists are stacked card rows: card + 16px padding, flex, 16px gap, avatar 36px, status pill, mono metrics, quiet text action links

### Empty / loading states
- **No skeletons.** Loading = ring spinner (§5) or quiet "Loading…" text
- Empty state: centered column, 32–48px padding, icon/emoji 32px at 50% opacity, title at white 25–30%, hint 11px at white 20%
- Empty-CTA variant: card with **1px dashed accent border at 25% alpha** inviting the first action

### Icons
- No icon library. Inline SVG: `fill none, stroke currentColor, stroke-width 2` (1.5 for fine marks), round caps/joins, 24 viewBox, rendered 10–16px
- Emoji are legitimate icons in this system (🎞 🎤 🧠 💾 📂), plus text glyphs (◈ ⊞ ⚙ ● π ✦)

---

## 7. Composition playbook (how pages go together)

1. Void background + noise overlay + floating nav island (or sidebar for dense tooling apps).
2. Content column, max 1440px, page padding per §4.
3. Page header → stat-card row (`auto-fill minmax(160px)`, 12px gap) → section bar + content card grid (`minmax(280px)`, 12px gap) → secondary panels. 24px between sections.
4. Everything enters fade-up, staggered +50ms in DOM order.
5. One primary (lime) action visible per view, at most. Everything else secondary/ghost.
6. Live/running things glow lime; broken things glow red; nothing else glows.

---

## 8. Do / Don't

**Do**
- Keep lime rare — its power is scarcity
- Use the exact lime wash `rgba(157,213,34,0.12)` for every active/selected state
- Use opacity steps of one ink for all text hierarchy
- Keep borders at 1px hairline alphas; raise alpha on hover
- Stagger entrances; honor reduced motion
- Use mono for anything numeric-technical (counts, IDs, shortcuts)

**Don't**
- No pure `#000` or `#FFF`
- No colored headings, no lime body text, no large lime fills
- No drop shadows on in-page cards (glass shadows are for floating chrome only)
- No skeleton loaders
- No new easing curves, no bounces
- No solid-fill status badges
- No icon fonts / heavy icon sets; keep strokes at 2

---

## 9. Implementation notes per stack

- **Tailwind:** use `tokens/tailwind.config.js`; add `.card`, buttons, inputs, and noise overlay from `tokens/tokens.css` as component layer.
- **Plain CSS / any web framework:** link `tokens/tokens.css`, reference `--vg-*` vars.
- **Style Dictionary pipelines:** feed `tokens/tokens.json` to emit platform tokens (Android XML, iOS Swift, Compose, etc.).
- **Flutter:** map tokens to `ThemeData` (dark), `ColorScheme.surface = 0xFF0A0A0A`, card fill = white-ish `E9ECE0` at 3% via `Color.fromRGBO(233,236,224,0.03)`; use `Curves` custom cubic `(0.32, 0.72, 0, 1)`.
- **SwiftUI:** `Color(red:)` from token values; `.background(.ultraThinMaterial)` approximates glass but tint it toward `rgba(10,10,10,0.88)`; custom `Animation.timingCurve(0.32, 0.72, 0, 1, duration:)`.
- **Desktop (Electron/Tauri):** identical to web; noise overlay and 4px scrollbars translate directly.

The test of a correct implementation: screenshot it next to the Slice of Pi dashboard — same void, same hairlines, same single lime signal, same cascade on load.
