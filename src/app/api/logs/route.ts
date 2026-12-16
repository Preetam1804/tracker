import { NextRequest, NextResponse } from "next/server";
import { computePersonStats, getNowInTimezone } from "@/lib/dates";
import { getTrackerState, upsertWorkoutLog } from "@/lib/storage";
import type { ExerciseEntry, Person, WorkoutStatus } from "@/lib/types";

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      person?: Person;
      log_date?: string;
      status?: WorkoutStatus;
      exercises?: ExerciseEntry[];
      notes?: string;
    };

    if (!body.person || !body.log_date || !body.status) {
      return NextResponse.json(
        { error: "Missing required fields: person, log_date, status." },
        { status: 400 },
      );
    }

    const saved = await upsertWorkoutLog({
      person: body.person,
      log_date: body.log_date,
      status: body.status,
      exercises: Array.isArray(body.exercises) ? body.exercises : [],
      notes: typeof body.notes === "string" ? body.notes : "",
    });

    const state = await getTrackerState();
    const { date: today } = getNowInTimezone(state.settings.timezone);

    return NextResponse.json({
      log: saved,
      stats: {
        preetam: computePersonStats(
          "preetam",
          state.logs,
          state.encounters,
          state.settings.start_date,
          today,
        ),
        rahitya: computePersonStats(
          "rahitya",
          state.logs,
          state.encounters,
          state.settings.start_date,
          today,
        ),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save workout log.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
