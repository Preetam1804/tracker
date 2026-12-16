import { NextRequest, NextResponse } from "next/server";
import { askPersonalTrainer, type CoachMessage } from "@/lib/coach";
import { computePersonStats, getNowInTimezone } from "@/lib/dates";
import { getTrackerState } from "@/lib/storage";
import type { Person } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      person?: Person;
      messages?: CoachMessage[];
    };

    if (body.person !== "preetam" && body.person !== "rahitya") {
      return NextResponse.json({ error: "Invalid person." }, { status: 400 });
    }

    const messages = Array.isArray(body.messages)
      ? body.messages
          .filter(
            (m): m is CoachMessage =>
              Boolean(m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"),
          )
          .slice(-10)
      : [];

    if (messages.length === 0) {
      return NextResponse.json({ error: "Provide at least one message." }, { status: 400 });
    }

    const state = await getTrackerState();
    const { date: today } = getNowInTimezone(state.settings.timezone);
    const stats = computePersonStats(
      body.person,
      state.logs,
      state.encounters,
      state.settings.start_date,
      today,
    );
    const goal =
      body.person === "preetam" ? state.settings.preetam_goal : state.settings.rahitya_goal;

    const result = await askPersonalTrainer(
      {
        person: body.person,
        goal,
        today,
        stats,
        logs: state.logs,
        encounters: state.encounters,
      },
      messages,
    );

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Trainer request failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
