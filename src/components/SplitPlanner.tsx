"use client";

import { useEffect, useState } from "react";
import { CalendarRange } from "lucide-react";
import type { Person } from "@/lib/types";

/**
 * Weekly split planner: assign a workout focus to each weekday per person.
 * Stored in localStorage (per device) — it's a planning aid, not synced data.
 * Shows "Today: Push" so opening the app answers "what am I training?".
 */

const OPTIONS = [
  "Rest",
  "Push",
  "Pull",
  "Legs",
  "Upper Body",
  "Lower Body",
  "Full Body",
  "Arms",
  "Cardio / Core",
  "Sports",
] as const;

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

type Split = Record<Person, string[]>;

const DEFAULT_SPLIT: Split = {
  preetam: ["Push", "Pull", "Legs", "Rest", "Upper Body", "Lower Body", "Rest"],
  rahitya: ["Push", "Pull", "Legs", "Rest", "Upper Body", "Lower Body", "Rest"],
};

const KEY = "ascent180:split";

function loadSplit(): Split {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SPLIT;
    const parsed = JSON.parse(raw) as Partial<Split>;
    return {
      preetam:
        Array.isArray(parsed.preetam) && parsed.preetam.length === 7
          ? parsed.preetam
          : DEFAULT_SPLIT.preetam,
      rahitya:
        Array.isArray(parsed.rahitya) && parsed.rahitya.length === 7
          ? parsed.rahitya
          : DEFAULT_SPLIT.rahitya,
    };
  } catch {
    return DEFAULT_SPLIT;
  }
}

/** Monday-first index for an ISO date. */
function dayIndex(isoDate: string): number {
  const dow = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  return (dow + 6) % 7;
}

export function SplitPlanner({ today }: { today: string }) {
  const [split, setSplit] = useState<Split>(DEFAULT_SPLIT);
  const [person, setPerson] = useState<Person>("preetam");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // localStorage is browser-only; load after mount for hydration safety.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSplit(loadSplit());
    setLoaded(true);
  }, []);

  const update = (dayIdx: number, value: string) => {
    setSplit((prev) => {
      const next: Split = {
        ...prev,
        [person]: prev[person].map((v, i) => (i === dayIdx ? value : v)),
      };
      try {
        window.localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // Best effort.
      }
      return next;
    });
  };

  const todayIdx = dayIndex(today);
  const isPreetam = person === "preetam";

  return (
    <section
      aria-label="Weekly split planner"
      className="rounded-2xl border border-[#345143]/75 bg-[#0f1d18]/80 p-4 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#274035] pb-3">
        <div className="flex items-center gap-2">
          <CalendarRange className="h-4 w-4 text-emerald-300" />
          <h3
            className="text-sm font-bold tracking-wide text-white"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Weekly Split
          </h3>
          <span className="text-[11px] text-emerald-100/55">
            {loaded
              ? `Today: Preetam — ${split.preetam[todayIdx]} · Rahitya — ${split.rahitya[todayIdx]}`
              : "Plan your training week"}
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

      <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
        {DAYS.map((day, idx) => {
          const isToday = idx === todayIdx;
          const value = split[person][idx];
          return (
            <div
              key={day}
              className={`rounded-xl border p-2 text-center ${
                isToday
                  ? isPreetam
                    ? "border-amber-400/60 bg-amber-500/10"
                    : "border-sky-400/60 bg-sky-500/10"
                  : "border-[#2a4338] bg-[#0d1915]/60"
              }`}
            >
              <div
                className={`text-[10px] font-extrabold uppercase tracking-wider ${
                  isToday ? "text-white" : "text-emerald-100/55"
                }`}
              >
                {day}
                {isToday ? " ·" : ""}
              </div>
              <select
                value={value}
                onChange={(e) => update(idx, e.target.value)}
                aria-label={`${person} ${day} workout`}
                className="mt-1.5 w-full cursor-pointer rounded-lg border border-[#2a4338] bg-[#0a1410] px-1 py-1.5 text-center text-[11px] font-semibold text-emerald-50 focus:border-emerald-400 focus:outline-none"
              >
                {OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-emerald-100/50">
        Saved on this device. Match your quick-add templates to the split and
        logging a session takes two taps.
      </p>
    </section>
  );
}
