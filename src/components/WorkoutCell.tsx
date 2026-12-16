"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Dumbbell,
  Loader2,
  Moon,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import type { ExerciseEntry, Person, WorkoutLog, WorkoutStatus } from "@/lib/types";

interface WorkoutCellProps {
  person: Person;
  logDate: string;
  isToday: boolean;
  isSelected: boolean;
  log: WorkoutLog | undefined;
  isSaving: boolean;
  /** Exercises from this person's most recent earlier workout, for one-tap copy. */
  previousExercises?: ExerciseEntry[];
  /** Exercise names this person has logged before, for autocomplete. */
  knownExercises?: string[];
  onSave: (payload: {
    person: Person;
    log_date: string;
    status: WorkoutStatus;
    exercises: ExerciseEntry[];
    notes: string;
  }) => Promise<void>;
}

type TemplateExercise = Omit<ExerciseEntry, "id">;

/**
 * Quick-add templates, bodyweight first — that is how Preetam and Rahitya
 * actually train (push ups, sprints, holds, jogging). Gym splits stay below
 * for days they do use weights. Reps are free text, so holds ("50 sec"),
 * runs ("2 km") and sprints ("60 m") log in the same field as plain reps.
 */
const QUICK_TEMPLATE_GROUPS: Array<{
  group: string;
  templates: Array<{ label: string; exercises: TemplateExercise[] }>;
}> = [
  {
    group: "Bodyweight",
    templates: [
      {
        label: "BW Push",
        exercises: [
          { name: "Push Ups", sets: "3", reps: "12", weight: "" },
          { name: "Pike Push Ups", sets: "3", reps: "8", weight: "" },
          { name: "Diamond Push Ups", sets: "3", reps: "10", weight: "" },
          { name: "Wall Hold", sets: "2", reps: "50 sec", weight: "" },
          { name: "Plank", sets: "3", reps: "45 sec", weight: "" },
        ],
      },
      {
        label: "BW Legs",
        exercises: [
          { name: "Squats", sets: "3", reps: "15", weight: "" },
          { name: "Bulgarian Split Squat Hold", sets: "2", reps: "20 sec", weight: "" },
          { name: "Lunges", sets: "3", reps: "10", weight: "" },
          { name: "Calf Raises", sets: "3", reps: "20", weight: "" },
          { name: "Wall Sit", sets: "2", reps: "45 sec", weight: "" },
        ],
      },
      {
        label: "BW Full Body",
        exercises: [
          { name: "Push Ups", sets: "3", reps: "12", weight: "" },
          { name: "Squats", sets: "3", reps: "15", weight: "" },
          { name: "Bird Dog", sets: "3", reps: "10", weight: "" },
          { name: "Plank", sets: "3", reps: "45 sec", weight: "" },
          { name: "Frog Pose", sets: "1", reps: "45 sec", weight: "" },
        ],
      },
      {
        label: "Run / Athletic",
        exercises: [
          { name: "Jogging", sets: "1", reps: "2 km", weight: "" },
          { name: "Sprints", sets: "5", reps: "60 m", weight: "" },
          { name: "Skipping", sets: "3", reps: "1 min", weight: "" },
          { name: "Calf Raises", sets: "3", reps: "20", weight: "" },
        ],
      },
      {
        label: "Core / Holds",
        exercises: [
          { name: "Plank", sets: "3", reps: "60 sec", weight: "" },
          { name: "Wall Hold", sets: "2", reps: "50 sec", weight: "" },
          { name: "Bird Dog", sets: "3", reps: "10", weight: "" },
          { name: "Hollow Hold", sets: "3", reps: "30 sec", weight: "" },
        ],
      },
    ],
  },
  {
    group: "Gym",
    templates: [
  {
    label: "Push",
    exercises: [
      { name: "Bench Press", sets: "4", reps: "8", weight: "" },
      { name: "Incline DB Press", sets: "3", reps: "10", weight: "" },
      { name: "Shoulder Press", sets: "3", reps: "10", weight: "" },
      { name: "Lateral Raises", sets: "3", reps: "15", weight: "" },
      { name: "Tricep Pushdown", sets: "3", reps: "12", weight: "" },
    ],
  },
  {
    label: "Pull",
    exercises: [
      { name: "Deadlift", sets: "4", reps: "6", weight: "" },
      { name: "Pull-ups / Lat Pulldown", sets: "4", reps: "10", weight: "" },
      { name: "Barbell Row", sets: "3", reps: "10", weight: "" },
      { name: "Face Pulls", sets: "3", reps: "15", weight: "" },
      { name: "Bicep Curls", sets: "3", reps: "12", weight: "" },
    ],
  },
  {
    label: "Legs",
    exercises: [
      { name: "Squats", sets: "4", reps: "8", weight: "" },
      { name: "Romanian Deadlift", sets: "3", reps: "10", weight: "" },
      { name: "Leg Press", sets: "3", reps: "12", weight: "" },
      { name: "Lunges", sets: "3", reps: "10", weight: "" },
      { name: "Calf Raises", sets: "4", reps: "15", weight: "" },
    ],
  },
  {
    label: "Upper Body",
    exercises: [
      { name: "Bench Press", sets: "4", reps: "8", weight: "" },
      { name: "Barbell Row", sets: "4", reps: "10", weight: "" },
      { name: "Shoulder Press", sets: "3", reps: "10", weight: "" },
      { name: "Lat Pulldown", sets: "3", reps: "12", weight: "" },
      { name: "Bicep Curls", sets: "2", reps: "12", weight: "" },
      { name: "Tricep Pushdown", sets: "2", reps: "12", weight: "" },
    ],
  },
  {
    label: "Full Body",
    exercises: [
      { name: "Squats", sets: "4", reps: "8", weight: "" },
      { name: "Bench Press", sets: "4", reps: "8", weight: "" },
      { name: "Barbell Row", sets: "3", reps: "10", weight: "" },
      { name: "Romanian Deadlift", sets: "3", reps: "10", weight: "" },
      { name: "Plank", sets: "3", reps: "60 sec", weight: "" },
    ],
  },
  {
    label: "Cardio / Core",
    exercises: [
      { name: "Skipping / Run", sets: "1", reps: "20 min", weight: "" },
      { name: "Plank", sets: "3", reps: "60 sec", weight: "" },
      { name: "Hanging Leg Raises", sets: "3", reps: "12", weight: "" },
      { name: "Russian Twists", sets: "3", reps: "20", weight: "" },
    ],
  },
    ],
  },
];

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function draftKey(person: Person, logDate: string) {
  return `ascent180:draft:${person}:${logDate}`;
}

export function WorkoutCell({
  person,
  logDate,
  isToday,
  isSelected,
  log,
  isSaving,
  previousExercises = [],
  knownExercises = [],
  onSave,
}: WorkoutCellProps) {
  const isPreetam = person === "preetam";
  const label = isPreetam ? "Preetam" : "Rahitya";
  const datalistId = `exercises-${person}-${logDate}`;

  const serverStatus: WorkoutStatus = log?.status ?? "pending";
  const serverExercises: ExerciseEntry[] = log?.exercises ?? [];
  const serverNotes: string = log?.notes ?? "";

  const [manualExpanded, setManualExpanded] = useState<boolean | null>(null);
  const [exercises, setExercises] = useState<ExerciseEntry[]>(serverExercises);
  const [notes, setNotes] = useState(serverNotes);
  const [dirty, setDirty] = useState(false);
  const restoredDraftRef = useRef(false);

  const expanded = manualExpanded ?? (isToday || isSelected);

  // Restore an unsaved draft (refresh / app closed mid-typing) once on mount.
  useEffect(() => {
    if (restoredDraftRef.current) return;
    restoredDraftRef.current = true;
    try {
      const raw = window.localStorage.getItem(draftKey(person, logDate));
      if (!raw) return;
      const draft = JSON.parse(raw) as {
        exercises?: ExerciseEntry[];
        notes?: string;
      };
      const draftExercises = Array.isArray(draft.exercises) ? draft.exercises : [];
      const draftNotes = typeof draft.notes === "string" ? draft.notes : "";
      const differs =
        JSON.stringify(draftExercises) !== JSON.stringify(serverExercises) ||
        draftNotes !== serverNotes;
      if (differs && (draftExercises.length > 0 || draftNotes.trim())) {
        // localStorage is browser-only; restoring after mount keeps the
        // first client render identical to SSR (no hydration mismatch).
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setExercises(draftExercises);
        setNotes(draftNotes);
        setDirty(true);
      }
    } catch {
      // Corrupt draft — ignore it, server data wins.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Autosave the draft while editing; clear it once saved.
  useEffect(() => {
    try {
      if (dirty) {
        window.localStorage.setItem(
          draftKey(person, logDate),
          JSON.stringify({ exercises, notes }),
        );
      } else {
        window.localStorage.removeItem(draftKey(person, logDate));
      }
    } catch {
      // Storage full/blocked — drafting is best-effort only.
    }
  }, [dirty, exercises, notes, person, logDate]);

  const handleStatusToggle = async (nextStatus: WorkoutStatus) => {
    await onSave({
      person,
      log_date: logDate,
      status: nextStatus,
      exercises,
      notes,
    });
    setDirty(false);
  };

  const handleSaveDetails = async () => {
    await onSave({
      person,
      log_date: logDate,
      status: serverStatus,
      exercises,
      notes,
    });
    setDirty(false);
  };

  const addExerciseRow = () => {
    setExercises((prev) => [
      ...prev,
      { id: makeId(), name: "", sets: "", reps: "", weight: "" },
    ]);
    setDirty(true);
    setManualExpanded(true);
  };

  const applyTemplate = (template: TemplateExercise[]) => {
    setExercises((prev) => [
      ...prev,
      ...template.map((t) => ({ ...t, id: makeId() })),
    ]);
    setDirty(true);
    setManualExpanded(true);
  };

  const copyPrevious = () => {
    setExercises((prev) => [
      ...prev,
      ...previousExercises.map((ex) => ({ ...ex, id: makeId() })),
    ]);
    setDirty(true);
    setManualExpanded(true);
  };

  const updateExercise = (
    id: string,
    field: "name" | "sets" | "reps" | "weight",
    value: string,
  ) => {
    setExercises((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
    setDirty(true);
  };

  const removeExercise = (id: string) => {
    setExercises((prev) => prev.filter((item) => item.id !== id));
    setDirty(true);
  };

  const isDone = serverStatus === "done";
  const isRest = serverStatus === "rest";

  return (
    <div
      className={`overflow-hidden rounded-xl border bg-[#0e1b16]/85 text-emerald-50 shadow-md backdrop-blur-sm ${
        isPreetam ? "border-amber-400/35" : "border-sky-400/35"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#274035] bg-[#0a1410]/90 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleStatusToggle(isDone ? "pending" : "done")}
            aria-label={`Mark ${label}'s workout on ${logDate} as ${isDone ? "pending" : "done"}`}
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-all cursor-pointer disabled:opacity-60 ${
              isDone
                ? isPreetam
                  ? "border-amber-300 bg-amber-400 text-slate-950"
                  : "border-sky-300 bg-sky-400 text-slate-950"
                : "border-[#4b6e5e] bg-[#0d1914] text-transparent hover:border-emerald-300"
            }`}
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-300" />
            ) : (
              <Check className="h-4 w-4 stroke-[3]" />
            )}
          </button>

          <span
            className={`text-sm font-bold tracking-tight ${
              isPreetam ? "text-amber-200" : "text-sky-200"
            }`}
            style={{ fontFamily: "var(--font-display)" }}
          >
            {label}
          </span>

          {isDone && (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                isPreetam
                  ? "bg-amber-400/20 text-amber-200"
                  : "bg-sky-400/20 text-sky-200"
              }`}
            >
              Climbed +1
            </span>
          )}
          {isRest && (
            <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-200">
              Rest Camp
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleStatusToggle(isRest ? "pending" : "rest")}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              isRest
                ? "border-emerald-400/60 bg-emerald-500/25 text-emerald-100"
                : "border-[#324e41] bg-[#13241d] text-emerald-100/80 hover:border-[#4b7260]"
            }`}
            title="Rest Day keeps your streak alive"
          >
            <Moon className="h-3 w-3" />
            <span>Rest</span>
          </button>

          <button
            type="button"
            onClick={() => setManualExpanded(!expanded)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#324e41] bg-[#13241d] px-2 py-1 text-[11px] font-semibold text-emerald-100/80 hover:border-[#4b7260] cursor-pointer"
          >
            <span>{expanded ? "Hide" : "Open"}</span>
            {expanded ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>
        </div>
      </div>

      <div className="p-3.5">
        {!expanded && (
          <button
            type="button"
            onClick={() => setManualExpanded(true)}
            className="block w-full text-left cursor-pointer"
          >
            {exercises.length > 0 || notes.trim() ? (
              <div className="space-y-1.5">
                {exercises.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {exercises.map((ex) => (
                      <span
                        key={ex.id}
                        className="inline-flex items-center gap-1 rounded-md border border-[#2c463a] bg-[#0a1410] px-2 py-0.5 text-xs font-medium text-emerald-50"
                      >
                        <Dumbbell className="h-3 w-3 text-emerald-300/70" />
                        <span>{ex.name || "Exercise"}</span>
                        {(ex.sets || ex.reps || ex.weight) && (
                          <span className="font-mono text-[11px] text-amber-300">
                            {ex.weight ? `${ex.weight}kg · ` : ""}
                            {ex.sets || "?"}×{ex.reps || "?"}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                )}
                {notes.trim() && (
                  <p className="line-clamp-2 text-xs text-emerald-100/70">{notes}</p>
                )}
              </div>
            ) : (
              <p className="text-xs font-medium text-emerald-100/55 hover:text-emerald-100">
                + Log exercises — reps, holds (50 sec), distance (2 km) &amp; notes
              </p>
            )}
          </button>
        )}

        {expanded && (
          <div className="space-y-3">
            {exercises.length === 0 ? (
              <div className="space-y-1.5">
                {previousExercises.length > 0 && (
                  <button
                    type="button"
                    onClick={copyPrevious}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/25 cursor-pointer"
                  >
                    <Copy className="h-3 w-3" /> Copy last workout
                  </button>
                )}
                {QUICK_TEMPLATE_GROUPS.map(({ group, templates }) => (
                  <div key={group} className="flex flex-wrap items-center gap-1.5">
                    <span className="w-20 shrink-0 text-[11px] font-semibold text-emerald-100/65">
                      {group}:
                    </span>
                    {templates.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => applyTemplate(tpl.exercises)}
                        className="rounded-lg border border-[#324e41] bg-[#0b1511] px-2.5 py-1 text-[11px] font-semibold text-emerald-100 hover:border-[#4b7260] cursor-pointer"
                      >
                        + {tpl.label}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-[#2c463a] bg-[#0a1410]">
                <div className="grid grid-cols-[1fr_52px_58px_62px_28px] gap-1.5 border-b border-[#253c31] bg-[#07100c] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-100/60">
                  <span>Exercise</span>
                  <span className="text-center">Sets</span>
                  <span className="text-center">Reps</span>
                  <span className="text-center">Kg</span>
                  <span />
                </div>
                <div className="divide-y divide-[#1a2c24] p-1.5 space-y-1">
                  {exercises.map((ex) => (
                    <div
                      key={ex.id}
                      className="grid grid-cols-[1fr_52px_58px_62px_28px] items-center gap-1.5 pt-1 first:pt-0"
                    >
                      <input
                        type="text"
                        value={ex.name}
                        list={datalistId}
                        onChange={(e) => updateExercise(ex.id, "name", e.target.value)}
                        placeholder="e.g. Squats"
                        className="w-full rounded border border-[#2a4338] bg-[#12221c] px-2 py-1 text-xs text-white placeholder:text-emerald-100/35 focus:border-emerald-400 focus:outline-none"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        value={ex.sets}
                        onChange={(e) => updateExercise(ex.id, "sets", e.target.value)}
                        placeholder="4"
                        className="w-full rounded border border-[#2a4338] bg-[#12221c] px-1.5 py-1 text-center font-mono text-xs font-bold text-white placeholder:text-emerald-100/35 focus:border-emerald-400 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={ex.reps}
                        onChange={(e) => updateExercise(ex.id, "reps", e.target.value)}
                        placeholder="10"
                        className="w-full rounded border border-[#2a4338] bg-[#12221c] px-1.5 py-1 text-center font-mono text-xs font-bold text-white placeholder:text-emerald-100/35 focus:border-emerald-400 focus:outline-none"
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        value={ex.weight ?? ""}
                        onChange={(e) => updateExercise(ex.id, "weight", e.target.value)}
                        placeholder="60"
                        aria-label="Weight in kg"
                        className="w-full rounded border border-[#2a4338] bg-[#12221c] px-1.5 py-1 text-center font-mono text-xs font-bold text-white placeholder:text-emerald-100/35 focus:border-emerald-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeExercise(ex.id)}
                        aria-label="Remove exercise"
                        className="flex h-7 w-7 items-center justify-center rounded text-emerald-100/50 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                {knownExercises.length > 0 && (
                  <datalist id={datalistId}>
                    {knownExercises.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={addExerciseRow}
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#385849] px-2.5 py-1 text-xs font-semibold text-emerald-100/80 hover:border-emerald-400 hover:text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Exercise</span>
              </button>
              {exercises.length > 0 && previousExercises.length > 0 && (
                <button
                  type="button"
                  onClick={copyPrevious}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#385849] px-2.5 py-1 text-xs font-semibold text-emerald-100/80 hover:border-emerald-400 hover:text-white cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy last workout</span>
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-emerald-100/60">
                Workout Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setDirty(true);
                }}
                placeholder={`Notes for ${label} (feeling, personal bests, soreness...)`}
                className="w-full resize-y rounded-lg border border-[#2a4338] bg-[#0a1410] px-2.5 py-1.5 text-xs text-emerald-50 placeholder:text-emerald-100/35 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] text-emerald-100/60">
                {dirty ? "Unsaved edits (draft auto-saved)" : "Synced"}
              </span>
              <button
                type="button"
                disabled={!dirty || isSaving}
                onClick={handleSaveDetails}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer disabled:cursor-default disabled:opacity-40 ${
                  isPreetam
                    ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
                    : "bg-sky-400 text-slate-950 hover:bg-sky-300"
                }`}
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                <span>{dirty ? "Save Log" : "Saved"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
