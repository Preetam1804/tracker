"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  Swords,
} from "lucide-react";
import { addDays } from "@/lib/dates";
import type { EnemyEncounter, WorkoutLog, WorkoutStatus } from "@/lib/types";

interface ExpeditionCalendarProps {
  logs: WorkoutLog[];
  encounters: EnemyEncounter[];
  today: string;
  startDate: string;
  selectedDate: string | null;
  onSelectDate: (isoDate: string) => void;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function tileStatus(status: WorkoutStatus | undefined, person: "preetam" | "rahitya") {
  if (status === "done") return person === "preetam" ? "bg-amber-400" : "bg-sky-400";
  if (status === "rest") return "bg-emerald-400/80";
  return "bg-[#253a31]";
}

export function ExpeditionCalendar({
  logs,
  encounters,
  today,
  startDate,
  selectedDate,
  onSelectDate,
}: ExpeditionCalendarProps) {
  const [viewMode, setViewMode] = useState<"trail" | "month">("trail");
  const [monthCursor, setMonthCursor] = useState(() => today.slice(0, 7));

  const logMap = useMemo(() => {
    const map = new Map<string, { preetam?: WorkoutStatus; rahitya?: WorkoutStatus }>();
    for (const log of logs) {
      const entry = map.get(log.log_date) ?? {};
      entry[log.person] = log.status;
      map.set(log.log_date, entry);
    }
    return map;
  }, [logs]);

  // Enemy ambush outcome per date: failed beats active beats defeated,
  // so a knock-back day is always visible at a glance.
  const encounterByDate = useMemo(() => {
    const map = new Map<string, "defeated" | "active" | "failed">();
    const rank = { defeated: 0, active: 1, failed: 2 } as const;
    for (const enc of encounters) {
      const current = map.get(enc.encounter_date);
      if (!current || rank[enc.status] > rank[current]) {
        map.set(enc.encounter_date, enc.status);
      }
    }
    return map;
  }, [encounters]);

  const trailNodes = useMemo(() => {
    const nodes: Array<{ iso: string; dayNumber: number }> = [];
    const baseStart = startDate <= today ? startDate : today;
    for (let offset = 0; offset < 10; offset += 1) {
      const iso = addDays(baseStart, offset);
      nodes.push({ iso, dayNumber: offset + 1 });
    }
    if (today > nodes[nodes.length - 1].iso) {
      const shifted: Array<{ iso: string; dayNumber: number }> = [];
      for (let i = -8; i <= 1; i += 1) {
        const iso = addDays(today, i);
        const dayNum =
          Math.round(
            (new Date(`${iso}T00:00:00Z`).getTime() -
              new Date(`${baseStart}T00:00:00Z`).getTime()) /
              86_400_000,
          ) + 1;
        if (dayNum >= 1) shifted.push({ iso, dayNumber: dayNum });
      }
      return shifted;
    }
    return nodes;
  }, [startDate, today]);

  const { label, cells } = useMemo(() => {
    const [yStr, mStr] = monthCursor.split("-");
    const year = Number(yStr);
    const monthIndex = Number(mStr) - 1;
    const firstDay = new Date(Date.UTC(year, monthIndex, 1));
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const startOffset = (firstDay.getUTCDay() + 6) % 7;

    const list: Array<{ iso: string | null; dayNum?: number }> = [];
    for (let i = 0; i < startOffset; i += 1) list.push({ iso: null });
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      list.push({ iso, dayNum: day });
    }
    return {
      label: firstDay.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
      cells: list,
    };
  }, [monthCursor]);

  const shiftMonth = (delta: number) => {
    const [yStr, mStr] = monthCursor.split("-");
    const dt = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + delta, 1));
    setMonthCursor(dt.toISOString().slice(0, 7));
  };

  return (
    <section className="rounded-2xl border border-[#345143]/75 bg-[#0f1d18]/80 p-4 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#274035] pb-3">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-emerald-300" />
          <h3
            className="text-sm font-bold tracking-wide text-white"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Expedition Trail Calendar
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 text-[11px] text-emerald-100/80">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Preetam
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" /> Rahitya
            </span>
            <span className="inline-flex items-center gap-1">
              <Flame className="h-3 w-3 text-emerald-300" /> Rest
            </span>
            <span className="inline-flex items-center gap-1">
              <Swords className="h-3 w-3 text-rose-300" /> Ambush
            </span>
          </div>

          <div className="inline-flex rounded-xl border border-[#2c463a] bg-[#0a1410]/85 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("trail")}
              className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                viewMode === "trail"
                  ? "bg-emerald-500/25 text-white"
                  : "text-emerald-100/70 hover:text-white"
              }`}
            >
              Trail Strip
            </button>
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                viewMode === "month"
                  ? "bg-emerald-500/25 text-white"
                  : "text-emerald-100/70 hover:text-white"
              }`}
            >
              <CalendarDays className="h-3 w-3" />
              Month Grid
            </button>
          </div>
        </div>
      </div>

      {viewMode === "trail" ? (
        <div className="mt-4 overflow-x-auto pb-1">
          <div className="relative flex min-w-[640px] items-center justify-between px-2">
            <div className="pointer-events-none absolute left-6 right-6 top-1/2 h-1 -translate-y-1/2 rounded-full bg-[#243a30]" />

            {trailNodes.map((node) => {
              const entry = logMap.get(node.iso);
              const isToday = node.iso === today;
              const isSelected = node.iso === selectedDate;
              const anyDone = entry?.preetam === "done" || entry?.rahitya === "done";
              const anyRest = entry?.preetam === "rest" || entry?.rahitya === "rest";

              return (
                <button
                  key={node.iso}
                  type="button"
                  onClick={() => onSelectDate(node.iso)}
                  className="group relative z-10 flex flex-col items-center gap-1.5 cursor-pointer"
                >
                  <span
                    className={`font-mono text-[10px] font-bold uppercase ${
                      isToday ? "text-amber-300" : "text-emerald-100/65"
                    }`}
                  >
                    Day {node.dayNumber}
                  </span>

                  <div
                    className={`relative flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all ${
                      isSelected
                        ? "border-emerald-300 bg-emerald-400 text-slate-950 scale-110 shadow-[0_0_16px_rgba(52,211,153,0.45)]"
                        : isToday
                          ? "border-amber-400 bg-[#172b24] text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.3)]"
                          : anyDone
                            ? "border-[#4b7260] bg-[#162922] text-emerald-300"
                            : anyRest
                              ? "border-emerald-500/50 bg-[#132620] text-emerald-300"
                              : "border-[#2a4338] bg-[#0b1612] text-[#557566] group-hover:border-[#4b7260]"
                    }`}
                  >
                    {anyRest ? (
                      <Flame className="h-4 w-4" />
                    ) : anyDone ? (
                      <Check className="h-4 w-4 stroke-[2.5]" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-current" />
                    )}
                    {encounterByDate.has(node.iso) && (
                      <span
                        title={`Enemy ambush: ${encounterByDate.get(node.iso)}`}
                        className={`absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border ${
                          encounterByDate.get(node.iso) === "failed"
                            ? "border-rose-400/70 bg-rose-950 text-rose-300"
                            : encounterByDate.get(node.iso) === "defeated"
                              ? "border-emerald-400/70 bg-emerald-950 text-emerald-300"
                              : "border-amber-400/70 bg-amber-950 text-amber-300"
                        }`}
                      >
                        <Swords className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <span className={`h-1.5 w-2.5 rounded-full ${tileStatus(entry?.preetam, "preetam")}`} />
                    <span className={`h-1.5 w-2.5 rounded-full ${tileStatus(entry?.rahitya, "rahitya")}`} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <div className="mb-2 flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="rounded-lg border border-[#2c463a] bg-[#0a1410] p-1 text-emerald-100 hover:bg-[#172922] cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[130px] text-center text-xs font-bold text-white">
              {label}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="rounded-lg border border-[#2c463a] bg-[#0a1410] p-1 text-emerald-100 hover:bg-[#172922] cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="pb-1 text-[11px] font-semibold text-emerald-100/60">
                {wd}
              </div>
            ))}
            {cells.map((cell, idx) => {
              if (!cell.iso) return <div key={`empty-${idx}`} className="h-11" />;
              const entry = logMap.get(cell.iso);
              const isToday = cell.iso === today;
              const isSelected = cell.iso === selectedDate;
              const isBeforeStart = cell.iso < startDate;
              const isFuture = cell.iso > today;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => onSelectDate(cell.iso!)}
                  className={`flex h-11 flex-col items-center justify-between rounded-lg border px-1 py-1.5 transition-all cursor-pointer ${
                    isSelected
                      ? "border-emerald-400 bg-emerald-500/20"
                      : isToday
                        ? "border-amber-400/60 bg-[#172b24]"
                        : "border-[#284035] bg-[#0b1612]/90 hover:border-[#4b7260]"
                  } ${isBeforeStart || isFuture ? "opacity-50" : ""}`}
                >
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[11px] leading-none ${
                      isToday ? "font-bold text-amber-300" : "text-emerald-50"
                    }`}
                  >
                    {cell.dayNum}
                    {encounterByDate.has(cell.iso) && (
                      <Swords
                        aria-label={`Enemy ambush: ${encounterByDate.get(cell.iso)}`}
                        className={`h-3 w-3 ${
                          encounterByDate.get(cell.iso) === "failed"
                            ? "text-rose-300"
                            : encounterByDate.get(cell.iso) === "defeated"
                              ? "text-emerald-300"
                              : "text-amber-300"
                        }`}
                      />
                    )}
                  </span>
                  <div className="flex w-full items-center justify-center gap-1">
                    <span className={`h-1.5 w-3 rounded-full ${tileStatus(entry?.preetam, "preetam")}`} />
                    <span className={`h-1.5 w-3 rounded-full ${tileStatus(entry?.rahitya, "rahitya")}`} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
