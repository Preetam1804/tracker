-- Shared Workout Tracker Schema for Preetam & Rahitya (Ascent 180)
-- Run this in your Supabase SQL Editor

create extension if not exists pgcrypto;

create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  person text not null check (person in ('preetam', 'rahitya')),
  log_date date not null,
  status text not null default 'pending' check (status in ('pending', 'done', 'rest')),
  exercises jsonb not null default '[]'::jsonb,
  notes text not null default '',
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (person, log_date)
);

create index if not exists idx_workout_logs_date
  on public.workout_logs (log_date desc);

create table if not exists public.tracker_settings (
  id text primary key default 'default',
  start_date date not null default '2026-12-15',
  timezone text not null default 'Asia/Kolkata',
  reminder_time text not null default '18:30',
  preetam_email text not null default '',
  rahitya_email text not null default '',
  preetam_telegram_chat_id text not null default '',
  rahitya_telegram_chat_id text not null default '',
  discord_webhook_url text not null default '',
  email_enabled boolean not null default true,
  telegram_enabled boolean not null default false,
  discord_enabled boolean not null default false,
  preetam_goal text not null default 'Athletic strength, explosiveness & overall body fitness',
  rahitya_goal text not null default 'Strength, conditioning & overall fitness',
  updated_at timestamptz not null default now()
);

insert into public.tracker_settings (id, start_date, timezone, reminder_time)
values ('default', '2026-12-15', 'Asia/Kolkata', '18:30')
on conflict (id) do nothing;

create table if not exists public.enemy_encounters (
  id uuid primary key default gen_random_uuid(),
  person text not null check (person in ('preetam', 'rahitya')),
  encounter_date date not null,
  encounter_type text not null default 'daily' check (encounter_type in ('daily', 'summoned')),
  enemy_name text not null,
  enemy_title text not null default '',
  quest_title text not null,
  quest_detail text not null default '',
  status text not null default 'active' check (status in ('active', 'defeated', 'failed')),
  step_penalty numeric not null default 0.5,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_enemy_encounters_daily_unique
  on public.enemy_encounters (person, encounter_date)
  where encounter_type = 'daily';

create index if not exists idx_enemy_encounters_person_date
  on public.enemy_encounters (person, encounter_date desc);

create table if not exists public.reminder_logs (
  id uuid primary key default gen_random_uuid(),
  person text not null check (person in ('preetam', 'rahitya')),
  log_date date not null,
  channel text not null check (channel in ('email', 'telegram', 'discord')),
  status text not null check (status in ('sent', 'failed', 'skipped')),
  details text not null default '',
  sent_at timestamptz not null default now()
);

create unique index if not exists idx_reminder_logs_unique_sent
  on public.reminder_logs (person, log_date, channel)
  where status = 'sent';

alter table public.workout_logs enable row level security;
alter table public.tracker_settings enable row level security;
alter table public.enemy_encounters enable row level security;
alter table public.reminder_logs enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update on public.workout_logs to anon, authenticated;
grant select, insert, update on public.tracker_settings to anon, authenticated;
grant select, insert, update on public.enemy_encounters to anon, authenticated;
grant select, insert on public.reminder_logs to anon, authenticated;

create policy "shared_workout_logs_select"
  on public.workout_logs for select
  to anon, authenticated
  using (person in ('preetam', 'rahitya'));

create policy "shared_workout_logs_insert"
  on public.workout_logs for insert
  to anon, authenticated
  with check (person in ('preetam', 'rahitya'));

create policy "shared_workout_logs_update"
  on public.workout_logs for update
  to anon, authenticated
  using (person in ('preetam', 'rahitya'))
  with check (person in ('preetam', 'rahitya'));

create policy "shared_tracker_settings_select"
  on public.tracker_settings for select
  to anon, authenticated
  using (id = 'default');

create policy "shared_tracker_settings_insert"
  on public.tracker_settings for insert
  to anon, authenticated
  with check (id = 'default');

create policy "shared_tracker_settings_update"
  on public.tracker_settings for update
  to anon, authenticated
  using (id = 'default')
  with check (id = 'default');

create policy "shared_enemy_encounters_select"
  on public.enemy_encounters for select
  to anon, authenticated
  using (person in ('preetam', 'rahitya'));

create policy "shared_enemy_encounters_insert"
  on public.enemy_encounters for insert
  to anon, authenticated
  with check (person in ('preetam', 'rahitya'));

create policy "shared_enemy_encounters_update"
  on public.enemy_encounters for update
  to anon, authenticated
  using (person in ('preetam', 'rahitya'))
  with check (person in ('preetam', 'rahitya'));

create policy "shared_reminder_logs_select"
  on public.reminder_logs for select
  to anon, authenticated
  using (person in ('preetam', 'rahitya'));

create policy "shared_reminder_logs_insert"
  on public.reminder_logs for insert
  to anon, authenticated
  with check (person in ('preetam', 'rahitya'));
