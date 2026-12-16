import nodemailer from "nodemailer";
import { getNowInTimezone } from "./dates";
import {
  getTrackerState,
  hasReminderBeenSentToday,
  recordReminderLog,
} from "./storage";
import type { Person, TrackerSettings } from "./types";

export function getReminderCapabilities(settings?: TrackerSettings) {
  const emailConfigured = Boolean(
    process.env.RESEND_API_KEY?.trim() ||
      (process.env.SMTP_HOST?.trim() &&
        process.env.SMTP_USER?.trim() &&
        process.env.SMTP_PASS?.trim()),
  );
  const telegramConfigured = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
  const discordConfigured = Boolean(
    settings?.discord_webhook_url?.trim() || process.env.DISCORD_WEBHOOK_URL?.trim(),
  );

  return {
    emailConfigured,
    telegramConfigured,
    discordConfigured,
  };
}

function displayName(person: Person): string {
  return person === "preetam" ? "Preetam" : "Rahitya";
}

function partnerName(person: Person): string {
  return person === "preetam" ? "Rahitya" : "Preetam";
}

async function sendEmailReminder(opts: {
  to: string;
  person: Person;
  today: string;
  partnerDone: boolean;
  isTest: boolean;
}): Promise<{ ok: boolean; detail: string }> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "your workout sheet";
  const name = displayName(opts.person);
  const partner = partnerName(opts.person);
  const subject = opts.isTest
    ? `[Test] Workout Reminder for ${name}`
    : `Time to work out, ${name}! (${opts.today})`;

  const partnerLine = opts.partnerDone
    ? `${partner} already checked off today's workout — your turn!`
    : `Check in once you finish your sets & reps today.`;

  const text = `Hey ${name},\n\nFriendly evening nudge: you haven't checked off today's workout (${opts.today}) yet.\n${partnerLine}\n\nOpen tracker: ${appUrl}\n`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 16px;">
      <p style="font-size: 12px; letter-spacing: 0.1em; text-transform: uppercase; color: #34d399; margin: 0 0 8px;">Daily Workout Sheet</p>
      <h2 style="margin: 0 0 12px; font-size: 22px;">Time to move, ${name} 💪</h2>
      <p style="color: #cbd5e1; line-height: 1.6; margin: 0 0 16px;">
        You haven't checked off today's workout (<strong>${opts.today}</strong>) yet. ${partnerLine}
      </p>
      ${
        process.env.NEXT_PUBLIC_APP_URL?.trim()
          ? `<a href="${process.env.NEXT_PUBLIC_APP_URL.trim()}" style="display: inline-block; padding: 12px 20px; background: #10b981; color: #022c22; font-weight: 700; text-decoration: none; border-radius: 10px;">Open Workout Checklist</a>`
          : ""
      }
      <p style="color: #64748b; font-size: 12px; margin-top: 20px;">Need a Rest Day? Mark today as Rest Day in the sheet to keep your streak alive.</p>
    </div>
  `;

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const from =
      process.env.RESEND_FROM_EMAIL?.trim() || "Workout Tracker <onboarding@resend.dev>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [opts.to],
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return { ok: false, detail: `Resend HTTP ${res.status}: ${errText}` };
    }
    return { ok: true, detail: `Sent via Resend to ${opts.to}` };
  }

  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  if (host && user && pass) {
    const port = Number(process.env.SMTP_PORT || "587");
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM?.trim() || user,
      to: opts.to,
      subject,
      text,
      html,
    });
    return { ok: true, detail: `Sent via SMTP to ${opts.to}` };
  }

  return {
    ok: false,
    detail: "No email provider configured (set RESEND_API_KEY or SMTP_* env vars).",
  };
}

async function sendTelegramReminder(opts: {
  chatId: string;
  person: Person;
  today: string;
  partnerDone: boolean;
  isTest: boolean;
}): Promise<{ ok: boolean; detail: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return { ok: false, detail: "TELEGRAM_BOT_TOKEN is not set." };
  }

  const name = displayName(opts.person);
  const partner = partnerName(opts.person);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const prefix = opts.isTest ? "[Test] " : "";
  const partnerNote = opts.partnerDone
    ? `\n${partner} already logged today's workout!`
    : "";
  const linkNote = appUrl ? `\nLog it here: ${appUrl}` : "";

  const message = `${prefix}Hey ${name}! You haven't logged your workout for ${opts.today} yet.${partnerNote}${linkNote}`;

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: opts.chatId,
      text: message,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, detail: `Telegram HTTP ${res.status}: ${errText}` };
  }
  return { ok: true, detail: `Sent Telegram message to chat ${opts.chatId}` };
}

async function sendDiscordReminder(opts: {
  webhookUrl: string;
  person: Person;
  today: string;
  partnerDone: boolean;
  isTest: boolean;
}): Promise<{ ok: boolean; detail: string }> {
  const name = displayName(opts.person);
  const partner = partnerName(opts.person);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const prefix = opts.isTest ? "[Test] " : "";
  const partnerNote = opts.partnerDone
    ? ` ${partner} already crushed today's session!`
    : "";

  const res = await fetch(opts.webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "Workout Accountability Bot",
      content: `${prefix}**${name}**, reminder to log your workout for **${opts.today}**!${partnerNote}${appUrl ? ` -> ${appUrl}` : ""}`,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, detail: `Discord HTTP ${res.status}: ${errText}` };
  }
  return { ok: true, detail: "Sent Discord webhook alert" };
}

export interface ReminderRunResult {
  today: string;
  currentTimeInZone: string;
  cutoffTime: string;
  skippedBeforeCutoff: boolean;
  results: Array<{
    person: Person;
    channel: "email" | "telegram" | "discord";
    status: "sent" | "failed" | "skipped";
    detail: string;
  }>;
}

export async function runReminderCheck(options?: {
  force?: boolean;
  targetPerson?: Person;
  isTest?: boolean;
}): Promise<ReminderRunResult> {
  const force = Boolean(options?.force);
  const isTest = Boolean(options?.isTest);
  const state = await getTrackerState();
  const { settings, logs } = state;
  const { date: today, time: currentTime } = getNowInTimezone(settings.timezone);

  if (!force && currentTime < settings.reminder_time) {
    return {
      today,
      currentTimeInZone: currentTime,
      cutoffTime: settings.reminder_time,
      skippedBeforeCutoff: true,
      results: [],
    };
  }

  const people: Person[] = options?.targetPerson
    ? [options.targetPerson]
    : ["preetam", "rahitya"];

  const results: ReminderRunResult["results"] = [];
  const discordUrl =
    settings.discord_webhook_url.trim() || process.env.DISCORD_WEBHOOK_URL?.trim() || "";

  for (const person of people) {
    const log = logs.find((l) => l.person === person && l.log_date === today);
    const status = log?.status ?? "pending";

    if (!isTest && (status === "done" || status === "rest")) {
      results.push({
        person,
        channel: "email",
        status: "skipped",
        detail: `Already marked '${status}' for ${today}`,
      });
      continue;
    }

    const other: Person = person === "preetam" ? "rahitya" : "preetam";
    const partnerDone =
      logs.find((l) => l.person === other && l.log_date === today)?.status === "done";

    // Email channel
    if (settings.email_enabled) {
      const email = person === "preetam" ? settings.preetam_email.trim() : settings.rahitya_email.trim();
      if (!email) {
        results.push({
          person,
          channel: "email",
          status: "skipped",
          detail: "No email address configured",
        });
      } else if (!isTest && (await hasReminderBeenSentToday(person, today, "email"))) {
        results.push({
          person,
          channel: "email",
          status: "skipped",
          detail: "Email reminder already sent today",
        });
      } else {
        const res = await sendEmailReminder({
          to: email,
          person,
          today,
          partnerDone,
          isTest,
        });
        const outcome = res.ok ? "sent" : "failed";
        results.push({ person, channel: "email", status: outcome, detail: res.detail });
        if (!isTest) {
          await recordReminderLog({
            person,
            log_date: today,
            channel: "email",
            status: outcome,
            details: res.detail,
          });
        }
      }
    }

    // Telegram channel
    if (settings.telegram_enabled) {
      const chatId =
        person === "preetam"
          ? settings.preetam_telegram_chat_id.trim()
          : settings.rahitya_telegram_chat_id.trim();
      if (!chatId) {
        results.push({
          person,
          channel: "telegram",
          status: "skipped",
          detail: "No Telegram Chat ID configured",
        });
      } else if (!isTest && (await hasReminderBeenSentToday(person, today, "telegram"))) {
        results.push({
          person,
          channel: "telegram",
          status: "skipped",
          detail: "Telegram reminder already sent today",
        });
      } else {
        const res = await sendTelegramReminder({
          chatId,
          person,
          today,
          partnerDone,
          isTest,
        });
        const outcome = res.ok ? "sent" : "failed";
        results.push({ person, channel: "telegram", status: outcome, detail: res.detail });
        if (!isTest) {
          await recordReminderLog({
            person,
            log_date: today,
            channel: "telegram",
            status: outcome,
            details: res.detail,
          });
        }
      }
    }

    // Discord channel
    if (settings.discord_enabled) {
      if (!discordUrl) {
        results.push({
          person,
          channel: "discord",
          status: "skipped",
          detail: "No Discord Webhook URL configured",
        });
      } else if (!isTest && (await hasReminderBeenSentToday(person, today, "discord"))) {
        results.push({
          person,
          channel: "discord",
          status: "skipped",
          detail: "Discord reminder already sent today",
        });
      } else {
        const res = await sendDiscordReminder({
          webhookUrl: discordUrl,
          person,
          today,
          partnerDone,
          isTest,
        });
        const outcome = res.ok ? "sent" : "failed";
        results.push({ person, channel: "discord", status: outcome, detail: res.detail });
        if (!isTest) {
          await recordReminderLog({
            person,
            log_date: today,
            channel: "discord",
            status: outcome,
            details: res.detail,
          });
        }
      }
    }
  }

  return {
    today,
    currentTimeInZone: currentTime,
    cutoffTime: settings.reminder_time,
    skippedBeforeCutoff: false,
    results,
  };
}
