import { addDays, diffDays } from "./dates";
import type { Person, WorkoutLog, WorkoutStatus } from "./types";

/**
 * Pure derivations over workout logs for the Stats section:
 * personal records, training volume, weekly trends, heatmap cells.
 * Everything is computed client-side from logs already loaded.
 */

/** Parse free-text numbers ("60", "62.5", "10 reps") → number, else null. */
export function parseNum(value: string | undefined): number | null {
  if (!value) return null;
  const match = value.replace(",", ".").match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const n = Number(match[0]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Volume of one exercise row in kg (sets × reps × weight), 0 if unweighted. */
export function exerciseVolume(ex: {
  sets: string;
  reps: string;
  weight?: string;
}): number {
  const sets = parseNum(ex.sets);
  const reps = parseNum(ex.reps);
  const weight = parseNum(ex.weight);
  if (!sets || !reps || !weight) return 0;
  return sets * reps * weight;
}

export function logVolume(log: WorkoutLog): number {
  return log.exercises.reduce((sum, ex) => sum + exerciseVolume(ex), 0);
}

export interface PersonalRecord {
  exercise: string;
  weightKg: number;
  sets: string;
  reps: string;
  date: string;
  /** Epley estimated one-rep max, when reps are in a sane range. */
  estOneRepMax: number | null;
  /** True when an earlier record was beaten within the last 7 days. */
  isNew: boolean;
  timesLogged: number;
}

/** Heaviest weight ever logged per exercise, newest PRs first. */
export function personalRecords(
  logs: WorkoutLog[],
  person: Person,
  today: string,
): PersonalRecord[] {
  const mine = logs
    .filter((l) => l.person === person)
    .sort((a, b) => a.log_date.localeCompare(b.log_date));

  const byExercise = new Map<
    string,
    { best: PersonalRecord; previousBestDate: string | null; count: number }
  >();

  for (const log of mine) {
    for (const ex of log.exercises) {
      const name = ex.name.trim();
      const weight = parseNum(ex.weight);
      if (!name || !weight) continue;
      const key = name.toLowerCase();
      const reps = parseNum(ex.reps);
      const entry = byExercise.get(key) ?? {
        best: null as unknown as PersonalRecord,
        previousBestDate: null,
        count: 0,
      };
      entry.count += 1;
      if (!entry.best || weight > entry.best.weightKg) {
        entry.previousBestDate = entry.best ? entry.best.date : null;
        entry.best = {
          exercise: name,
          weightKg: weight,
          sets: ex.sets,
          reps: ex.reps,
          date: log.log_date,
          estOneRepMax:
            reps && reps <= 15 ? Math.round(weight * (1 + reps / 30)) : null,
          isNew: false,
          timesLogged: entry.count,
        };
      }
      byExercise.set(key, entry);
    }
  }

  const records = Array.from(byExercise.values()).map((entry) => ({
    ...entry.best,
    timesLogged: entry.count,
    isNew:
      entry.previousBestDate !== null &&
      diffDays(entry.best.date, today) <= 7 &&
      diffDays(entry.best.date, today) >= 0,
  }));

  return records.sort(
    (a, b) =>
      Number(b.isNew) - Number(a.isNew) ||
      b.weightKg - a.weightKg ||
      b.date.localeCompare(a.date),
  );
}

export interface WeekBucket {
  /** Monday of the week, ISO date. */
  weekStart: string;
  label: string;
  preetamVolumeKg: number;
  rahityaVolumeKg: number;
  preetamWorkouts: number;
  rahityaWorkouts: number;
}

function mondayOf(isoDate: string): string {
  const dow = new Date(`${isoDate}T00:00:00Z`).getUTCDay(); // 0 Sun … 6 Sat
  return addDays(isoDate, -((dow + 6) % 7));
}

/** Last `weeks` calendar weeks (Mon–Sun) of volume + workout counts. */
export function weeklyTrend(
  logs: WorkoutLog[],
  today: string,
  weeks = 8,
): WeekBucket[] {
  const currentMonday = mondayOf(today);
  const buckets: WeekBucket[] = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const weekStart = addDays(currentMonday, -7 * i);
    const d = new Date(`${weekStart}T00:00:00Z`);
    buckets.push({
      weekStart,
      label: d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }),
      preetamVolumeKg: 0,
      rahityaVolumeKg: 0,
      preetamWorkouts: 0,
      rahityaWorkouts: 0,
    });
  }
  const byStart = new Map(buckets.map((b) => [b.weekStart, b]));
  for (const log of logs) {
    const bucket = byStart.get(mondayOf(log.log_date));
    if (!bucket) continue;
    if (log.person === "preetam") {
      bucket.preetamVolumeKg += logVolume(log);
      if (log.status === "done") bucket.preetamWorkouts += 1;
    } else {
      bucket.rahityaVolumeKg += logVolume(log);
      if (log.status === "done") bucket.rahityaWorkouts += 1;
    }
  }
  return buckets;
}

export interface PersonTotals {
  totalVolumeKg: number;
  totalSets: number;
  totalReps: number;
  exercisesLogged: number;
  biggestDayKg: number;
  biggestDayDate: string | null;
}

export function personTotals(logs: WorkoutLog[], person: Person): PersonTotals {
  const totals: PersonTotals = {
    totalVolumeKg: 0,
    totalSets: 0,
    totalReps: 0,
    exercisesLogged: 0,
    biggestDayKg: 0,
    biggestDayDate: null,
  };
  for (const log of logs) {
    if (log.person !== person) continue;
    const volume = logVolume(log);
    totals.totalVolumeKg += volume;
    if (volume > totals.biggestDayKg) {
      totals.biggestDayKg = volume;
      totals.biggestDayDate = log.log_date;
    }
    for (const ex of log.exercises) {
      if (!ex.name.trim()) continue;
      totals.exercisesLogged += 1;
      totals.totalSets += parseNum(ex.sets) ?? 0;
      const sets = parseNum(ex.sets);
      const reps = parseNum(ex.reps);
      if (sets && reps) totals.totalReps += sets * reps;
    }
  }
  return totals;
}

export type HeatCellState = "done" | "rest" | "missed" | "pending" | "future";

export interface HeatCell {
  iso: string;
  dayNumber: number;
  state: HeatCellState;
}

/**
 * 180-day consistency grid for one person, as week columns (Mon–Sun rows).
 * Leading cells before the start date are null for alignment.
 */
export function heatmapWeeks(
  logs: WorkoutLog[],
  person: Person,
  startDate: string,
  today: string,
  totalDays = 180,
): Array<Array<HeatCell | null>> {
  const statusByDate = new Map<string, WorkoutStatus>();
  for (const log of logs) {
    if (log.person === person) statusByDate.set(log.log_date, log.status);
  }

  const firstMonday = mondayOf(startDate);
  const lastDate = addDays(startDate, totalDays - 1);
  const weeks: Array<Array<HeatCell | null>> = [];

  for (
    let weekStart = firstMonday;
    weekStart <= lastDate;
    weekStart = addDays(weekStart, 7)
  ) {
    const column: Array<HeatCell | null> = [];
    for (let dow = 0; dow < 7; dow += 1) {
      const iso = addDays(weekStart, dow);
      if (iso < startDate || iso > lastDate) {
        column.push(null);
        continue;
      }
      const status = statusByDate.get(iso);
      const state: HeatCellState =
        status === "done"
          ? "done"
          : status === "rest"
            ? "rest"
            : iso > today
              ? "future"
              : iso === today
                ? "pending"
                : "missed";
      column.push({ iso, dayNumber: diffDays(startDate, iso) + 1, state });
    }
    weeks.push(column);
  }
  return weeks;
}

/** 12,400 kg → "12.4 t"; under a tonne stays in kg. */
export function formatVolume(kg: number): string {
  if (kg >= 1000) return `${(kg / 1000).toFixed(1)} t`;
  return `${Math.round(kg)} kg`;
}
