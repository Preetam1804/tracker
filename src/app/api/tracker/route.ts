import { NextResponse, connection } from "next/server";
import { computePersonStats, getNowInTimezone } from "@/lib/dates";
import { getReminderCapabilities } from "@/lib/reminders";
import { getTrackerState } from "@/lib/storage";
import type { TrackerPayload } from "@/lib/types";

export async function GET() {
  await connection();
  try {
    const state = await getTrackerState({ ensureDailyEncounters: true });
    const { date: today, time: currentTimeInZone } = getNowInTimezone(state.settings.timezone);

    const payload: TrackerPayload = {
      storageMode: state.storageMode,
      today,
      currentTimeInZone,
      settings: state.settings,
      logs: state.logs,
      encounters: state.encounters,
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
      recentReminders: state.recentReminders,
      capabilities: getReminderCapabilities(state.settings),
    };

    return NextResponse.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load tracker data.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
