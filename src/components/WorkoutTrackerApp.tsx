"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownUp,
  ArrowUp,
  CalendarPlus,
  Cloud,
  CloudOff,
  HardDrive,
  Loader2,
} from "lucide-react";
import { diffDays, enumerateDates, formatReadableDate } from "@/lib/dates";
import {
  dequeueSave,
  enqueueSave,
  isNetworkError,
  readQueue,
} from "@/lib/offline-queue";
import { playGameSfx } from "@/lib/sfx";
import type {
  ExerciseEntry,
  Person,
  TrackerPayload,
  TrackerSettings,
  WorkoutLog,
  WorkoutStatus,
} from "@/lib/types";
import { AchievementsSection } from "./AchievementsSection";
import { AmbushSection } from "./AmbushSection";
import { ExpeditionCalendar } from "./ExpeditionCalendar";
import { InstallPrompt } from "./InstallPrompt";
import { MountainArena } from "./MountainArena";
import { SettingsModal } from "./SettingsModal";
import { SplitPlanner } from "./SplitPlanner";
import { StatsSection } from "./StatsSection";
import { TrainerModal } from "./TrainerModal";
import { WorkoutCell } from "./WorkoutCell";

export function WorkoutTrackerApp() {
  const [data, setData] = useState<TrackerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [sortDesc, setSortDesc] = useState(true);
  const [mobileFilter, setMobileFilter] = useState<"both" | Person>("both");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [customDates, setCustomDates] = useState<string[]>([]);
  const [customDateInput, setCustomDateInput] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [coachPerson, setCoachPerson] = useState<Person | null>(null);
  const [hudFadeOpacity, setHudFadeOpacity] = useState(1);
  const [queuedCount, setQueuedCount] = useState(0);

  const scrollProgressRef = useRef(0);
  const logsSectionRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const fetchTracker = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch("/api/tracker", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load tracker");
      setData(json as TrackerPayload);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tracker");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const res = await fetch("/api/tracker", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load tracker");
        if (active) {
          setData(json as TrackerPayload);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load tracker");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void loadInitial();

    const onFocus = () => {
      void fetchTracker(true);
    };
    const onScroll = () => {
      const vh = Math.max(400, window.innerHeight * 0.82);
      const p = Math.max(0, Math.min(1, window.scrollY / vh));
      scrollProgressRef.current = p;
      setHudFadeOpacity(Math.max(0, 1 - p * 1.45));
    };

    window.addEventListener("focus", onFocus);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("scroll", onScroll);
    };
  }, [fetchTracker]);

  const handleSaveLog = async (payload: {
    person: Person;
    log_date: string;
    status: WorkoutStatus;
    exercises: ExerciseEntry[];
    notes: string;
  }) => {
    const key = `${payload.person}:${payload.log_date}`;
    setSavingKey(key);
    try {
      const res = await fetch("/api/logs", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save log");

      const savedLog = json.log as WorkoutLog;
      if (savedLog.status === "done") {
        playGameSfx("climb", sfxEnabled);
      }

      setData((prev) => {
        if (!prev) return prev;
        const filtered = prev.logs.filter(
          (l) => !(l.person === savedLog.person && l.log_date === savedLog.log_date),
        );
        return {
          ...prev,
          logs: [savedLog, ...filtered],
          stats: json.stats ?? prev.stats,
        };
      });
      setError(null);
    } catch (err) {
      if (isNetworkError(err)) {
        // Offline: park the save, show it locally, replay on reconnect.
        const queue = enqueueSave(payload);
        setQueuedCount(queue.length);
        const optimistic: WorkoutLog = {
          person: payload.person,
          log_date: payload.log_date,
          status: payload.status,
          exercises: payload.exercises,
          notes: payload.notes,
          completed_at:
            payload.status === "done" ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        };
        setData((prev) => {
          if (!prev) return prev;
          const filtered = prev.logs.filter(
            (l) =>
              !(l.person === payload.person && l.log_date === payload.log_date),
          );
          return { ...prev, logs: [optimistic, ...filtered] };
        });
        if (payload.status === "done") playGameSfx("climb", sfxEnabled);
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to save workout log");
      throw err;
    } finally {
      setSavingKey(null);
    }
  };

  // Replay queued offline saves whenever connectivity returns.
  const flushQueue = useCallback(async () => {
    const queue = readQueue();
    setQueuedCount(queue.length);
    if (queue.length === 0 || !navigator.onLine) return;
    let flushed = 0;
    for (const item of queue) {
      try {
        const res = await fetch("/api/logs", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            person: item.person,
            log_date: item.log_date,
            status: item.status,
            exercises: item.exercises,
            notes: item.notes,
          }),
        });
        if (!res.ok) break;
        dequeueSave(item.person, item.log_date);
        flushed += 1;
      } catch {
        break;
      }
    }
    setQueuedCount(readQueue().length);
    if (flushed > 0) void fetchTracker(true);
  }, [fetchTracker]);

  useEffect(() => {
    // Syncs the queued-save count from localStorage on mount and replays
    // the queue; browser-only state, so it must run after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void flushQueue();
    const onOnline = () => void flushQueue();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [flushQueue]);

  const handleQuickStatus = async (person: Person, status: WorkoutStatus) => {
    if (!data) return;
    const existing = data.logs.find(
      (l) => l.person === person && l.log_date === data.today,
    );
    await handleSaveLog({
      person,
      log_date: data.today,
      status,
      exercises: existing?.exercises ?? [],
      notes: existing?.notes ?? "",
    });
  };

  const handleResolveEncounter = async (
    id: string,
    status: "defeated" | "failed",
  ) => {
    const res = await fetch("/api/encounters", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Failed to resolve encounter");
    if (status === "defeated") playGameSfx("defeat", sfxEnabled);
    else playGameSfx("knockback", sfxEnabled);
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        encounters: prev.encounters.map((e) =>
          e.id === json.encounter.id ? json.encounter : e,
        ),
        stats: json.stats ?? prev.stats,
      };
    });
  };

  const handleSummonEncounter = async (person: Person) => {
    const res = await fetch("/api/encounters", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ person }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Failed to summon challenge");
    playGameSfx("summon", sfxEnabled);
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        encounters: [json.encounter, ...prev.encounters],
        stats: json.stats ?? prev.stats,
      };
    });
  };

  const handleSaveSettings = async (
    patch: Partial<Omit<TrackerSettings, "id" | "updated_at">>,
  ) => {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Failed to save settings");

    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        settings: json.settings,
        today: json.today ?? prev.today,
        currentTimeInZone: json.currentTimeInZone ?? prev.currentTimeInZone,
        stats: json.stats ?? prev.stats,
        capabilities: json.capabilities ?? prev.capabilities,
      };
    });
  };

  const allDates = useMemo(() => {
    if (!data) return [];
    const set = new Set<string>();
    const effectiveStart =
      data.settings.start_date <= data.today ? data.settings.start_date : data.today;
    for (const d of enumerateDates(effectiveStart, data.today)) set.add(d);
    for (const log of data.logs) set.add(log.log_date);
    for (const d of customDates) set.add(d);
    if (selectedDate) set.add(selectedDate);
    const list = Array.from(set).sort();
    return sortDesc ? list.reverse() : list;
  }, [data, customDates, selectedDate, sortDesc]);

  const logsByKey = useMemo(() => {
    const map = new Map<string, WorkoutLog>();
    if (!data) return map;
    for (const log of data.logs) map.set(`${log.person}:${log.log_date}`, log);
    return map;
  }, [data]);

  // Exercise names each person has used before (autocomplete) and their
  // most recent workout before a given date (one-tap copy).
  const knownExercisesByPerson = useMemo(() => {
    const result: Record<Person, string[]> = { preetam: [], rahitya: [] };
    if (!data) return result;
    for (const person of ["preetam", "rahitya"] as const) {
      const names = new Set<string>();
      for (const log of data.logs) {
        if (log.person !== person) continue;
        for (const ex of log.exercises) {
          if (ex.name.trim()) names.add(ex.name.trim());
        }
      }
      result[person] = Array.from(names).sort((a, b) => a.localeCompare(b));
    }
    return result;
  }, [data]);

  const previousExercisesFor = useCallback(
    (person: Person, isoDate: string) => {
      if (!data) return [];
      const earlier = data.logs
        .filter(
          (l) =>
            l.person === person &&
            l.log_date < isoDate &&
            l.exercises.length > 0,
        )
        .sort((a, b) => b.log_date.localeCompare(a.log_date));
      return earlier[0]?.exercises ?? [];
    },
    [data],
  );

  const jumpToDate = (isoDate: string) => {
    setSelectedDate(isoDate);
    setTimeout(() => {
      const el = rowRefs.current[isoDate];
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  const handleAddCustomDate = () => {
    if (!customDateInput) return;
    setCustomDates((prev) =>
      prev.includes(customDateInput) ? prev : [...prev, customDateInput],
    );
    jumpToDate(customDateInput);
    setCustomDateInput("");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b1512]">
        <div className="flex items-center gap-3 text-emerald-100">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
          <span className="text-sm font-semibold">Loading 3D Ascent 180 world...</span>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b1512] p-6">
        <div className="max-w-md rounded-2xl border border-rose-500/40 bg-[#1a131c] p-6 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-rose-400" />
          <h2 className="mt-3 text-lg font-bold text-white">Could not load expedition</h2>
          <p className="mt-1 text-sm text-rose-200">{error || "Unknown error"}</p>
          <button
            type="button"
            onClick={() => fetchTracker()}
            className="mt-4 rounded-lg border border-[#345143] bg-[#13241d] px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen pb-16">
      {/* 1. Fixed Full-Screen 3D World + Scroll-Driven Forest Flythrough */}
      <MountainArena
        stats={data.stats}
        today={data.today}
        currentTimeInZone={data.currentTimeInZone}
        savingKey={savingKey}
        sfxEnabled={sfxEnabled}
        refreshing={refreshing}
        scrollProgressRef={scrollProgressRef}
        hudFadeOpacity={hudFadeOpacity}
        onToggleSfx={() => setSfxEnabled((v) => !v)}
        onRefresh={() => fetchTracker()}
        onOpenSettings={() => setSettingsOpen(true)}
        onQuickStatus={handleQuickStatus}
        onOpenCoach={(p) => setCoachPerson(p)}
        onScrollToLogs={() =>
          logsSectionRef.current?.scrollIntoView({ behavior: "smooth" })
        }
      />

      {/* 2. Seamless Below-the-Fold Forest Base Camp Logs floating over the live 3D forest */}
      <main
        ref={logsSectionRef}
        className="pointer-events-none relative z-10 mx-auto max-w-7xl space-y-6 px-4 pt-4 sm:px-6"
      >
        <div className="pointer-events-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2f493d]/80 bg-[#0f1d18]/78 px-4 py-2.5 text-xs backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              {data.storageMode === "supabase" ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
                  <Cloud className="h-3.5 w-3.5" /> Cloud Synced
                </span>
              ) : data.storageMode === "local-file" ? (
                <span className="inline-flex items-center gap-1.5 text-sky-300 font-semibold">
                  <HardDrive className="h-3.5 w-3.5" /> Local Dev Storage
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" /> Connect Supabase in Vercel
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-bold cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              <span>Summit View</span>
            </button>
          </div>

          <InstallPrompt />

          {queuedCount > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-950/50 px-4 py-3 text-xs text-amber-200 backdrop-blur-md">
              <CloudOff className="h-4 w-4 shrink-0" />
              <span>
                You&apos;re offline — {queuedCount} save{queuedCount === 1 ? "" : "s"}{" "}
                queued on this device and will sync automatically when
                you&apos;re back online. Altitude updates after sync.
              </span>
            </div>
          )}

          {error && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200 backdrop-blur-md">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <ExpeditionCalendar
            logs={data.logs}
            encounters={data.encounters}
            today={data.today}
            startDate={data.settings.start_date}
            selectedDate={selectedDate}
            onSelectDate={jumpToDate}
          />

          <AmbushSection
            encounters={data.encounters}
            today={data.today}
            onResolve={handleResolveEncounter}
            onSummon={handleSummonEncounter}
          />

          <StatsSection
            logs={data.logs}
            stats={data.stats}
            startDate={data.settings.start_date}
            today={data.today}
            onSelectDate={jumpToDate}
          />

          <AchievementsSection
            logs={data.logs}
            stats={data.stats}
            encounters={data.encounters}
            startDate={data.settings.start_date}
            today={data.today}
          />

          <SplitPlanner today={data.today} />

          <section aria-label="Daily Field Log Sheet" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2
                  className="text-base font-bold tracking-wide text-white"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  Daily Expedition Logs
                </h2>
                <span className="rounded-lg border border-[#2f493d] bg-[#0f1d18]/80 px-2.5 py-0.5 font-mono text-xs text-emerald-100/80 backdrop-blur-md">
                  {allDates.length} {allDates.length === 1 ? "day" : "days"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-[#2f493d] bg-[#0f1d18]/80 p-0.5 backdrop-blur-md lg:hidden">
                  {(["both", "preetam", "rahitya"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setMobileFilter(mode)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold capitalize cursor-pointer ${
                        mobileFilter === mode
                          ? "bg-emerald-500/25 text-white"
                          : "text-emerald-100/70 hover:text-white"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 rounded-xl border border-[#2f493d] bg-[#0f1d18]/80 px-2.5 py-1 backdrop-blur-md">
                  <CalendarPlus className="h-3.5 w-3.5 text-emerald-200/70" />
                  <input
                    type="date"
                    value={customDateInput}
                    onChange={(e) => setCustomDateInput(e.target.value)}
                    className="bg-transparent text-xs text-emerald-50 focus:outline-none"
                    aria-label="Open or add custom date"
                  />
                  {customDateInput && (
                    <button
                      type="button"
                      onClick={handleAddCustomDate}
                      className="rounded bg-emerald-400 px-2 py-0.5 text-[11px] font-bold text-slate-950 cursor-pointer"
                    >
                      Open
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSortDesc((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#2f493d] bg-[#0f1d18]/80 px-3 py-1.5 text-xs font-semibold text-emerald-100 backdrop-blur-md hover:border-[#4b7260] cursor-pointer"
                >
                  <ArrowDownUp className="h-3.5 w-3.5" />
                  <span>{sortDesc ? "Newest First" : "Oldest First"}</span>
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {allDates.map((isoDate) => {
                const readable = formatReadableDate(isoDate);
                const isToday = isoDate === data.today;
                const isSelected = isoDate === selectedDate;
                const dayNumber = diffDays(data.settings.start_date, isoDate) + 1;

                const preetamLog = logsByKey.get(`preetam:${isoDate}`);
                const rahityaLog = logsByKey.get(`rahitya:${isoDate}`);

                return (
                  <div
                    key={isoDate}
                    ref={(el) => {
                      rowRefs.current[isoDate] = el;
                    }}
                    className={`rounded-2xl border p-3 sm:p-4 backdrop-blur-md transition-all ${
                      isToday
                        ? "border-amber-400/50 bg-[#0f1f19]/82 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
                        : isSelected
                          ? "border-emerald-400/60 bg-[#0f1f19]/82"
                          : "border-[#2f493d]/70 bg-[#0d1915]/76"
                    }`}
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#253c31] pb-2.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className="text-sm font-bold text-white"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {readable.weekday}, {readable.shortDate}
                        </span>
                        <span className="font-mono text-xs text-emerald-100/60">
                          {isoDate}
                        </span>
                        {dayNumber >= 1 && (
                          <span className="rounded border border-[#345143] bg-[#13261f] px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-100">
                            Day {dayNumber}
                          </span>
                        )}
                        {isToday && (
                          <span className="rounded bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
                            Today
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-emerald-100/65">
                        <span>
                          Preetam:{" "}
                          <strong className="text-amber-200 capitalize">
                            {preetamLog?.status ?? "pending"}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          Rahitya:{" "}
                          <strong className="text-sky-200 capitalize">
                            {rahityaLog?.status ?? "pending"}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4">
                      {(mobileFilter === "both" || mobileFilter === "preetam") && (
                        <WorkoutCell
                          key={`preetam:${isoDate}:${preetamLog?.updated_at ?? "empty"}`}
                          person="preetam"
                          logDate={isoDate}
                          isToday={isToday}
                          isSelected={isSelected}
                          log={preetamLog}
                          isSaving={savingKey === `preetam:${isoDate}`}
                          previousExercises={previousExercisesFor("preetam", isoDate)}
                          knownExercises={knownExercisesByPerson.preetam}
                          onSave={handleSaveLog}
                        />
                      )}

                      {(mobileFilter === "both" || mobileFilter === "rahitya") && (
                        <WorkoutCell
                          key={`rahitya:${isoDate}:${rahityaLog?.updated_at ?? "empty"}`}
                          person="rahitya"
                          logDate={isoDate}
                          isToday={isToday}
                          isSelected={isSelected}
                          log={rahityaLog}
                          isSaving={savingKey === `rahitya:${isoDate}`}
                          previousExercises={previousExercisesFor("rahitya", isoDate)}
                          knownExercises={knownExercisesByPerson.rahitya}
                          onSave={handleSaveLog}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      {settingsOpen && (
        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={data.settings}
          capabilities={data.capabilities}
          recentReminders={data.recentReminders}
          onSaveSettings={handleSaveSettings}
          onRefresh={() => fetchTracker(true)}
        />
      )}

      <TrainerModal
        person={coachPerson}
        onClose={() => setCoachPerson(null)}
        goal={
          coachPerson === "preetam"
            ? data.settings.preetam_goal
            : data.settings.rahitya_goal
        }
        stats={coachPerson ? data.stats[coachPerson] : null}
      />
    </div>
  );
}
