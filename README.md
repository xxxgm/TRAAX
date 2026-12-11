# TRAAX · Workout, Cardio and Sports Tracker

Responsive web app with a desktop sidebar layout and a mobile floating glass pill nav, built from the TRAAX design boards and master prompt. Accounts, training data and the social layer live in a Postgres database behind a Netlify Function.

## How it works

- Frontend, Next.js 15 static export in `out/`
- Backend, one Netlify Function at `netlify/functions/api.mts` that serves every `/api/*` route from `server/routes.ts`
- Database, Netlify Database (Postgres). The schema lives in `netlify/database/migrations` and is applied automatically on every deploy
- Auth, email and password only. Passwords are hashed with bcrypt, sessions use an httpOnly cookie and only a SHA-256 hash of the token is stored. Logins are rate limited per email
- New accounts start completely empty, no demo workouts, friends, posts or polls

## Run it locally

Requires Node.js 20 or 22 and a local Postgres.

```bash
npm install
createdb traax
psql traax -f netlify/database/migrations/20261211120000_init_traax.sql
npm run build
NETLIFY_DB_URL=postgres://user:pass@localhost:5432/traax PORT=8899 npx tsx server/local-dev.ts
```

Then open http://localhost:8899. With the Netlify CLI linked to the project you can also run `netlify dev`.

Quality checks

```bash
npm run typecheck
npm run lint
```

## Modules

| Route | What is inside |
|---|---|
| `/` Today | KPI cards, routines with starter templates, repeat a workout, 3 month heatmap, Smart Routine Builder, hydration, online mutuals, next event |
| `/workout` | Gym, cardio and sports in one session, sets table, supersets, plate calculator, RPE, GPS tracker, padel and golf scoring, rest timer, live Workout Together with a mutual, summary and share |
| `/exercises` | 143 exercises and sports A to Z, filters, anatomy tutorial, guided warm up and stretch, custom exercises |
| `/calendar` | Monthly calendar, day drill down, weekly streak tracker |
| `/analytics` | Recovery map, soreness check in, balance radar, PRs, e1RM, cardio trend, HR zones, VO2 max, training load |
| `/feed` | Posts from mutuals with claps and comments, copy routine, people search, follow and follow back, workout invites, friend profiles |
| `/challenges` | Monthly challenge and XP, leaderboard among mutuals, badges, recap, clubs, events, squad chat |
| `/eats` | 30 Bali spots, menus with macros, meal roulette, squad food poll with real votes |
| `/profile` | Body progress, photos, nutrition, gear, settings, edit profile, change password, sign out, delete account |

Macro values on Bali Eats menus are estimates per standard portion. Device integrations and GPS remain previews.

## Deployment

This repository is linked to the Netlify project `traax-fit`. Every push to `main` builds with `npm run build`, publishes `out/`, deploys the function and applies pending database migrations.
