export type Person = "preetam" | "rahitya";

export type WorkoutStatus = "pending" | "done" | "rest";

export type EncounterType = "daily" | "summoned";

export type EncounterStatus = "active" | "defeated" | "failed";

export interface ExerciseEntry {
  id: string;
  name: string;
  sets: string;
  reps: string;
  /** Load in kg, free text so "BW", "20x2" etc. also work. Optional for old logs. */
  weight?: string;
}

export interface WorkoutLog {
  person: Person;
  log_date: string; // YYYY-MM-DD
  status: WorkoutStatus;
  exercises: ExerciseEntry[];
  notes: string;
  completed_at: string | null;
  updated_at: string;
}

export interface EnemyEncounter {
  id: string;
  person: Person;
  encounter_date: string; // YYYY-MM-DD
  encounter_type: EncounterType;
  enemy_name: string;
  enemy_title: string;
  quest_title: string;
  quest_detail: string;
  status: EncounterStatus;
  step_penalty: number;
  resolved_at: string | null;
  created_at: string;
}

export interface TrackerSettings {
  id: string;
  start_date: string; // YYYY-MM-DD
  timezone: string;
  reminder_time: string; // HH:MM (24h)
  preetam_email: string;
  rahitya_email: string;
  preetam_telegram_chat_id: string;
  rahitya_telegram_chat_id: string;
  discord_webhook_url: string;
  email_enabled: boolean;
  telegram_enabled: boolean;
  discord_enabled: boolean;
  preetam_goal: string;
  rahitya_goal: string;
  updated_at: string;
}

export interface PersonStats {
  totalWorkouts: number;
  totalRestDays: number;
  currentStreak: number;
  bestStreak: number;
  consistencyPct: number;
  todayStatus: WorkoutStatus;
  altitude: number; // 0.0 to 180.0 steps up the mountain
  enemiesDefeated: number;
  bonusChallengesCleared: number;
  enemiesFailed: number;
}

export interface ReminderLog {
  id: string;
  person: Person;
  log_date: string;
  channel: "email" | "telegram" | "discord";
  status: "sent" | "failed" | "skipped";
  details: string;
  sent_at: string;
}

export interface TrackerPayload {
  storageMode: "supabase" | "local-file" | "unconfigured-production";
  today: string;
  currentTimeInZone: string;
  settings: TrackerSettings;
  logs: WorkoutLog[];
  encounters: EnemyEncounter[];
  stats: Record<Person, PersonStats>;
  recentReminders: ReminderLog[];
  capabilities: {
    emailConfigured: boolean;
    telegramConfigured: boolean;
    discordConfigured: boolean;
  };
}
