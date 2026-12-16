import { NextRequest, NextResponse } from "next/server";
import { computePersonStats, getNowInTimezone } from "@/lib/dates";
import {
  getTrackerState,
  resolveEncounter,
  summonBonusEncounter,
} from "@/lib/storage";
import type { Person } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { person?: Person };
    if (body.person !== "preetam" && body.person !== "rahitya") {
      return NextResponse.json({ error: "Invalid person." }, { status: 400 });
    }

    const encounter = await summonBonusEncounter(body.person);
    const state = await getTrackerState();
    const { date: today } = getNowInTimezone(state.settings.timezone);

    return NextResponse.json({
      encounter,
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
    const message = err instanceof Error ? err.message : "Failed to summon challenge.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      id?: string;
      status?: "defeated" | "failed";
    };
    if (!body.id || (body.status !== "defeated" && body.status !== "failed")) {
      return NextResponse.json(
        { error: "Provide encounter id and status ('defeated' | 'failed')." },
        { status: 400 },
      );
    }

    const encounter = await resolveEncounter(body.id, body.status);
    const state = await getTrackerState();
    const { date: today } = getNowInTimezone(state.settings.timezone);

    return NextResponse.json({
      encounter,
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
    const message = err instanceof Error ? err.message : "Failed to resolve encounter.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
