# VARAMIHIR SPORTS

A production-ready, multi-sport inter-house college hostel championship **live scoring** and tournament management platform built with **React**, **TypeScript**, **Tailwind CSS**, and **Supabase** (PostgreSQL, Authentication, Realtime, and Storage). Designed purely for real-time score updates, fixtures, standings, and player statistics (no live video telecasting).

## Features

- **Six Sport-Specific Live Scoring Engines**:
  - **Cricket**: Configurable overs/wickets, ball-by-ball scoring, extras (`WD`, `NB`, `B`, `LB`), striker/non-striker rotation, bowler figures, CRR/RRR, target & innings break, full batting/bowling scorecards, and manual score correction.
  - **Basketball**: Quarters + Overtime, game clock & optional 24s/14s shot clock, quick `+1 / +2 / +3` scoring, team fouls with bonus indicators, timeouts, player box scores, and period-by-period breakdown.
  - **Volleyball**: Best-of-3 / Best-of-5 sets, configurable target points & Win-by-2 rules, serving house tracking, automatic set & match clinching, and kill/ace/block player stats.
  - **Tug of War**: Configurable Best-of-3/5/7 rounds, built-in pull stopwatch, round winners, round notes, and knockout bracket progression.
  - **Pickleball (Singles & Doubles)**: Dedicated Singles and Doubles categories, configurable 11/15/21-point games, Win-by-2 rule, side-out (Server 1/Server 2) and rally scoring modes.
  - **Football**: Match clock & stoppage time, `1H / HT / 2H / ET1 / ET2 / PEN / FT`, penalty shootout kick tracker, goal scorers & assists, yellow/red cards (with automatic 2nd-yellow red card), and substitutions.
- **Role-Based Access Control (Enforced via Supabase RLS + Backend RPCs)**:
  - **Public Viewer**: Instant read-only access without creating an account or logging in.
  - **Score Updater**: Authenticated mobile-first scoring console restricted strictly to assigned matches (`match_updaters`), with undo, offline score queue + idempotent sync, and confirmation before finalizing.
  - **Super Admin**: Complete management of houses, logos, players, competitions, fixtures (including auto Round-Robin generator), match updater assignments, user roles, configurable championship points rules, result corrections with mandatory audit reasons, and announcements.
- **Broadcast Extras**: Full-Screen TV / Projector Mode (`/tv`), scannable QR code sharing, global search (`Ctrl+K`), interactive tournament brackets, calendar/list fixture views, CSV exports, and multi-season history.

---

## Quick Start (Local Development)

```bash
npm install
npm run dev
```

> **Note on Demo Sandbox Mode**: If `.env` does not have Supabase credentials yet, the app starts in a clearly labeled **Demo Sandbox Mode** using browser `localStorage` + cross-tab `BroadcastChannel` so you can test every sport engine, admin panel, and TV screen immediately. Backend PostgreSQL persistence, real Supabase Auth, and RLS enforcement activate once you complete the Supabase setup below.

---

## Production Supabase Setup

### 1. Create a Supabase Project
Create a project at [supabase.com](https://supabase.com/dashboard) and copy your **Project URL** and **Anon (public) API key** from **Settings → API**.

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Fill in `.env`:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
VITE_PUBLIC_SITE_URL=https://your-league-domain.com
```

> **Security Warning**: NEVER place `SUPABASE_SERVICE_ROLE_KEY` in `.env` or any frontend code.

### 3. Run Database Migrations (In Exact Order)
Open the **Supabase SQL Editor** and execute the migration scripts in order:

1. [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) — Creates all 17 normalized tables (`profiles`, `houses`, `players`, `sports`, `tournaments`, `competitions`, `teams`, `team_players`, `matches`, `match_updaters`, `match_scores`, `match_events`, `match_results`, `house_points`, `audit_logs`, `announcements`, `player_match_stats`), constraints, duplicate-point unique indexes, auth trigger, and seeds the 6 official sports.
2. [`supabase/migrations/002_rls_policies.sql`](supabase/migrations/002_rls_policies.sql) — Enables Row Level Security on every table and creates strict viewer / score updater / super admin policies.
3. [`supabase/migrations/003_functions_and_rpcs.sql`](supabase/migrations/003_functions_and_rpcs.sql) — Creates server-side validated, transactional PostgreSQL RPCs (`submit_match_score_update`, `undo_last_match_event`, `update_match_status`, `finalize_match_result`, `admin_correct_match_result`, `recalculate_tournament_points`, `award_competition_placement`).
4. [`supabase/migrations/004_realtime_and_storage.sql`](supabase/migrations/004_realtime_and_storage.sql) — Enables Supabase Realtime publications for instant live score broadcasting and creates public-read / admin-write storage buckets (`house-logos`, `player-photos`).
5. *(Optional)* [`supabase/seed_demo.sql`](supabase/seed_demo.sql) — Only run if you want sample houses and an initial tournament seeded into your Supabase database.

### 4. Promote Your First Super Admin
1. Sign up via `/login` (or create a user in **Supabase Auth → Users**).
2. Run this SQL query in Supabase SQL Editor with your email:
```sql
UPDATE public.profiles
SET role = 'super_admin'
WHERE email = 'your-admin@college.edu';
```
3. Sign back in at `/login` to access `/admin`, create houses/players/fixtures, and promote Score Updaters via **Scorers & Roles**.

---

## Testing & Verification

```bash
# Run automated unit tests for all 6 scoring engines & standings calculations
npm test

# Type-check & build production bundle
npm run build
```

---

## Deployment (Vercel / Netlify / Cloudflare Pages)

1. Push the repository to GitHub/GitLab.
2. Set build command to `npm run build` and publish directory to `dist`.
3. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_PUBLIC_SITE_URL` in your hosting provider's Environment Variables.
4. Configure SPA fallback rewrite (`/* -> /index.html`, status `200`) so deep links like `/match/:id` and `/tv` resolve directly.
