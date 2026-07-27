# Voltage Garden — portable design system

Extracted from the Slice of Pi dashboard (`/Users/kc/slice-of-pi/dashboard`). Works in any language or framework.

## How to use with a coding agent

Drop one line into any project prompt:

> Build the frontend following the design system at `~/Documents/voltage-garden/DESIGN_SYSTEM.md`. Follow it exactly.

Or copy the whole folder into the new project (e.g. `design-system/`) and say:

> Follow `design-system/DESIGN_SYSTEM.md` for all UI work.

`DESIGN_SYSTEM.md` is fully self-contained — an agent needs nothing else to reproduce the look. The `tokens/` files are optional accelerators for specific stacks.

## Contents

| File | What it is |
|---|---|
| `DESIGN_SYSTEM.md` | The master spec. Identity, exact tokens, typography, spacing, motion, 20+ component recipes, composition rules, do/don'ts, per-stack notes. **This is the file you pass.** |
| `tokens/tokens.json` | W3C Design Tokens format — feed to Style Dictionary to generate platform tokens (iOS, Android, Compose, CSS, etc.) |
| `tokens/tokens.css` | Plain CSS custom properties (`--vg-*`) + base styles, noise overlay, entrance animations. Drop into any web project. |
| `tokens/tailwind.config.js` | Tailwind v3+ theme drop-in, identical to the source project. |

## The system in 10 seconds

Void black `#0A0A0A` · bone-white ink `#E9ECE0` at 100/65/35/20% opacity · one acid-lime accent `#9DD522` used only for active/primary/alive · hairline alpha borders instead of shadows · 20px cards, 12px buttons · Clash Display + Satoshi + JetBrains Mono · one easing `cubic-bezier(0.32,0.72,0,1)` · staggered fade-up entrances · glass blur only on floating chrome · film-grain overlay at 2.5%.
