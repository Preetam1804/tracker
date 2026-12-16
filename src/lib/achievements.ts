import { addDays, diffDays } from "./dates";
import { logVolume, personalRecords, personTotals } from "./stats";
import type { EnemyEncounter, Person, PersonStats, WorkoutLog } from "./types";

/**
 * Achievements + weekly duel, derived purely from logs/stats/encounters.
 * No extra storage: badges unlock themselves as the data grows.
 */

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string; // lucide icon key, mapped in the UI
  current: number;
  target: number;
  unlocked: boolean;
  /** Display format for progress, e.g. tonnes for volume badges. */
  format?: (value: number) => string;
}

function mondayOf(isoDate: string): string {
  const dow = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  return addDays(isoDate, -((dow + 6) % 7));
}

/** A completed Mon–Sun week where every day was done or rest. */
function hasPerfectWeek(
  logs: WorkoutLog[],
  person: Person,
  startDate: string,
  today: string,
): boolean {
  const statusByDate = new Map<string, string>();
  for (const log of logs) {
    if (log.person === person) statusByDate.set(log.log_date, log.status);
  }
  for (
    let weekStart = mondayOf(startDate);
    addDays(weekStart, 6) < today;
    weekStart = addDays(weekStart, 7)
  ) {
    let perfect = true;
    for (let dow = 0; dow < 7; dow += 1) {
      const iso = addDays(weekStart, dow);
      if (iso < startDate) continue;
      const status = statusByDate.get(iso);
      if (status !== "done" && status !== "rest") {
        perfect = false;
        break;
      }
    }
    if (perfect) return true;
  }
  return false;
}

/** Worked out again after missing 3+ days in a row. */
function hasComeback(
  logs: WorkoutLog[],
  person: Person,
  startDate: string,
  today: string,
): boolean {
  const doneDates = new Set(
    logs
      .filter((l) => l.person === person && l.status === "done")
      .map((l) => l.log_date),
  );
  let missedStreak = 0;
  for (let iso = startDate; iso <= today; iso = addDays(iso, 1)) {
    if (doneDates.has(iso)) {
      if (missedStreak >= 3) return true;
      missedStreak = 0;
    } else {
      missedStreak += 1;
    }
  }
  return false;
}

export interface DuelWeek {
  weekStart: string;
  label: string;
  preetamWorkouts: number;
  rahityaWorkouts: number;
  preetamVolumeKg: number;
  rahityaVolumeKg: number;
  winner: Person | "draw" | null; // null = week still in progress
}

export function duelWeeks(
  logs: WorkoutLog[],
  startDate: string,
  today: string,
): DuelWeek[] {
  const weeks: DuelWeek[] = [];
  const currentMonday = mondayOf(today);
  for (
    let weekStart = mondayOf(startDate);
    weekStart <= currentMonday;
    weekStart = addDays(weekStart, 7)
  ) {
    const weekEnd = addDays(weekStart, 6);
    const score = (person: Person) => {
      let workouts = 0;
      let volume = 0;
      for (const log of logs) {
        if (log.person !== person) continue;
        if (log.log_date < weekStart || log.log_date > weekEnd) continue;
        if (log.status === "done") workouts += 1;
        volume += logVolume(log);
      }
      return { workouts, volume };
    };
    const p = score("preetam");
    const r = score("rahitya");
    const inProgress = weekStart === currentMonday;
    let winner: DuelWeek["winner"] = null;
    if (!inProgress) {
      if (p.workouts !== r.workouts) {
        winner = p.workouts > r.workouts ? "preetam" : "rahitya";
      } else if (p.volume !== r.volume) {
        winner = p.volume > r.volume ? "preetam" : "rahitya";
      } else {
        winner = "draw";
      }
    }
    weeks.push({
      weekStart,
      label: new Date(`${weekStart}T00:00:00Z`).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }),
      preetamWorkouts: p.workouts,
      rahityaWorkouts: r.workouts,
      preetamVolumeKg: p.volume,
      rahityaVolumeKg: r.volume,
      winner,
    });
  }
  return weeks;
}

export function duelWins(weeks: DuelWeek[], person: Person): number {
  return weeks.filter((w) => w.winner === person).length;
}

export function badgesFor(
  person: Person,
  logs: WorkoutLog[],
  stats: PersonStats,
  encounters: EnemyEncounter[],
  startDate: string,
  today: string,
  weeks: DuelWeek[],
): Badge[] {
  const totals = personTotals(logs, person);
  const records = personalRecords(logs, person, today);
  const heaviest = records.reduce((max, r) => Math.max(max, r.weightKg), 0);
  const defeated = encounters.filter(
    (e) => e.person === person && e.status === "defeated",
  ).length;
  const wins = duelWins(weeks, person);
  const tonnes = (kg: number) => `${(kg / 1000).toFixed(1)} t`;

  const defs: Array<Omit<Badge, "unlocked">> = [
    {
      id: "first-step",
      name: "First Step",
      description: "Complete your first workout",
      icon: "footprints",
      current: stats.totalWorkouts,
      target: 1,
    },
    {
      id: "week-warrior",
      name: "Week Warrior",
      description: "7-day streak",
      icon: "flame",
      current: stats.bestStreak,
      target: 7,
    },
    {
      id: "fortnight",
      name: "Fortnight Fighter",
      description: "14-day streak",
      icon: "swords",
      current: stats.bestStreak,
      target: 14,
    },
    {
      id: "monthly",
      name: "Monthly Mountaineer",
      description: "30-day streak",
      icon: "mountain",
      current: stats.bestStreak,
      target: 30,
    },
    {
      id: "unbreakable",
      name: "Unbreakable",
      description: "60-day streak",
      icon: "shield",
      current: stats.bestStreak,
      target: 60,
    },
    {
      id: "camp-1",
      name: "Pine Ridge",
      description: "Reach Camp I (30 steps)",
      icon: "tent",
      current: Math.floor(stats.altitude),
      target: 30,
    },
    {
      id: "halfway",
      name: "Halfway Col",
      description: "Reach 90 steps — halfway up",
      icon: "flag",
      current: Math.floor(stats.altitude),
      target: 90,
    },
    {
      id: "summit",
      name: "Summit",
      description: "Reach step 180",
      icon: "crown",
      current: Math.floor(stats.altitude),
      target: 180,
    },
    {
      id: "iron-50",
      name: "Iron Fifty",
      description: "50 workouts completed",
      icon: "dumbbell",
      current: stats.totalWorkouts,
      target: 50,
    },
    {
      id: "century",
      name: "Century Club",
      description: "100 workouts completed",
      icon: "medal",
      current: stats.totalWorkouts,
      target: 100,
    },
    {
      id: "volume-10t",
      name: "Ten Tonnes",
      description: "Lift 10 tonnes total volume",
      icon: "weight",
      current: totals.totalVolumeKg,
      target: 10_000,
      format: tonnes,
    },
    {
      id: "volume-50t",
      name: "Fifty Tonnes",
      description: "Lift 50 tonnes total volume",
      icon: "weight",
      current: totals.totalVolumeKg,
      target: 50_000,
      format: tonnes,
    },
    {
      id: "volume-100t",
      name: "Hundred Tonnes",
      description: "Lift 100 tonnes total volume",
      icon: "weight",
      current: totals.totalVolumeKg,
      target: 100_000,
      format: tonnes,
    },
    {
      id: "pr-hunter",
      name: "PR Hunter",
      description: "Hold PRs in 5 different exercises",
      icon: "target",
      current: records.length,
      target: 5,
    },
    {
      id: "heavy-hitter",
      name: "Heavy Hitter",
      description: "Lift 100 kg in any exercise",
      icon: "zap",
      current: heaviest,
      target: 100,
      format: (v) => `${v} kg`,
    },
    {
      id: "enemy-slayer",
      name: "Enemy Slayer",
      description: "Defeat your first ambush",
      icon: "swords",
      current: defeated,
      target: 1,
    },
    {
      id: "monster-hunter",
      name: "Monster Hunter",
      description: "Defeat 10 ambushes",
      icon: "swords",
      current: defeated,
      target: 10,
    },
    {
      id: "dragonborn",
      name: "Dragonborn",
      description: "Defeat 25 ambushes",
      icon: "crown",
      current: defeated,
      target: 25,
    },
    {
      id: "perfect-week",
      name: "Perfect Week",
      description: "A full Mon–Sun week with no missed days",
      icon: "calendar-check",
      current: hasPerfectWeek(logs, person, startDate, today) ? 1 : 0,
      target: 1,
    },
    {
      id: "comeback",
      name: "The Comeback",
      description: "Train again after 3+ missed days",
      icon: "trending-up",
      current: hasComeback(logs, person, startDate, today) ? 1 : 0,
      target: 1,
    },
    {
      id: "rest-master",
      name: "Rest Master",
      description: "Take 10 proper rest days",
      icon: "moon",
      current: stats.totalRestDays,
      target: 10,
    },
    {
      id: "duel-champion",
      name: "Duel Champion",
      description: "Win 4 weekly duels",
      icon: "trophy",
      current: wins,
      target: 4,
    },
  ];

  return defs
    .map((d) => ({ ...d, unlocked: d.current >= d.target }))
    .sort(
      (a, b) =>
        Number(b.unlocked) - Number(a.unlocked) ||
        b.current / b.target - a.current / a.target,
    );
}

/** Days left until the summit deadline (start + 180 days). */
export function daysRemaining(startDate: string, today: string): number {
  return Math.max(0, 180 - (diffDays(startDate, today) + 1));
}
