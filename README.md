# Ascent 180: Preetam × Rahitya

A 3D-styled gamified 6-month (180-day) mountain summit workout tracker for **Preetam** (left) and **Rahitya** (right), built with Next.js, Tailwind CSS, Supabase, and automated evening accountability reminders.

## Features

- **3D Alpine Mountain Ascent (`0.0 → 180.0`)**: Preetam and Rahitya climb separate illuminated mountain ridges from Base Camp (Day 1) to the Summit (Day 180). Every workout checked off moves your character up `+1.0` step.
- **Goal-Tailored Daily Enemy Encounters & Summon Challenge**:
  - Automatically spawns **1 Daily Ambush** per person each day (*Stone Golem*, *Frost Stalker*, *Storm Goliath*, etc.) with a side quest tailored to that character's fitness goal.
  - **Defeat Enemy**: Holds your position (`+0` bonus steps). **Fail**: Knocks your climber back `-0.5` step.
  - **Summon**: Trigger optional bonus self-build challenges anytime (`+0` summit steps).
- **Separate Goal-Aware Personal Trainer Coaches**: Built-in **Coach** drawer for Preetam and Rahitya independently, analyzing their logged exercises, sets, reps, weights, notes, and personal goals (uses `GEMINI_API_KEY` or `OPENAI_API_KEY` when set, or the built-in Smart Workout Analyzer offline).
- **Expedition Trail Calendar & Parchment Daily Logs**: Switchable **Trail Strip** and **Month Grid** calendar views (with enemy ambush markers), plus side-by-side Daily Logs for exercises, sets, reps, **weight (kg)**, Rest Days, and workout notes.
- **Fast Logging**: Push / Pull / Legs / Upper / Full Body / Cardio quick-add templates, **Copy last workout**, exercise-name autocomplete from your history, and draft autosave so a refresh never loses typing. Saves made offline are queued and replayed when connectivity returns.
- **Milestone Camps**: Base Camp → Camp I Pine Ridge → Camp II Glacier Gate → Camp III Halfway Col → Camp IV Storm Wall → Camp V Death Zone → Summit, one every 30 steps, with next-camp countdowns in the HUD.
- **Expedition Stats**: Head-to-head altitude race bar, per-person totals (workouts, consistency, total volume, reps, biggest day), GitHub-style **180-day consistency heatmaps**, weekly lifting-volume chart, and a **personal records board** (heaviest lift per exercise, estimated 1RM, NEW PR badges). CSV export of all logs included.
- **Weekly Duel & Achievements**: Most workouts wins the week (volume breaks ties) with a running series record, plus 22 unlockable achievements per person — streaks, camps, volume tonnes, PRs, enemy slayer, perfect week, comeback, duel champion.
- **Weekly Split Planner**: Assign Push/Pull/Legs/Rest to each weekday per person; the app always answers "what am I training today?".
- **Share Cards**: Story-sized 1080×1350 progress image per person at `/api/share-card?person=preetam` (or `rahitya`), rendered from live data.
- **Installable PWA**: Add to home screen for one-tap check-ins; service worker keeps repeat opens instant and the shell alive offline.
- **2D Fallback**: If WebGL is unavailable, a 2D mountain with twin trails and climber markers replaces the 3D scene — the app never crashes.
- **Evening Reminders (Email + Telegram / Discord)**: Alerts anyone who hasn't marked Done or Rest Day by their cutoff time (default `18:30` `Asia/Kolkata`).

---

## 1. Local Preview

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

---

## 2. Supabase Setup

1. Create a project at [supabase.com](https://supabase.com).
2. Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) to `.env.local` or Vercel Environment Variables.

---

## 3. Deploy to Vercel

See [`.env.example`](./.env.example) for all environment variables:
- **Required**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`), `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`
- **Email Alerts**: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (or `RESEND_API_KEY`, `RESEND_FROM_EMAIL`)
- **Telegram Alerts (Optional)**: `TELEGRAM_BOT_TOKEN`
- **Live LLM Personal Trainer (Optional)**: `GEMINI_API_KEY` or `OPENAI_API_KEY`
