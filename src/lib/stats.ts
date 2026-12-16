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

/**
 * Bodyweight training logs effort in the reps field with a unit:
 * "12" (reps), "50 sec" / "1 min" (hold time), "2 km" / "60 m" (distance).
 * Ranges like "50m-80m" count the top end — that is the set they aimed for.
 * Plain numbers stay reps, so weighted and bodyweight logs share one field
 * without a 2 km jog ever counting as 2 reps.
 */
export type EffortKind = "reps" | "seconds" | "km";

export interface Effort {
  kind: EffortKind;
  /** Per-set value: reps, seconds, or kilometres. */
  value: number;
}

export function parseEffort(reps: string | undefined): Effort | null {
  if (!reps) return null;
  const text = reps.trim().toLowerCase();
  const numbers = text.match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
  if (numbers.length === 0) return null;
  const value = Math.max(...numbers);
  if (!(value > 0)) return null;
  if (/(km|kms|kilomet)/.test(text)) return { kind: "km", value };
  if (/\d\s*m\b/.test(text) && !/\bmin/.test(text))
    return { kind: "km", value: value / 1000 };
  if (/(min|mins|minute)/.test(text)) return { kind: "seconds", value: value * 60 };
  if (/(sec|secs|second)/.test(text)) return { kind: "seconds", value };
  return { kind: "reps", value };
}

/** Plain-rep total of one log (sets × reps), ignoring holds and distance. */
export function logReps(log: WorkoutLog): number {
  return log.exercises.reduce((sum, ex) => {
    const effort = parseEffort(ex.reps);
    const sets = parseNum(ex.sets);
    return effort?.kind === "reps" && sets ? sum + sets * effort.value : sum;
  }, 0);
}

export interface EffortRecord {
  exercise: string;
  kind: EffortKind;
  /** Best single-set value ever logged. */
  value: number;
  sets: string;
  reps: string;
  date: string;
  isNew: boolean;
  timesLogged: number;
}

/**
 * Best single set per exercise for unweighted work — most push ups in a set,
 * longest wall hold, longest run. Weighted lifts keep their kg PRs above;
 * an exercise logged with kg is skipped here so it is not double-counted.
 */
export function effortRecords(
  logs: WorkoutLog[],
  person: Person,
  today: string,
): EffortRecord[] {
  const mine = logs
    .filter((l) => l.person === person)
    .sort((a, b) => a.log_date.localeCompare(b.log_date));

  const byKey = new Map<
    string,
    { best: EffortRecord; previousBestDate: string | null; count: number }
  >();

  for (const log of mine) {
    for (const ex of log.exercises) {
      const name = ex.name.trim();
      if (!name || parseNum(ex.weight)) continue;
      const effort = parseEffort(ex.reps);
      if (!effort) continue;
      const key = `${name.toLowerCase()}|${effort.kind}`;
      const entry = byKey.get(key) ?? {
        best: null as unknown as EffortRecord,
        previousBestDate: null,
        count: 0,
      };
      entry.count += 1;
      if (!entry.best || effort.value > entry.best.value) {
        entry.previousBestDate = entry.best ? entry.best.date : null;
        entry.best = {
          exercise: name,
          kind: effort.kind,
          value: effort.value,
          sets: ex.sets,
          reps: ex.reps,
          date: log.log_date,
          isNew: false,
          timesLogged: entry.count,
        };
      }
      byKey.set(key, entry);
    }
  }

  return Array.from(byKey.values())
    .map((entry) => ({
      ...entry.best,
      timesLogged: entry.count,
      isNew:
        entry.previousBestDate !== null &&
        diffDays(entry.best.date, today) <= 7 &&
        diffDays(entry.best.date, today) >= 0,
    }))
    .sort(
      (a, b) =>
        Number(b.isNew) - Number(a.isNew) || b.date.localeCompare(a.date),
    );
}

/** 50 → "50 sec", 90 → "1 min 30 sec", 2 → "2 km", 0.06 → "60 m", 12 → "12 reps". */
export function formatEffort(kind: EffortKind, value: number): string {
  if (kind === "reps") return `${Math.round(value)} reps`;
  if (kind === "km")
    return value >= 1 ? `${Number(value.toFixed(2))} km` : `${Math.round(value * 1000)} m`;
  if (value >= 60) {
    const mins = Math.floor(value / 60);
    const secs = Math.round(value % 60);
    return secs ? `${mins} min ${secs} sec` : `${mins} min`;
  }
  return `${Math.round(value)} sec`;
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
  /** Plain reps (sets × reps) — the bodyweight counterpart of volume. */
  preetamReps: number;
  rahityaReps: number;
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
      preetamReps: 0,
      rahityaReps: 0,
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
      bucket.preetamReps += logReps(log);
      if (log.status === "done") bucket.preetamWorkouts += 1;
    } else {
      bucket.rahityaVolumeKg += logVolume(log);
      bucket.rahityaReps += logReps(log);
      if (log.status === "done") bucket.rahityaWorkouts += 1;
    }
  }
  return buckets;
}

export interface PersonTotals {
  totalVolumeKg: number;
  totalSets: number;
  /** Plain reps only — holds and distance are tracked separately below. */
  totalReps: number;
  totalHoldSeconds: number;
  totalDistanceKm: number;
  exercisesLogged: number;
  biggestDayKg: number;
  biggestDayDate: string | null;
}

export function personTotals(logs: WorkoutLog[], person: Person): PersonTotals {
  const totals: PersonTotals = {
    totalVolumeKg: 0,
    totalSets: 0,
    totalReps: 0,
    totalHoldSeconds: 0,
    totalDistanceKm: 0,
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
      const sets = parseNum(ex.sets) ?? 0;
      totals.totalSets += sets;
      const effort = parseEffort(ex.reps);
      if (effort && sets) {
        if (effort.kind === "reps") totals.totalReps += sets * effort.value;
        else if (effort.kind === "seconds")
          totals.totalHoldSeconds += sets * effort.value;
        else totals.totalDistanceKm += sets * effort.value;
      }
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
