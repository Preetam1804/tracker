import fs from "node:fs/promises";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  EncounterStatus,
  EnemyEncounter,
  ExerciseEntry,
  Person,
  ReminderLog,
  TrackerSettings,
  WorkoutLog,
  WorkoutStatus,
} from "./types";
import { getNowInTimezone, isValidIsoDate, isValidTimezone } from "./dates";
import { generateEncounterPayload } from "./quests";

const DEFAULT_SETTINGS: TrackerSettings = {
  id: "default",
  start_date: "2026-12-15",
  timezone: "Asia/Kolkata",
  reminder_time: "18:30",
  preetam_email: "",
  rahitya_email: "",
  preetam_telegram_chat_id: "",
  rahitya_telegram_chat_id: "",
  discord_webhook_url: "",
  email_enabled: true,
  telegram_enabled: false,
  discord_enabled: false,
  preetam_goal: "Athletic strength, explosiveness & overall body fitness",
  rahitya_goal: "Strength, conditioning & overall fitness",
  updated_at: new Date().toISOString(),
};

interface LocalDatabase {
  settings: TrackerSettings;
  logs: WorkoutLog[];
  encounters: EnemyEncounter[];
  reminderLogs: ReminderLog[];
}

const LOCAL_DB_PATH = path.join(process.cwd(), "data", "local-db.json");

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getStorageMode(): "supabase" | "local-file" | "unconfigured-production" {
  if (getSupabaseAdmin()) return "supabase";
  if (process.env.VERCEL === "1") return "unconfigured-production";
  return "local-file";
}

async function readLocalDb(): Promise<LocalDatabase> {
  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
    return {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      encounters: Array.isArray(parsed.encounters) ? parsed.encounters : [],
      reminderLogs: Array.isArray(parsed.reminderLogs) ? parsed.reminderLogs : [],
    };
  } catch {
    return {
      settings: { ...DEFAULT_SETTINGS },
      logs: [],
      encounters: [],
      reminderLogs: [],
    };
  }
}

async function writeLocalDb(db: LocalDatabase): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_DB_PATH), { recursive: true });
  await fs.writeFile(LOCAL_DB_PATH, JSON.stringify(db, null, 2), "utf8");
}

function normalizeExercises(input: unknown): ExerciseEntry[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => ({
      id: typeof item.id === "string" && item.id ? item.id : `ex-${idx}-${Date.now()}`,
      name: typeof item.name === "string" ? item.name.slice(0, 120) : "",
      sets:
        typeof item.sets === "string" || typeof item.sets === "number"
          ? String(item.sets).slice(0, 20)
          : "",
      reps:
        typeof item.reps === "string" || typeof item.reps === "number"
          ? String(item.reps).slice(0, 30)
          : "",
      weight:
        typeof item.weight === "string" || typeof item.weight === "number"
          ? String(item.weight).slice(0, 20)
          : "",
    }))
    .filter(
      (ex) =>
        ex.name.trim() !== "" ||
        ex.sets.trim() !== "" ||
        ex.reps.trim() !== "" ||
        (ex.weight ?? "").trim() !== "",
    );
}

function normalizeEncounter(row: Record<string, unknown>): EnemyEncounter {
  return {
    id: String(row.id),
    person: row.person as Person,
    encounter_date: String(row.encounter_date).slice(0, 10),
    encounter_type: (row.encounter_type as "daily" | "summoned") ?? "daily",
    enemy_name: String(row.enemy_name ?? "Stone Golem"),
    enemy_title: String(row.enemy_title ?? ""),
    quest_title: String(row.quest_title ?? "10 Pull-ups"),
    quest_detail: String(row.quest_detail ?? ""),
    status: (row.status as EncounterStatus) ?? "active",
    step_penalty: Number(row.step_penalty ?? 0.5),
    resolved_at: row.resolved_at ? String(row.resolved_at) : null,
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

export async function getTrackerState(options?: { ensureDailyEncounters?: boolean }): Promise<{
  storageMode: "supabase" | "local-file" | "unconfigured-production";
  settings: TrackerSettings;
  logs: WorkoutLog[];
  encounters: EnemyEncounter[];
  recentReminders: ReminderLog[];
}> {
  const mode = getStorageMode();
  const supabase = getSupabaseAdmin();
  const ensureDaily = Boolean(options?.ensureDailyEncounters);

  if (supabase) {
    const [settingsRes, logsRes, encountersRes, remindersRes] = await Promise.all([
      supabase.from("tracker_settings").select("*").eq("id", "default").maybeSingle(),
      supabase.from("workout_logs").select("*").order("log_date", { ascending: false }),
      supabase.from("enemy_encounters").select("*").order("created_at", { ascending: false }),
      supabase
        .from("reminder_logs")
        .select("*")
        .order("sent_at", { ascending: false })
        .limit(20),
    ]);

    if (settingsRes.error) throw new Error(`Supabase settings error: ${settingsRes.error.message}`);
    if (logsRes.error) throw new Error(`Supabase logs error: ${logsRes.error.message}`);
    if (encountersRes.error) {
      throw new Error(`Supabase encounters error: ${encountersRes.error.message}`);
    }
    if (remindersRes.error) {
      throw new Error(`Supabase reminder logs error: ${remindersRes.error.message}`);
    }

    let settings: TrackerSettings = settingsRes.data
      ? { ...DEFAULT_SETTINGS, ...settingsRes.data }
      : { ...DEFAULT_SETTINGS };

    if (!settingsRes.data) {
      const todayInZone = getNowInTimezone(DEFAULT_SETTINGS.timezone).date;
      settings = { ...DEFAULT_SETTINGS, start_date: todayInZone };
      await supabase.from("tracker_settings").upsert(settings, { onConflict: "id" });
    }

    const logs: WorkoutLog[] = (logsRes.data ?? []).map((row) => ({
      person: row.person as Person,
      log_date: String(row.log_date).slice(0, 10),
      status: row.status as WorkoutStatus,
      exercises: normalizeExercises(row.exercises),
      notes: typeof row.notes === "string" ? row.notes : "",
      completed_at: row.completed_at ?? null,
      updated_at: row.updated_at ?? new Date().toISOString(),
    }));

    const encounters: EnemyEncounter[] = (encountersRes.data ?? []).map((r) =>
      normalizeEncounter(r as Record<string, unknown>),
    );

    if (ensureDaily) {
      const { date: today } = getNowInTimezone(settings.timezone);
      for (const person of ["preetam", "rahitya"] as const) {
        const hasTodayDaily = encounters.some(
          (e) =>
            e.person === person &&
            e.encounter_date === today &&
            e.encounter_type === "daily",
        );
        if (!hasTodayDaily) {
          const recentTitles = encounters
            .filter((e) => e.person === person)
            .slice(0, 4)
            .map((e) => e.quest_title);
          const payload = generateEncounterPayload({
            person,
            encounterDate: today,
            encounterType: "daily",
            goal: person === "preetam" ? settings.preetam_goal : settings.rahitya_goal,
            excludeQuestTitles: recentTitles,
          });
          const { data: inserted } = await supabase
            .from("enemy_encounters")
            .insert(payload)
            .select("*")
            .maybeSingle();
          if (inserted) {
            encounters.unshift(normalizeEncounter(inserted as Record<string, unknown>));
          } else {
            // In case a concurrent request inserted it first, fetch it cleanly
            const { data: existing } = await supabase
              .from("enemy_encounters")
              .select("*")
              .eq("person", person)
              .eq("encounter_date", today)
              .eq("encounter_type", "daily")
              .maybeSingle();
            if (existing) {
              encounters.unshift(normalizeEncounter(existing as Record<string, unknown>));
            }
          }
        }
      }
    }

    return {
      storageMode: "supabase",
      settings,
      logs,
      encounters,
      recentReminders: (remindersRes.data ?? []) as ReminderLog[],
    };
  }

  if (mode === "unconfigured-production") {
    return {
      storageMode: "unconfigured-production",
      settings: { ...DEFAULT_SETTINGS },
      logs: [],
      encounters: [],
      recentReminders: [],
    };
  }

  const db = await readLocalDb();
  if (ensureDaily) {
    const { date: today } = getNowInTimezone(db.settings.timezone);
    let changed = false;
    for (const person of ["preetam", "rahitya"] as const) {
      const hasTodayDaily = db.encounters.some(
        (e) =>
          e.person === person &&
          e.encounter_date === today &&
          e.encounter_type === "daily",
      );
      if (!hasTodayDaily) {
        const recentTitles = db.encounters
          .filter((e) => e.person === person)
          .slice(0, 4)
          .map((e) => e.quest_title);
        const payload = generateEncounterPayload({
          person,
          encounterDate: today,
          encounterType: "daily",
          goal: person === "preetam" ? db.settings.preetam_goal : db.settings.rahitya_goal,
          excludeQuestTitles: recentTitles,
        });
        db.encounters.unshift({
          id: `${Date.now()}-${person}-daily`,
          ...payload,
          created_at: new Date().toISOString(),
        });
        changed = true;
      }
    }
    if (changed) await writeLocalDb(db);
  }

  return {
    storageMode: "local-file",
    settings: db.settings,
    logs: db.logs.sort((a, b) => b.log_date.localeCompare(a.log_date)),
    encounters: db.encounters.sort((a, b) => b.created_at.localeCompare(a.created_at)),
    recentReminders: db.reminderLogs.slice(0, 20),
  };
}

export async function upsertWorkoutLog(input: {
  person: Person;
  log_date: string;
  status: WorkoutStatus;
  exercises: ExerciseEntry[];
  notes: string;
}): Promise<WorkoutLog> {
  if (input.person !== "preetam" && input.person !== "rahitya") {
    throw new Error("Invalid person. Must be 'preetam' or 'rahitya'.");
  }
  if (!isValidIsoDate(input.log_date)) {
    throw new Error("Invalid log_date. Must be YYYY-MM-DD.");
  }
  if (!["pending", "done", "rest"].includes(input.status)) {
    throw new Error("Invalid status.");
  }

  const nowIso = new Date().toISOString();
  const normalized: WorkoutLog = {
    person: input.person,
    log_date: input.log_date,
    status: input.status,
    exercises: normalizeExercises(input.exercises),
    notes: (input.notes ?? "").slice(0, 2000),
    completed_at: input.status === "done" ? nowIso : null,
    updated_at: nowIso,
  };

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("workout_logs")
      .upsert(normalized, { onConflict: "person,log_date" })
      .select("*")
      .single();

    if (error) throw new Error(`Failed to save workout log: ${error.message}`);
    return {
      person: data.person as Person,
      log_date: String(data.log_date).slice(0, 10),
      status: data.status as WorkoutStatus,
      exercises: normalizeExercises(data.exercises),
      notes: data.notes ?? "",
      completed_at: data.completed_at ?? null,
      updated_at: data.updated_at ?? nowIso,
    };
  }

  if (getStorageMode() === "unconfigured-production") {
    throw new Error(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables.",
    );
  }

  const db = await readLocalDb();
  const existingIdx = db.logs.findIndex(
    (l) => l.person === normalized.person && l.log_date === normalized.log_date,
  );
  if (existingIdx >= 0) {
    db.logs[existingIdx] = normalized;
  } else {
    db.logs.push(normalized);
  }
  await writeLocalDb(db);
  return normalized;
}

export async function summonBonusEncounter(person: Person): Promise<EnemyEncounter> {
  if (person !== "preetam" && person !== "rahitya") {
    throw new Error("Invalid person.");
  }

  const state = await getTrackerState();
  const { date: today } = getNowInTimezone(state.settings.timezone);
  const recentTitles = state.encounters
    .filter((e) => e.person === person)
    .slice(0, 4)
    .map((e) => e.quest_title);

  const payload = generateEncounterPayload({
    person,
    encounterDate: today,
    encounterType: "summoned",
    goal: person === "preetam" ? state.settings.preetam_goal : state.settings.rahitya_goal,
    excludeQuestTitles: recentTitles,
  });

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("enemy_encounters")
      .insert(payload)
      .select("*")
      .single();
    if (error) throw new Error(`Failed to summon challenge: ${error.message}`);
    return normalizeEncounter(data as Record<string, unknown>);
  }

  if (getStorageMode() === "unconfigured-production") {
    throw new Error("Supabase is not configured.");
  }

  const db = await readLocalDb();
  const created: EnemyEncounter = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ...payload,
    created_at: new Date().toISOString(),
  };
  db.encounters.unshift(created);
  await writeLocalDb(db);
  return created;
}

export async function resolveEncounter(
  id: string,
  status: "defeated" | "failed",
): Promise<EnemyEncounter> {
  if (!id || !["defeated", "failed"].includes(status)) {
    throw new Error("Invalid encounter resolution.");
  }

  const nowIso = new Date().toISOString();
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("enemy_encounters")
      .update({ status, resolved_at: nowIso })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(`Failed to update encounter: ${error.message}`);
    return normalizeEncounter(data as Record<string, unknown>);
  }

  if (getStorageMode() === "unconfigured-production") {
    throw new Error("Supabase is not configured.");
  }

  const db = await readLocalDb();
  const idx = db.encounters.findIndex((e) => e.id === id);
  if (idx < 0) throw new Error("Encounter not found.");
  db.encounters[idx] = { ...db.encounters[idx], status, resolved_at: nowIso };
  await writeLocalDb(db);
  return db.encounters[idx];
}

export async function updateTrackerSettings(
  patch: Partial<Omit<TrackerSettings, "id" | "updated_at">>,
): Promise<TrackerSettings> {
  const current = await getTrackerState();
  const next: TrackerSettings = {
    ...current.settings,
    ...patch,
    id: "default",
    updated_at: new Date().toISOString(),
  };

  if (!isValidIsoDate(next.start_date)) {
    throw new Error("Invalid start_date. Use YYYY-MM-DD.");
  }
  if (!isValidTimezone(next.timezone)) {
    throw new Error("Invalid timezone.");
  }
  if (!/^\d{2}:\d{2}$/.test(next.reminder_time)) {
    throw new Error("Invalid reminder_time. Use HH:MM.");
  }

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("tracker_settings")
      .upsert(next, { onConflict: "id" })
      .select("*")
      .single();

    if (error) throw new Error(`Failed to save settings: ${error.message}`);
    return { ...DEFAULT_SETTINGS, ...data };
  }

  if (getStorageMode() === "unconfigured-production") {
    throw new Error(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel Environment Variables.",
    );
  }

  const db = await readLocalDb();
  db.settings = next;
  await writeLocalDb(db);
  return next;
}

export async function hasReminderBeenSentToday(
  person: Person,
  logDate: string,
  channel: "email" | "telegram" | "discord",
): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("reminder_logs")
      .select("id")
      .eq("person", person)
      .eq("log_date", logDate)
      .eq("channel", channel)
      .eq("status", "sent")
      .limit(1);
    if (error) return false;
    return (data?.length ?? 0) > 0;
  }

  const db = await readLocalDb();
  return db.reminderLogs.some(
    (r) =>
      r.person === person &&
      r.log_date === logDate &&
      r.channel === channel &&
      r.status === "sent",
  );
}

export async function recordReminderLog(
  entry: Omit<ReminderLog, "id" | "sent_at">,
): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    await supabase.from("reminder_logs").insert({
      person: entry.person,
      log_date: entry.log_date,
      channel: entry.channel,
      status: entry.status,
      details: entry.details.slice(0, 500),
    });
    return;
  }

  if (getStorageMode() === "unconfigured-production") return;

  const db = await readLocalDb();
  db.reminderLogs.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    ...entry,
    sent_at: new Date().toISOString(),
  });
  db.reminderLogs = db.reminderLogs.slice(0, 100);
  await writeLocalDb(db);
}
