"use client";

import { useState } from "react";
import { Check, Loader2, Sparkles, Swords, X } from "lucide-react";
import type { EnemyEncounter, Person } from "@/lib/types";

/**
 * Today's enemy ambushes. The encounter engine (daily spawn, summon,
 * resolve, -0.5 step penalty) already existed server-side — this is
 * the missing UI that makes it playable.
 */

interface AmbushSectionProps {
  encounters: EnemyEncounter[];
  today: string;
  onResolve: (id: string, status: "defeated" | "failed") => Promise<void>;
  onSummon: (person: Person) => Promise<void>;
}

function enemyImage(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("frost") || n.includes("glacier") || n.includes("avalanche")) {
    return "/game/enemy-frost.jpg";
  }
  if (n.includes("storm") || n.includes("titan") || n.includes("obsidian")) {
    return "/game/enemy-storm.jpg";
  }
  return "/game/enemy-golem.jpg";
}

function EncounterCard({
  encounter,
  personLabel,
  busy,
  onResolve,
}: {
  encounter: EnemyEncounter;
  personLabel: string;
  busy: boolean;
  onResolve: (id: string, status: "defeated" | "failed") => Promise<void>;
}) {
  const isDaily = encounter.encounter_type === "daily";
  return (
    <div className="flex gap-3 rounded-xl border border-rose-400/30 bg-[#1a1216]/70 p-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={enemyImage(encounter.enemy_name)}
        alt={encounter.enemy_name}
        className="h-20 w-20 shrink-0 rounded-lg border border-rose-400/30 object-cover"
        draggable={false}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-bold text-white">
            {encounter.enemy_name}
          </span>
          {encounter.enemy_title && (
            <span className="text-[11px] italic text-rose-200/70">
              {encounter.enemy_title}
            </span>
          )}
          <span
            className={`rounded px-1.5 py-px text-[9px] font-extrabold uppercase tracking-wide ${
              isDaily
                ? "bg-rose-500/25 text-rose-200"
                : "bg-violet-500/25 text-violet-200"
            }`}
          >
            {isDaily ? `Ambushes ${personLabel}` : "Summoned bonus"}
          </span>
        </div>
        <p className="mt-1 text-xs font-semibold text-emerald-50">
          ⚔️ {encounter.quest_title}
        </p>
        {encounter.quest_detail && (
          <p className="mt-0.5 text-[11px] leading-snug text-emerald-100/65">
            {encounter.quest_detail}
          </p>
        )}
        <p className="mt-1 text-[10px] font-medium text-rose-200/70">
          {isDaily
            ? `Fail and you slip back ${encounter.step_penalty} step. Defeat it to hold your ground.`
            : "Bonus challenge — glory only, no step penalty."}
        </p>
        <div className="mt-2 flex gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => onResolve(encounter.id, "defeated")}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-emerald-300 disabled:opacity-50 cursor-pointer"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            )}
            Defeated
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onResolve(encounter.id, "failed")}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-400/50 bg-rose-500/15 px-3 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Failed
          </button>
        </div>
      </div>
    </div>
  );
}

export function AmbushSection({
  encounters,
  today,
  onResolve,
  onSummon,
}: AmbushSectionProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [summoning, setSummoning] = useState<Person | null>(null);

  const activeToday = encounters.filter(
    (e) => e.encounter_date === today && e.status === "active",
  );
  const resolvedToday = encounters.filter(
    (e) => e.encounter_date === today && e.status !== "active",
  );

  const handleResolve = async (id: string, status: "defeated" | "failed") => {
    setBusyId(id);
    try {
      await onResolve(id, status);
    } finally {
      setBusyId(null);
    }
  };

  const handleSummon = async (person: Person) => {
    setSummoning(person);
    try {
      await onSummon(person);
    } finally {
      setSummoning(null);
    }
  };

  return (
    <section
      id="ambush"
      aria-label="Today's enemy ambushes"
      className="rounded-2xl border border-rose-400/25 bg-[#160f14]/80 p-4 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3a2430] pb-3">
        <div className="flex items-center gap-2">
          <Swords className="h-4 w-4 text-rose-300" />
          <h3
            className="text-sm font-bold tracking-wide text-white"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Today&apos;s Ambushes
          </h3>
          <span className="text-[11px] text-rose-100/55">
            side quests that guard your altitude
          </span>
        </div>
        <div className="flex gap-1.5">
          {(["preetam", "rahitya"] as const).map((person) => (
            <button
              key={person}
              type="button"
              disabled={summoning !== null}
              onClick={() => handleSummon(person)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold disabled:opacity-50 cursor-pointer ${
                person === "preetam"
                  ? "border-amber-400/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                  : "border-sky-400/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20"
              }`}
            >
              {summoning === person ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Summon for {person === "preetam" ? "Preetam" : "Rahitya"}
            </button>
          ))}
        </div>
      </div>

      {activeToday.length === 0 && resolvedToday.length === 0 ? (
        <p className="mt-4 text-xs text-emerald-100/60">
          The trail is quiet today — no ambushes spawned. Summon a bonus
          challenge if you want extra glory.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {activeToday.length > 0 && (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {activeToday.map((encounter) => (
                <EncounterCard
                  key={encounter.id}
                  encounter={encounter}
                  personLabel={
                    encounter.person === "preetam" ? "Preetam" : "Rahitya"
                  }
                  busy={busyId === encounter.id}
                  onResolve={handleResolve}
                />
              ))}
            </div>
          )}
          {resolvedToday.length > 0 && (
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {resolvedToday.map((encounter) => (
                <span
                  key={encounter.id}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-semibold ${
                    encounter.status === "defeated"
                      ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                      : "border-rose-400/40 bg-rose-500/10 text-rose-200"
                  }`}
                >
                  {encounter.status === "defeated" ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <X className="h-3 w-3" />
                  )}
                  {encounter.person === "preetam" ? "Preetam" : "Rahitya"} vs{" "}
                  {encounter.enemy_name} — {encounter.status}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
