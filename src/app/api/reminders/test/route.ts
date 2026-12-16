import { NextRequest, NextResponse } from "next/server";
import { runReminderCheck } from "@/lib/reminders";
import type { Person } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      person?: Person;
    };

    const targetPerson =
      body.person === "preetam" || body.person === "rahitya" ? body.person : undefined;

    const result = await runReminderCheck({
      force: true,
      isTest: true,
      targetPerson,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send test reminder.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
