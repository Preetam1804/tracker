"use client";

import { useMemo, useState } from "react";
import {
  Award,
  CalendarCheck,
  Crown,
  Dumbbell,
  Flag,
  Flame,
  Footprints,
  Medal,
  Moon,
  Mountain,
  Shield,
  Swords,
  Target,
  Tent,
  TrendingUp,
  Trophy,
  Weight,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  badgesFor,
  duelWeeks,
  duelWins,
  type Badge,
} from "@/lib/achievements";
import { formatVolume } from "@/lib/stats";
import type { EnemyEncounter, Person, PersonStats, WorkoutLog } from "@/lib/types";

interface AchievementsSectionProps {
  logs: WorkoutLog[];
  stats: Record<Person, PersonStats>;
  encounters: EnemyEncounter[];
  startDate: string;
  today: string;
}

const ICONS: Record<string, LucideIcon> = {
  footprints: Footprints,
  flame: Flame,
  swords: Swords,
  mountain: Mountain,
  shield: Shield,
  tent: Tent,
  flag: Flag,
  crown: Crown,
  dumbbell: Dumbbell,
  medal: Medal,
  weight: Weight,
  target: Target,
  zap: Zap,
  "calendar-check": CalendarCheck,
  "trending-up": TrendingUp,
  moon: Moon,
  trophy: Trophy,
};

function BadgeCard({ badge, person }: { badge: Badge; person: Person }) {
  const Icon = ICONS[badge.icon] ?? Award;
  const pct = Math.min(100, (badge.current / badge.target) * 100);
  const format = badge.format ?? ((v: number) => `${Math.floor(v)}`);
  const isPreetam = person === "preetam";

  return (
    <div
      className={`rounded-xl border p-3 transition-all ${
        badge.unlocked
          ? isPreetam
            ? "border-amber-400/50 bg-amber-500/10"
            : "border-sky-400/50 bg-sky-500/10"
          : "border-[#2a4338] bg-[#0d1915]/60 opacity-75"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            badge.unlocked
              ? isPreetam
                ? "bg-amber-400 text-slate-950"
                : "bg-sky-400 text-slate-950"
              : "bg-[#1a2c24] text-emerald-100/40"
          }`}
        >
          <Icon className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`truncate text-xs font-bold ${
                badge.unlocked ? "text-white" : "text-emerald-100/70"
              }`}
            >
              {badge.name}
            </span>
            {badge.unlocked && (
              <span className="shrink-0 rounded bg-emerald-500/25 px-1.5 py-px text-[9px] font-extrabold uppercase tracking-wide text-emerald-200">
                Unlocked
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-emerald-100/60">
            {badge.description}
          </p>
          {!badge.unlocked && (
            <div className="mt-2">
              <div className="h-1.5 overflow-hidden rounded-full bg-[#1a2c24]">
                <div
                  className={`h-full rounded-full ${isPreetam ? "bg-amber-400/80" : "bg-sky-400/80"}`}
                  style={{ width: `${Math.max(pct, 2)}%` }}
                />
              </div>
              <div className="mt-1 font-mono text-[10px] text-emerald-100/55">
                {format(Math.min(badge.current, badge.target))} /{" "}
                {format(badge.target)}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AchievementsSection({
  logs,
  stats,
  encounters,
  startDate,
  today,
}: AchievementsSectionProps) {
  const [person, setPerson] = useState<Person>("preetam");

  const weeks = useMemo(
    () => duelWeeks(logs, startDate, today),
    [logs, startDate, today],
  );
  const currentWeek = weeks[weeks.length - 1];
  const pastWeeks = weeks.slice(0, -1).slice(-6).reverse();

  const badges = useMemo(
    () => badgesFor(person, logs, stats[person], encounters, startDate, today, weeks),
    [person, logs, stats, encounters, startDate, today, weeks],
  );
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  const leading =
    currentWeek.preetamWorkouts === currentWeek.rahityaWorkouts
      ? currentWeek.preetamVolumeKg === currentWeek.rahityaVolumeKg
        ? null
        : currentWeek.preetamVolumeKg > currentWeek.rahityaVolumeKg
          ? "Preetam"
          : "Rahitya"
      : currentWeek.preetamWorkouts > currentWeek.rahityaWorkouts
        ? "Preetam"
        : "Rahitya";

  return (
    <section
      id="achievements"
      aria-label="Weekly duel and achievements"
      className="rounded-2xl border border-[#345143]/75 bg-[#0f1d18]/80 p-4 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-md"
    >
      {/* Weekly duel */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#274035] pb-3">
        <div className="flex items-center gap-2">
          <Swords className="h-4 w-4 text-rose-300" />
          <h3
            className="text-sm font-bold tracking-wide text-white"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Weekly Duel
          </h3>
          <span className="text-[11px] text-emerald-100/55">
            week of {currentWeek.label} · most workouts wins, volume breaks ties
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#345143] bg-[#0d1915]/80 px-2.5 py-1 text-[11px] font-bold text-emerald-100">
          <Trophy className="h-3.5 w-3.5 text-amber-300" />
          Series: Preetam {duelWins(weeks, "preetam")} — {duelWins(weeks, "rahitya")}{" "}
          Rahitya
        </span>
      </div>

      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-center">
          <div className="text-xs font-bold text-amber-200">Preetam</div>
          <div className="font-mono text-3xl font-extrabold text-white">
            {currentWeek.preetamWorkouts}
          </div>
          <div className="text-[11px] text-emerald-100/60">
            workouts · {formatVolume(currentWeek.preetamVolumeKg)}
          </div>
        </div>
        <div className="text-center">
          <div className="font-mono text-xs font-bold text-emerald-100/50">VS</div>
          <div className="mt-1 max-w-[110px] text-[11px] font-semibold leading-snug text-emerald-100/75">
            {leading ? `${leading} is winning this week` : "Dead even this week"}
          </div>
        </div>
        <div className="rounded-xl border border-sky-400/40 bg-sky-500/10 p-3 text-center">
          <div className="text-xs font-bold text-sky-200">Rahitya</div>
          <div className="font-mono text-3xl font-extrabold text-white">
            {currentWeek.rahityaWorkouts}
          </div>
          <div className="text-[11px] text-emerald-100/60">
            workouts · {formatVolume(currentWeek.rahityaVolumeKg)}
          </div>
        </div>
      </div>

      {pastWeeks.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-semibold text-emerald-100/55">Past weeks:</span>
          {pastWeeks.map((week) => (
            <span
              key={week.weekStart}
              title={`Week of ${week.label}: Preetam ${week.preetamWorkouts} — ${week.rahityaWorkouts} Rahitya`}
              className={`rounded-md border px-2 py-0.5 font-semibold ${
                week.winner === "preetam"
                  ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                  : week.winner === "rahitya"
                    ? "border-sky-400/50 bg-sky-500/15 text-sky-200"
                    : "border-[#345143] bg-[#0d1915] text-emerald-100/60"
              }`}
            >
              {week.label}:{" "}
              {week.winner === "draw"
                ? "Draw"
                : week.winner === "preetam"
                  ? "Preetam"
                  : "Rahitya"}{" "}
              {week.preetamWorkouts}–{week.rahityaWorkouts}
            </span>
          ))}
        </div>
      )}

      {/* Achievements */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#274035] pt-4">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-amber-300" />
          <h3
            className="text-sm font-bold tracking-wide text-white"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Achievements
          </h3>
          <span className="rounded-lg border border-[#345143] bg-[#0d1915]/80 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-100">
            {unlockedCount} / {badges.length}
          </span>
        </div>
        <div className="inline-flex rounded-xl border border-[#2c463a] bg-[#0a1410]/85 p-0.5 text-xs">
          {(["preetam", "rahitya"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPerson(p)}
              className={`rounded-lg px-3 py-1 font-bold capitalize cursor-pointer ${
                person === p
                  ? p === "preetam"
                    ? "bg-amber-400 text-slate-950"
                    : "bg-sky-400 text-slate-950"
                  : "text-emerald-100/70 hover:text-white"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {badges.map((badge) => (
          <BadgeCard key={badge.id} badge={badge} person={person} />
        ))}
      </div>
    </section>
  );
}
