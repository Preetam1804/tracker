"use client";

import { useState } from "react";
import { Bot, Loader2, Send, Sparkles, Target, X } from "lucide-react";
import type { CoachMessage } from "@/lib/coach";
import type { Person, PersonStats } from "@/lib/types";

interface TrainerModalProps {
  person: Person | null;
  onClose: () => void;
  goal: string;
  stats: PersonStats | null;
}

const STARTER_PROMPTS = [
  "How is my progress going?",
  "What should I train today?",
  "Do I need to change anything for my goal?",
];

export function TrainerModal({ person, onClose, goal, stats }: TrainerModalProps) {
  const [histories, setHistories] = useState<Record<Person, CoachMessage[]>>({
    preetam: [],
    rahitya: [],
  });
  const [engines, setEngines] = useState<Record<Person, string | null>>({
    preetam: null,
    rahitya: null,
  });
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!person || !stats) return null;

  const isPreetam = person === "preetam";
  const label = isPreetam ? "Preetam" : "Rahitya";
  const messages = histories[person];
  const activeEngine = engines[person];

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const nextMessages: CoachMessage[] = [...messages, { role: "user", content: trimmed }];
    setHistories((prev) => ({ ...prev, [person]: nextMessages }));
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ person, messages: nextMessages }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Trainer unavailable");

      setHistories((prev) => ({
        ...prev,
        [person]: [...nextMessages, { role: "assistant", content: json.reply }],
      }));
      setEngines((prev) => ({ ...prev, [person]: json.engine ?? null }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reach trainer");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`${label}'s Personal Trainer`}
    >
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#345143] bg-[#0b1612] text-emerald-50 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#253c31] bg-[#10201a] px-5 py-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                isPreetam
                  ? "border-amber-400/50 bg-amber-400/15 text-amber-300"
                  : "border-sky-400/50 bg-sky-400/15 text-sky-300"
              }`}
            >
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  className="text-base font-bold text-white"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {label}&apos;s Personal Coach
                </h2>
                {activeEngine && (
                  <span className="rounded border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-200">
                    {activeEngine === "local-analyzer" ? "Smart Analyzer" : activeEngine}
                  </span>
                )}
              </div>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-emerald-100/65">
                <Target className="h-3 w-3 text-emerald-300" />
                <span className="line-clamp-1">{goal}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-100/60 hover:bg-[#172922] hover:text-white cursor-pointer"
            aria-label="Close coach"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 border-b border-[#253c31] bg-[#0d1b16] px-5 py-2.5 text-center font-mono text-xs">
          <div>
            <span className="text-emerald-100/55">ALTITUDE </span>
            <strong className="text-amber-300">{stats.altitude.toFixed(1)}/180</strong>
          </div>
          <div>
            <span className="text-emerald-100/55">STREAK </span>
            <strong className="text-sky-300">{stats.currentStreak}d</strong>
          </div>
          <div>
            <span className="text-emerald-100/55">WORKOUTS </span>
            <strong className="text-emerald-300">{stats.totalWorkouts}</strong>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="rounded-xl border border-[#2c463a] bg-[#10201a] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <Bot className="h-4 w-4" />
                <span>Personal Trainer Briefing</span>
              </div>
              <p className="text-xs leading-relaxed text-emerald-100/80">
                Ask me about {label}&apos;s logged workouts, progressive overload,
                recovery, or adapting training toward:{" "}
                <strong className="text-white">{goal}</strong>.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{prompt}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === "user"
                      ? isPreetam
                        ? "border border-amber-400/40 bg-amber-500/20 text-amber-50"
                        : "border border-sky-400/40 bg-sky-500/20 text-sky-50"
                      : "border border-[#2c463a] bg-[#11221b] text-emerald-50"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-emerald-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Analyzing {label}&apos;s workouts &amp; goal...</span>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-[#253c31] bg-[#0d1b16] p-3.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask ${label}'s trainer...`}
            className="flex-1 rounded-lg border border-[#2c463a] bg-[#08120e] px-3 py-2 text-xs text-white placeholder:text-emerald-100/35 focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300 cursor-pointer disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
}
