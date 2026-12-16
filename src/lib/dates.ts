import type { EnemyEncounter, Person, PersonStats, WorkoutLog } from "./types";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Returns { date: 'YYYY-MM-DD', time: 'HH:MM' } in the requested IANA timezone.
 * Falls back to Asia/Kolkata if an invalid timezone string is supplied.
 */
export function getNowInTimezone(timezone: string): { date: string; time: string } {
  const safeZone = isValidTimezone(timezone) ? timezone : "Asia/Kolkata";
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${hour}:${get("minute")}`,
  };
}

export function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export function addDays(isoDate: string, deltaDays: number): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

export function diffDays(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function enumerateDates(startIso: string, endIso: string): string[] {
  if (!isValidIsoDate(startIso) || !isValidIsoDate(endIso) || startIso > endIso) {
    return [];
  }
  const dates: string[] = [];
  let cursor = startIso;
  let guard = 0;
  while (cursor <= endIso && guard < 1500) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return dates;
}

export function formatReadableDate(isoDate: string): {
  weekday: string;
  shortDate: string;
  monthYear: string;
  dayNum: string;
} {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  return {
    weekday: dt.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
    shortDate: dt.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }),
    monthYear: dt.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }),
    dayNum: String(dt.getUTCDate()),
  };
}

export function computePersonStats(
  person: Person,
  logs: WorkoutLog[],
  encounters: EnemyEncounter[],
  startDate: string,
  today: string,
): PersonStats {
  const personLogs = logs.filter((l) => l.person === person);
  const byDate = new Map(personLogs.map((l) => [l.log_date, l]));

  const effectiveStart = startDate <= today ? startDate : today;
  const dates = enumerateDates(effectiveStart, today);

  let totalWorkouts = 0;
  let totalRestDays = 0;
  for (const log of personLogs) {
    if (log.log_date >= effectiveStart && log.log_date <= today) {
      if (log.status === "done") totalWorkouts += 1;
      else if (log.status === "rest") totalRestDays += 1;
    }
  }

  let bestStreak = 0;
  let running = 0;
  for (const date of dates) {
    const status = byDate.get(date)?.status ?? "pending";
    if (status === "done") {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else if (status === "rest") {
      // preserves streak without incrementing workout count
    } else {
      running = 0;
    }
  }

  let currentStreak = 0;
  const todayStatus = byDate.get(today)?.status ?? "pending";
  let cursor = todayStatus === "pending" ? addDays(today, -1) : today;
  while (cursor >= effectiveStart) {
    const status = byDate.get(cursor)?.status ?? "pending";
    if (status === "done") {
      currentStreak += 1;
    } else if (status === "rest") {
      // preserves streak
    } else {
      break;
    }
    cursor = addDays(cursor, -1);
  }

  const eligibleDays = Math.max(1, dates.length - totalRestDays);
  const consistencyPct = Math.min(100, Math.round((totalWorkouts / eligibleDays) * 100));

  const personEncounters = encounters.filter((e) => e.person === person);
  let enemiesDefeated = 0;
  let bonusChallengesCleared = 0;
  let enemiesFailed = 0;
  let penaltySum = 0;

  for (const enc of personEncounters) {
    if (enc.status === "defeated") {
      enemiesDefeated += 1;
      if (enc.encounter_type === "summoned") bonusChallengesCleared += 1;
    } else if (enc.status === "failed") {
      enemiesFailed += 1;
      penaltySum += Number(enc.step_penalty ?? 0.5);
    }
  }

  // Each workout day = +1.0 step. Defeating enemies gives +0 bonus (holds position).
  // Failing a daily enemy knocks back -0.5 step.
  const altitude = Math.max(0, Math.min(180, Number((totalWorkouts - penaltySum).toFixed(1))));

  return {
    totalWorkouts,
    totalRestDays,
    currentStreak,
    bestStreak,
    consistencyPct,
    todayStatus,
    altitude,
    enemiesDefeated,
    bonusChallengesCleared,
    enemiesFailed,
  };
}
