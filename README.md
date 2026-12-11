# TRAAX · Workout, Cardio & Sports Tracker

Responsive web app (Desktop sidebar layout + Mobile iOS-style floating glass pill nav) built from the TRAAX design boards and master prompt.

## Run it

Requires **Node.js 18.18+** (Node 20 or 22 recommended).

```bash
npm install
npm run dev        # open http://localhost:3000
```

Production build (static export, ready for Netlify / Vercel / any static host):

```bash
npm run build      # outputs the static site into ./out
npm start          # serves ./out on http://localhost:3000
```

To deploy on Netlify without Git: run `npm run build`, then drag the `out` folder into https://app.netlify.com/drop.

Quality checks:

```bash
npm run typecheck  # tsc --noEmit (strict)
npm run lint       # ESLint, zero warnings allowed
```

## Stack
- Next.js 15 (App Router, static export) + TypeScript `strict: true` + Tailwind CSS 3
- `lucide-react` icons, all charts / anatomy / maps / food art are hand-built SVG (no external images)
- State persisted in `localStorage` under `traax_app_state_v1`, seeded with 3 months of demo data
- Rest-timer alerts synthesised with the Web Audio API (3× beep / chime / whistle)

## Modules
| Route | What's inside |
|---|---|
| `/` Today | Start Workout ↗, KPI cards, routines + Create Routine, Repeat a Workout, 3-month heatmap, Smart Routine Builder + Deload planner, hydration, online mutuals, next event |
| `/workout` | Multi-category session (gym + cardio + sports), stopwatch, sets table, W/D/F tags, superset A1/A2, previous-set overlay, plate calculator, RPE 6–10, exercise swap, GPS run/ride tracker, padel score + court heatmap, golf 18-hole scorecard, basketball/futsal stats, circular rest timer, Workout Together mode, summary + share |
| `/exercises` | 143 exercises & sports A–Z, sticky letters, quick-jump bar, category + muscle filters, muscle selector, anatomy tutorial modal (Animated / Start / Peak), warm-up & stretch guided timers, custom exercise builder |
| `/calendar` | Monthly calendar with gym / cardio / both markers, day drill-down + Repeat This Workout, weekly streak tracker |
| `/analytics` | 7D/1M/3M/1Y, KPIs, live muscle recovery map + countdown, soreness check-in, radar balance, push/pull, PRs, e1RM chart, cardio trend, HR zones, VO₂ max, training load / ACWR alert, deload planner |
| `/feed` | Social feed (claps, comments, copy routine), post detail, mutuals / following / followers / partners, invite workout, friend profile with heatmap comparison |
| `/challenges` | Monthly challenge + XP, leaderboard podium, badges, monthly recap, clubs, events (register), squad chat |
| `/eats` | 30 real Bali spots across 5 areas, verified menus, Log to Macros, "Bingung Makan Apa?" roulette, squad food poll |
| `/profile` | Body progress + measurements + before/after photos, nutrition rings + food log + hydration, gear tracker, integrations, smartwatch & live-activity previews, settings (rest timer, sounds, reset demo data) |

Notes: macro values on Bali Eats menus are estimates per standard portion; partner sync, integrations and GPS are simulated for the demo since there is no backend.

## Deployment
This repository is linked to the Netlify project `traax-fit`. Every push to `main` builds with `npm run build` and publishes `out/` (see `netlify.toml`).
