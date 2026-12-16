import { NextRequest, NextResponse } from "next/server";
import { computePersonStats, getNowInTimezone } from "@/lib/dates";
import { getReminderCapabilities } from "@/lib/reminders";
import { getTrackerState, updateTrackerSettings } from "@/lib/storage";
import type { TrackerSettings } from "@/lib/types";

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<
      Omit<TrackerSettings, "id" | "updated_at">
    >;

    const allowed: Partial<Omit<TrackerSettings, "id" | "updated_at">> = {};
    if (typeof body.start_date === "string") allowed.start_date = body.start_date.trim();
    if (typeof body.timezone === "string") allowed.timezone = body.timezone.trim();
    if (typeof body.reminder_time === "string") allowed.reminder_time = body.reminder_time.trim();
    if (typeof body.preetam_email === "string") allowed.preetam_email = body.preetam_email.trim();
    if (typeof body.rahitya_email === "string") allowed.rahitya_email = body.rahitya_email.trim();
    if (typeof body.preetam_telegram_chat_id === "string") {
      allowed.preetam_telegram_chat_id = body.preetam_telegram_chat_id.trim();
    }
    if (typeof body.rahitya_telegram_chat_id === "string") {
      allowed.rahitya_telegram_chat_id = body.rahitya_telegram_chat_id.trim();
    }
    if (typeof body.discord_webhook_url === "string") {
      allowed.discord_webhook_url = body.discord_webhook_url.trim();
    }
    if (typeof body.email_enabled === "boolean") allowed.email_enabled = body.email_enabled;
    if (typeof body.telegram_enabled === "boolean") allowed.telegram_enabled = body.telegram_enabled;
    if (typeof body.discord_enabled === "boolean") allowed.discord_enabled = body.discord_enabled;
    if (typeof body.preetam_goal === "string" && body.preetam_goal.trim()) {
      allowed.preetam_goal = body.preetam_goal.trim().slice(0, 200);
    }
    if (typeof body.rahitya_goal === "string" && body.rahitya_goal.trim()) {
      allowed.rahitya_goal = body.rahitya_goal.trim().slice(0, 200);
    }

    const settings = await updateTrackerSettings(allowed);
    const state = await getTrackerState();
    const { date: today, time: currentTimeInZone } = getNowInTimezone(settings.timezone);

    return NextResponse.json({
      settings,
      today,
      currentTimeInZone,
      stats: {
        preetam: computePersonStats(
          "preetam",
          state.logs,
          state.encounters,
          settings.start_date,
          today,
        ),
        rahitya: computePersonStats(
          "rahitya",
          state.logs,
          state.encounters,
          settings.start_date,
          today,
        ),
      },
      capabilities: getReminderCapabilities(settings),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update settings.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
