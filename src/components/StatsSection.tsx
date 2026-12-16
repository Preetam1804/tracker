"use client";

import { useMemo } from "react";
import { BarChart3, Crown, Download, Flame, Share2, Trophy } from "lucide-react";
import { daysRemaining } from "@/lib/achievements";
import { CAMPS, nextCampLabel } from "@/lib/camps";
import {
  effortRecords,
  formatEffort,
  formatVolume,
  heatmapWeeks,
  personalRecords,
  personTotals,
  weeklyTrend,
  type HeatCellState,
} from "@/lib/stats";
import type { Person, PersonStats, WorkoutLog } from "@/lib/types";

interface StatsSectionProps {
  logs: WorkoutLog[];
  stats: Record<Person, PersonStats>;
  startDate: string;
  today: string;
  onSelectDate: (isoDate: string) => void;
}

const PEOPLE: Array<{ person: Person; label: string }> = [
  { person: "preetam", label: "Preetam" },
  { person: "rahitya", label: "Rahitya" },
];

function accent(person: Person) {
  return person === "preetam"
    ? {
        text: "text-amber-200",
        bar: "bg-amber-400",
        chip: "border-amber-400/40 bg-amber-500/10",
        done: "bg-amber-400",
      }
    : {
        text: "text-sky-200",
        bar: "bg-sky-400",
        chip: "border-sky-400/40 bg-sky-500/10",
        done: "bg-sky-400",
      };
}

function RaceBar({ stats }: { stats: Record<Person, PersonStats> }) {
  return (
    <div className="space-y-2.5">
      {PEOPLE.map(({ person, label }) => {
        const altitude = stats[person].altitude;
        const pct = Math.min(100, (altitude / 180) * 100);
        return (
          <div key={person} className="flex items-center gap-3">
            <span
              className={`w-16 shrink-0 text-xs font-bold ${accent(person).text}`}
            >
              {label}
            </span>
            <div className="relative h-3 flex-1 overflow-visible rounded-full bg-[#16261f]">
              {CAMPS.slice(1, -1).map((camp) => (
                <span
                  key={camp.altitude}
                  title={camp.name}
                  className="absolute top-1/2 h-4 w-px -translate-y-1/2 bg-emerald-100/35"
                  style={{ left: `${(camp.altitude / 180) * 100}%` }}
                />
              ))}
              <div
                className={`h-full rounded-full ${accent(person).bar} transition-all duration-700`}
                style={{ width: `${Math.max(pct, 1.5)}%` }}
              />
            </div>
            <span className="w-24 shrink-0 text-right font-mono text-[11px] text-emerald-100/75">
              {altitude.toFixed(1)} / 180
            </span>
          </div>
        );
      })}
      <div className="flex justify-between pl-[76px] pr-[108px] text-[10px] font-medium text-emerald-100/50">
        <span>Base Camp</span>
        <span className="hidden sm:inline">Camp III · Halfway</span>
        <span>Summit 🏔️</span>
      </div>
    </div>
  );
}

function Heatmap({
  person,
  label,
  logs,
  startDate,
  today,
  onSelectDate,
}: {
  person: Person;
  label: string;
  logs: WorkoutLog[];
  startDate: string;
  today: string;
  onSelectDate: (iso: string) => void;
}) {
  const weeks = useMemo(
    () => heatmapWeeks(logs, person, startDate, today),
    [logs, person, startDate, today],
  );

  const cellClass = (state: HeatCellState) => {
    switch (state) {
      case "done":
        return accent(person).done;
      case "rest":
        return "bg-emerald-500/45";
      case "missed":
        return "bg-rose-500/35";
      case "pending":
        return "bg-amber-200/70 animate-pulse";
      default:
        return "bg-[#1d2f27]";
    }
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className={`text-xs font-bold ${accent(person).text}`}>{label}</span>
        <span className="text-[10px] text-emerald-100/55">
          180 days · tap a day to open it
        </span>
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="flex gap-[3px]">
          {weeks.map((column, wi) => (
            <div key={wi} className="flex flex-col gap-[3px]">
              {column.map((cell, di) =>
                cell ? (
                  <button
                    key={cell.iso}
                    type="button"
                    title={`Day ${cell.dayNumber} · ${cell.iso} · ${cell.state}`}
                    aria-label={`Day ${cell.dayNumber}, ${cell.state}`}
                    onClick={() => onSelectDate(cell.iso)}
                    className={`h-3 w-3 shrink-0 rounded-[3px] transition-transform hover:scale-125 cursor-pointer ${cellClass(cell.state)} ${
                      cell.iso === today ? "ring-1 ring-white/80" : ""
                    }`}
                  />
                ) : (
                  <span key={`empty-${wi}-${di}`} className="h-3 w-3 shrink-0" />
                ),
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function WeeklyChart({ logs, today }: { logs: WorkoutLog[]; today: string }) {
  const weeks = useMemo(() => weeklyTrend(logs, today, 8), [logs, today]);
  // Bodyweight training has no kg volume — chart total reps instead so the
  // section is alive from day one, and switch to kg if weights get logged.
  const useVolume = weeks.some(
    (w) => w.preetamVolumeKg > 0 || w.rahityaVolumeKg > 0,
  );
  const value = (week: (typeof weeks)[number], person: Person) =>
    useVolume
      ? person === "preetam"
        ? week.preetamVolumeKg
        : week.rahityaVolumeKg
      : person === "preetam"
        ? week.preetamReps
        : week.rahityaReps;
  const format = (v: number) =>
    useVolume ? formatVolume(v) : `${Math.round(v)} reps`;
  const max = Math.max(
    1,
    ...weeks.flatMap((w) => [value(w, "preetam"), value(w, "rahitya")]),
  );
  const hasData = weeks.some(
    (w) => value(w, "preetam") > 0 || value(w, "rahitya") > 0,
  );

  if (!hasData) {
    return (
      <p className="text-xs text-emerald-100/60">
        Log sets and reps — bodyweight counts too — and your weekly training
        chart will appear here.
      </p>
    );
  }

  return (
    <div>
      <div className="flex h-32 items-end gap-2 sm:gap-3">
        {weeks.map((week) => (
          <div
            key={week.weekStart}
            className="flex flex-1 flex-col items-center gap-1.5"
          >
            <div className="flex h-24 w-full items-end justify-center gap-1">
              <div
                title={`Preetam · week of ${week.label} · ${format(value(week, "preetam"))} · ${week.preetamWorkouts} workouts`}
                className="w-3 rounded-t bg-amber-400/90 transition-all duration-500 sm:w-4"
                style={{
                  height: `${Math.max(2, (value(week, "preetam") / max) * 100)}%`,
                }}
              />
              <div
                title={`Rahitya · week of ${week.label} · ${format(value(week, "rahitya"))} · ${week.rahityaWorkouts} workouts`}
                className="w-3 rounded-t bg-sky-400/90 transition-all duration-500 sm:w-4"
                style={{
                  height: `${Math.max(2, (value(week, "rahitya") / max) * 100)}%`,
                }}
              />
            </div>
            <span className="whitespace-nowrap text-[10px] font-medium text-emerald-100/55">
              {week.label}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-4 text-[11px] text-emerald-100/70">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Preetam
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" /> Rahitya
        </span>
        <span className="text-emerald-100/50">
          {useVolume
            ? "weekly volume (sets × reps × kg)"
            : "weekly total reps (sets × reps, bodyweight counts)"}
        </span>
      </div>
    </div>
  );
}

function PrBoard({
  person,
  label,
  logs,
  today,
}: {
  person: Person;
  label: string;
  logs: WorkoutLog[];
  today: string;
}) {
  const records = useMemo(
    () => personalRecords(logs, person, today),
    [logs, person, today],
  );
  const efforts = useMemo(
    () => effortRecords(logs, person, today),
    [logs, person, today],
  );

  return (
    <div
      className={`rounded-xl border bg-[#0d1915]/70 p-3.5 ${accent(person).chip}`}
    >
      <div className="mb-2.5 flex items-center gap-2">
        <Trophy className={`h-4 w-4 ${accent(person).text}`} />
        <span className={`text-sm font-bold ${accent(person).text}`}>
          {label}&apos;s PRs
        </span>
      </div>
      {records.length === 0 && efforts.length === 0 ? (
        <p className="text-xs leading-relaxed text-emerald-100/60">
          No records yet. Log sets and reps — push ups, holds, runs, or kg
          lifts — and your best set per exercise shows up here automatically.
        </p>
      ) : (
        <ul className="divide-y divide-[#22392f]">
          {efforts.slice(0, 8).map((pr) => (
            <li
              key={`${pr.exercise}-${pr.kind}`}
              className="flex items-center justify-between gap-2 py-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-semibold text-white">
                    {pr.exercise}
                  </span>
                  {pr.isNew && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-rose-500 px-1.5 py-px text-[9px] font-extrabold uppercase tracking-wide text-white">
                      <Flame className="h-2.5 w-2.5" /> New PR
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-emerald-100/55">
                  best set · {pr.sets}×{pr.reps} · {pr.date}
                </div>
              </div>
              <span className="shrink-0 font-mono text-sm font-bold text-white">
                {formatEffort(pr.kind, pr.value)}
              </span>
            </li>
          ))}
          {records.slice(0, 8).map((pr) => (
            <li
              key={pr.exercise}
              className="flex items-center justify-between gap-2 py-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-semibold text-white">
                    {pr.exercise}
                  </span>
                  {pr.isNew && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-rose-500 px-1.5 py-px text-[9px] font-extrabold uppercase tracking-wide text-white">
                      <Flame className="h-2.5 w-2.5" /> New PR
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-emerald-100/55">
                  {pr.sets}×{pr.reps} · {pr.date}
                  {pr.estOneRepMax ? ` · est. 1RM ${pr.estOneRepMax} kg` : ""}
                </div>
              </div>
              <span className="shrink-0 font-mono text-sm font-bold text-white">
                {pr.weightKg}
                <span className="text-[10px] font-medium text-emerald-100/60">
                  {" "}
                  kg
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function downloadCsv(logs: WorkoutLog[]) {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const rows: string[] = [
    "date,person,status,exercise,sets,reps,weight_kg,notes",
  ];
  const sorted = [...logs].sort(
    (a, b) =>
      a.log_date.localeCompare(b.log_date) || a.person.localeCompare(b.person),
  );
  for (const log of sorted) {
    if (log.exercises.length === 0) {
      rows.push(
        [log.log_date, log.person, log.status, "", "", "", "", escape(log.notes)].join(","),
      );
    }
    for (const ex of log.exercises) {
      rows.push(
        [
          log.log_date,
          log.person,
          log.status,
          escape(ex.name),
          escape(ex.sets),
          escape(ex.reps),
          escape(ex.weight ?? ""),
          escape(log.notes),
        ].join(","),
      );
    }
  }
  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "ascent-180-logs.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function StatsSection({
  logs,
  stats,
  startDate,
  today,
  onSelectDate,
}: StatsSectionProps) {
  const totals = useMemo(
    () => ({
      preetam: personTotals(logs, "preetam"),
      rahitya: personTotals(logs, "rahitya"),
    }),
    [logs],
  );

  const leader =
    stats.preetam.altitude === stats.rahitya.altitude
      ? null
      : stats.preetam.altitude > stats.rahitya.altitude
        ? "Preetam"
        : "Rahitya";
  const gap = Math.abs(stats.preetam.altitude - stats.rahitya.altitude);

  return (
    <section
      id="stats"
      aria-label="Expedition stats"
      className="rounded-2xl border border-[#345143]/75 bg-[#0f1d18]/80 p-4 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#274035] pb-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-emerald-300" />
          <h3
            className="text-sm font-bold tracking-wide text-white"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Expedition Stats
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {leader ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-200">
              <Crown className="h-3.5 w-3.5" />
              {leader} leads by {gap.toFixed(1)} steps
            </span>
          ) : (
            <span className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-200">
              Dead even — nobody blink first
            </span>
          )}
          <button
            type="button"
            onClick={() => downloadCsv(logs)}
            title="Download all logs as CSV"
            className="inline-flex items-center gap-1 rounded-lg border border-[#345143] bg-[#0d1915]/80 px-2.5 py-1 text-[11px] font-bold text-emerald-100 hover:border-[#4b7260] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          {(["preetam", "rahitya"] as const).map((p) => (
            <a
              key={p}
              href={`/api/share-card?person=${p}`}
              target="_blank"
              rel="noreferrer"
              title={`Open ${p === "preetam" ? "Preetam" : "Rahitya"}'s share card image`}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                p === "preetam"
                  ? "border-amber-400/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                  : "border-sky-400/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20"
              }`}
            >
              <Share2 className="h-3.5 w-3.5" />
              {p === "preetam" ? "Preetam" : "Rahitya"} card
            </a>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <RaceBar stats={stats} />
        <p className="mt-2.5 text-center text-[11px] text-emerald-100/60">
          {(() => {
            const left = daysRemaining(startDate, today);
            const pace = (person: Person) =>
              left > 0
                ? ((180 - stats[person].altitude) / left).toFixed(2)
                : "—";
            return `${left} days to the summit deadline · pace needed: Preetam ${pace("preetam")} steps/day · Rahitya ${pace("rahitya")} steps/day (1.00 = train every day)`;
          })()}
        </p>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {PEOPLE.map(({ person, label }) => {
          const t = totals[person];
          const s = stats[person];
          return (
            <div
              key={person}
              className={`rounded-xl border bg-[#0d1915]/70 p-3.5 ${accent(person).chip}`}
            >
              <div className="flex items-baseline justify-between">
                <span className={`text-sm font-bold ${accent(person).text}`}>
                  {label}
                </span>
                <span className="text-[11px] text-emerald-100/60">
                  ⛺ {nextCampLabel(s.altitude)}
                </span>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                <div>
                  <div className="font-mono text-base font-bold text-white">
                    {s.totalWorkouts}
                  </div>
                  <div className="text-[10px] font-medium text-emerald-100/55">
                    workouts
                  </div>
                </div>
                <div>
                  <div className="font-mono text-base font-bold text-white">
                    {s.consistencyPct}%
                  </div>
                  <div className="text-[10px] font-medium text-emerald-100/55">
                    consistency
                  </div>
                </div>
                <div>
                  <div className="font-mono text-base font-bold text-white">
                    {t.totalVolumeKg > 0
                      ? formatVolume(t.totalVolumeKg)
                      : t.totalSets}
                  </div>
                  <div className="text-[10px] font-medium text-emerald-100/55">
                    {t.totalVolumeKg > 0 ? "total volume" : "total sets"}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-base font-bold text-white">
                    {t.totalReps.toLocaleString("en-IN")}
                  </div>
                  <div className="text-[10px] font-medium text-emerald-100/55">
                    total reps
                  </div>
                </div>
              </div>
              {(t.totalHoldSeconds > 0 || t.totalDistanceKm > 0) && (
                <div className="mt-2.5 text-center text-[11px] text-emerald-100/60">
                  {t.totalHoldSeconds > 0 && (
                    <>
                      Holds:{" "}
                      <span className="font-semibold text-emerald-100">
                        {formatEffort("seconds", t.totalHoldSeconds)}
                      </span>
                    </>
                  )}
                  {t.totalHoldSeconds > 0 && t.totalDistanceKm > 0 && " · "}
                  {t.totalDistanceKm > 0 && (
                    <>
                      Distance:{" "}
                      <span className="font-semibold text-emerald-100">
                        {formatEffort("km", t.totalDistanceKm)}
                      </span>
                    </>
                  )}
                </div>
              )}
              {t.biggestDayDate && t.biggestDayKg > 0 && (
                <div className="mt-2.5 text-center text-[11px] text-emerald-100/60">
                  Biggest day:{" "}
                  <span className="font-semibold text-emerald-100">
                    {formatVolume(t.biggestDayKg)}
                  </span>{" "}
                  on {t.biggestDayDate}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-6 space-y-5">
        {PEOPLE.map(({ person, label }) => (
          <Heatmap
            key={person}
            person={person}
            label={`${label} — consistency`}
            logs={logs}
            startDate={startDate}
            today={today}
            onSelectDate={onSelectDate}
          />
        ))}
        <div className="flex flex-wrap items-center gap-3 text-[10px] text-emerald-100/60">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-amber-400" /> Preetam done
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-sky-400" /> Rahitya done
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-emerald-500/45" /> Rest
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-rose-500/35" /> Missed
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-[#1d2f27]" /> Ahead
          </span>
        </div>
      </div>

      <div className="mt-6">
        <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-100/70">
          Weekly training
        </h4>
        <WeeklyChart logs={logs} today={today} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {PEOPLE.map(({ person, label }) => (
          <PrBoard
            key={person}
            person={person}
            label={label}
            logs={logs}
            today={today}
          />
        ))}
      </div>
    </section>
  );
}
