import type {
  EnemyEncounter,
  Person,
  PersonStats,
  WorkoutLog,
} from "./types";

export interface CoachMessage {
  role: "user" | "assistant";
  content: string;
}

interface CoachContext {
  person: Person;
  goal: string;
  today: string;
  stats: PersonStats;
  logs: WorkoutLog[];
  encounters: EnemyEncounter[];
}

function summarizeRecentLogs(logs: WorkoutLog[], person: Person): string {
  const recent = logs
    .filter((l) => l.person === person)
    .sort((a, b) => b.log_date.localeCompare(a.log_date))
    .slice(0, 14);

  if (recent.length === 0) {
    return "No workouts logged yet.";
  }

  return recent
    .map((l) => {
      const exText =
        l.exercises.length > 0
          ? l.exercises
              .map(
                (e) =>
                  `${e.name || "Exercise"} (${e.weight ? `${e.weight}kg ` : ""}${e.sets || "?"}x${e.reps || "?"})`,
              )
              .join(", ")
          : "No exercise rows";
      const noteText = l.notes.trim() ? ` | Notes: ${l.notes.trim()}` : "";
      return `- ${l.log_date}: [${l.status.toUpperCase()}] ${exText}${noteText}`;
    })
    .join("\n");
}

function analyzeWorkoutPatterns(logs: WorkoutLog[], person: Person) {
  const personLogs = logs
    .filter((l) => l.person === person && l.status === "done")
    .sort((a, b) => b.log_date.localeCompare(a.log_date));

  const last7 = personLogs.slice(0, 7);
  const allExercises = last7.flatMap((l) => l.exercises.map((e) => e.name.toLowerCase()));

  const hasPush = allExercises.some((n) =>
    /(bench|push|press|dip|chest|shoulder|tricep)/.test(n),
  );
  const hasPull = allExercises.some((n) =>
    /(pull|row|chin|lat|deadlift|curl|face pull)/.test(n),
  );
  const hasLegs = allExercises.some((n) =>
    /(squat|lunge|leg|calf|rdl|deadlift|jump|step-up)/.test(n),
  );
  const hasExplosive = allExercises.some((n) =>
    /(jump|plyo|skip|sprint|burpee|clean|snatch|explosive|box)/.test(n),
  );
  const hasCore = allExercises.some((n) =>
    /(plank|hollow|ab|core|crunch|leg raise|twist)/.test(n),
  );

  const yesterdayExercises =
    personLogs[0]?.exercises.map(
      (e) => `${e.name} (${e.weight ? `${e.weight}kg ` : ""}${e.sets}×${e.reps})`,
    ) ?? [];

  return {
    recentCount: personLogs.length,
    latestDate: personLogs[0]?.log_date ?? null,
    yesterdayExercises,
    hasPush,
    hasPull,
    hasLegs,
    hasExplosive,
    hasCore,
  };
}

function buildSmartRuleResponse(ctx: CoachContext, question: string): string {
  const name = ctx.person === "preetam" ? "Preetam" : "Rahitya";
  const q = question.toLowerCase();
  const patterns = analyzeWorkoutPatterns(ctx.logs, ctx.person);
  const gLower = ctx.goal.toLowerCase();
  const wantsExplosiveness = /(explos|athlet|jump|speed|power)/.test(gLower);

  const activeEnemy = ctx.encounters.find(
    (e) => e.person === ctx.person && e.status === "active",
  );

  // Build gap analysis tailored to their goal
  const gaps: string[] = [];
  if (!patterns.hasLegs) gaps.push("lower-body strength (e.g., Squats or Bulgarian Split Squats 4×8–10)");
  if (!patterns.hasPull) gaps.push("pulling strength (e.g., Pull-ups or Barbell/DB Rows 3–4×8–12)");
  if (!patterns.hasPush) gaps.push("pushing strength (e.g., Push-ups or Overhead Press 3×10–12)");
  if (wantsExplosiveness && !patterns.hasExplosive) {
    gaps.push("explosive power work (e.g., Squat Jumps 4×6–8 or 150 fast Skipping Jumps)");
  }
  if (!patterns.hasCore) gaps.push("core stability (e.g., 60s Plank or Hollow Hold)");

  if (q.includes("today") || q.includes("suggest") || q.includes("what should") || q.includes("plan")) {
    const prevNote = patterns.latestDate
      ? `Your last logged workout was on ${patterns.latestDate}${
          patterns.yesterdayExercises.length > 0
            ? ` (${patterns.yesterdayExercises.join(", ")})`
            : ""
        }.`
      : "You haven't logged a workout yet, so today is Day 1!";

    const focus = wantsExplosiveness
      ? "Since your goal focuses on athletic strength & explosiveness, open with 10 min warm-up + 2–3 explosive sets while fresh, then heavy strength."
      : `Tailored to your goal ("${ctx.goal}"), pair compound strength movements with steady conditioning.`;

    const suggestedBlock =
      gaps.length > 0
        ? `Top gaps to hit today:\n• ${gaps.slice(0, 3).join("\n• ")}`
        : "Your last 7 workouts look balanced across Push, Pull, Legs, and Core! Focus on adding +1–2 reps or +2.5 kg progressive overload on your main lift today.";

    const enemyTip = activeEnemy
      ? `\n\nActive Ambush (${activeEnemy.enemy_name}): knock out "${activeEnemy.quest_title}" between warm-up sets so you don't lose -0.5 step!`
      : "";

    return `${prevNote}\n\n${focus}\n\n${suggestedBlock}${enemyTip}`;
  }

  if (q.includes("change") || q.includes("improve") || q.includes("missing") || q.includes("weak")) {
    if (ctx.stats.totalWorkouts === 0) {
      return `Start by logging Day 1! Based on your goal ("${ctx.goal}"), aim for 3–4 compound movements per session (3–4 sets each) and track exact reps so we can measure progressive overload week to week.`;
    }
    if (gaps.length === 0) {
      return `Nice balance across your recent sessions, ${name}! Your consistency is ${ctx.stats.consistencyPct}% (${ctx.stats.totalWorkouts} days). Next lever: track RPE/weights in your Workout Notes and push either +1 rep or +2.5 kg on your primary lift every week.`;
    }
    return `Looking at your last 7 logged sessions for "${ctx.goal}", I'd add:\n• ${gaps.join("\n• ")}\n\nKeep Rest Days intentional (1–2/week) so your nervous system stays sharp for explosive output.`;
  }

  // Progress / general check-in
  const winRate =
    ctx.stats.enemiesDefeated + ctx.stats.enemiesFailed > 0
      ? Math.round(
          (ctx.stats.enemiesDefeated /
            (ctx.stats.enemiesDefeated + ctx.stats.enemiesFailed)) *
            100,
        )
      : 100;

  return `${name}'s Progress Snapshot (Goal: ${ctx.goal}):\n• Mountain Altitude: ${ctx.stats.altitude.toFixed(1)} / 180 days\n• Workouts Logged: ${ctx.stats.totalWorkouts} (${ctx.stats.consistencyPct}% consistency, ${ctx.stats.currentStreak}d current streak)\n• Enemy Side Quests: ${ctx.stats.enemiesDefeated} defeated, ${ctx.stats.enemiesFailed} failed (${winRate}% win rate)\n${
    gaps.length > 0
      ? `\nRecommendation for your next session: prioritize ${gaps.slice(0, 2).join(" and ")}.`
      : `\nYour recent training covers all key movement patterns—keep driving progressive overload!`
  }`;
}

export async function askPersonalTrainer(
  ctx: CoachContext,
  messages: CoachMessage[],
): Promise<{ reply: string; engine: "gemini" | "openai" | "local-analyzer" }> {
  const latestUserMsg =
    [...messages].reverse().find((m) => m.role === "user")?.content ??
    "How is my progress going?";

  const systemPrompt = [
    `You are ${ctx.person === "preetam" ? "Preetam" : "Rahitya"}'s dedicated 1-on-1 Personal Strength & Conditioning Coach inside the "Ascent 180" workout tracker.`,
    `Client Name: ${ctx.person === "preetam" ? "Preetam" : "Rahitya"}`,
    `Primary Goal: ${ctx.goal}`,
    `Today's Date: ${ctx.today}`,
    `Stats: Altitude ${ctx.stats.altitude.toFixed(1)}/180, Total Workouts=${ctx.stats.totalWorkouts}, Current Streak=${ctx.stats.currentStreak}d, Best Streak=${ctx.stats.bestStreak}d, Consistency=${ctx.stats.consistencyPct}%, Enemies Defeated=${ctx.stats.enemiesDefeated}, Failed=${ctx.stats.enemiesFailed}.`,
    `Recent Logged Workouts (newest first):\n${summarizeRecentLogs(ctx.logs, ctx.person)}`,
    `Coaching Rules: Give practical, direct, concise, actionable fitness advice tailored strictly to their goal and actual logged exercises/notes. Use concrete sets, reps, and form/recovery cues. Keep answers under 180 words unless asked for a full split.`,
  ].join("\n\n");

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const contents = messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.6, maxOutputTokens: 500 },
          }),
        },
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return { reply: text, engine: "gemini" };
      }
    } catch {
      // Fall through to OpenAI or local analyzer
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.6,
          max_tokens: 450,
          messages: [
            { role: "system", content: systemPrompt },
            ...messages.slice(-8),
          ],
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = json.choices?.[0]?.message?.content?.trim();
        if (text) return { reply: text, engine: "openai" };
      }
    } catch {
      // Fall through to local analyzer
    }
  }

  return {
    reply: buildSmartRuleResponse(ctx, latestUserMsg),
    engine: "local-analyzer",
  };
}
