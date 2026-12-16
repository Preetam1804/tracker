"use client";

import { useState } from "react";
import {
  Bell,
  CheckCircle2,
  Loader2,
  Mail,
  MessageSquare,
  Send,
  Target,
  X,
  AlertCircle,
} from "lucide-react";
import type { ReminderLog, TrackerSettings } from "@/lib/types";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: TrackerSettings;
  capabilities: {
    emailConfigured: boolean;
    telegramConfigured: boolean;
    discordConfigured: boolean;
  };
  recentReminders: ReminderLog[];
  onSaveSettings: (
    patch: Partial<Omit<TrackerSettings, "id" | "updated_at">>,
  ) => Promise<void>;
  onRefresh: () => Promise<void>;
}

const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Asia/Singapore",
  "UTC",
];

export function SettingsModal({
  open,
  onClose,
  settings,
  capabilities,
  recentReminders,
  onSaveSettings,
  onRefresh,
}: SettingsModalProps) {
  const [form, setForm] = useState({
    start_date: settings.start_date,
    timezone: settings.timezone,
    reminder_time: settings.reminder_time,
    preetam_email: settings.preetam_email,
    rahitya_email: settings.rahitya_email,
    preetam_telegram_chat_id: settings.preetam_telegram_chat_id,
    rahitya_telegram_chat_id: settings.rahitya_telegram_chat_id,
    discord_webhook_url: settings.discord_webhook_url,
    email_enabled: settings.email_enabled,
    telegram_enabled: settings.telegram_enabled,
    discord_enabled: settings.discord_enabled,
    preetam_goal: settings.preetam_goal,
    rahitya_goal: settings.rahitya_goal,
  });

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [testOutput, setTestOutput] = useState<
    Array<{ person: string; channel: string; status: string; detail: string }> | null
  >(null);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveSettings(form);
      setFeedback("Expedition & reminder settings saved!");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleTestReminder = async () => {
    setTesting(true);
    setTestOutput(null);
    setFeedback(null);
    try {
      await onSaveSettings(form);
      const res = await fetch("/api/reminders/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Test failed");
      setTestOutput(data.results ?? []);
      await onRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Failed to send test reminder.");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Expedition Goals and Reminders"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#345143] bg-[#0b1612] p-6 text-emerald-50 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#253c31] pb-4">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-emerald-300" />
            <div>
              <h2
                className="text-lg font-bold text-white"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Goals &amp; Evening Reminders
              </h2>
              <p className="text-xs text-emerald-100/65">
                Set fitness goals and evening alerts if someone hasn&apos;t logged today.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-emerald-100/60 hover:bg-[#172922] hover:text-white cursor-pointer"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-5">
          <div className="rounded-xl border border-[#2c463a] bg-[#10201a] p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-200">
              <Target className="h-4 w-4 text-emerald-300" />
              <span>Fitness Goals</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-emerald-100/75">Preetam&apos;s Goal</label>
                <input
                  type="text"
                  value={form.preetam_goal}
                  onChange={(e) => setForm({ ...form, preetam_goal: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#2c463a] bg-[#08120e] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-emerald-100/75">Rahitya&apos;s Goal</label>
                <input
                  type="text"
                  value={form.rahitya_goal}
                  onChange={(e) => setForm({ ...form, rahitya_goal: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#2c463a] bg-[#08120e] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-emerald-100/75">
                Start Date (Day 1)
              </label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#2c463a] bg-[#08120e] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-emerald-100/75">
                Reminder Cutoff Time
              </label>
              <input
                type="time"
                value={form.reminder_time}
                onChange={(e) => setForm({ ...form, reminder_time: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#2c463a] bg-[#08120e] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-emerald-100/75">
                Timezone
              </label>
              <select
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#2c463a] bg-[#08120e] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-[#2c463a] bg-[#10201a] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-emerald-300" />
                <span className="text-sm font-bold text-white">Email Alerts</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    capabilities.emailConfigured
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {capabilities.emailConfigured
                    ? "Provider Ready"
                    : "Set RESEND_API_KEY or SMTP_* env"}
                </span>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-emerald-100/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.email_enabled}
                  onChange={(e) => setForm({ ...form, email_enabled: e.target.checked })}
                  className="h-4 w-4 accent-emerald-400"
                />
                Enabled
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-emerald-100/75">Preetam&apos;s Email</label>
                <input
                  type="email"
                  value={form.preetam_email}
                  onChange={(e) => setForm({ ...form, preetam_email: e.target.value })}
                  placeholder="preetam@example.com"
                  className="mt-1 w-full rounded-lg border border-[#2c463a] bg-[#08120e] px-3 py-2 text-sm text-white placeholder:text-emerald-100/35 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-emerald-100/75">Rahitya&apos;s Email</label>
                <input
                  type="email"
                  value={form.rahitya_email}
                  onChange={(e) => setForm({ ...form, rahitya_email: e.target.value })}
                  placeholder="rahitya@example.com"
                  className="mt-1 w-full rounded-lg border border-[#2c463a] bg-[#08120e] px-3 py-2 text-sm text-white placeholder:text-emerald-100/35 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#2c463a] bg-[#10201a] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-emerald-300" />
                <span className="text-sm font-bold text-white">Telegram Bot Alerts</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    capabilities.telegramConfigured
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {capabilities.telegramConfigured
                    ? "Bot Token Ready"
                    : "Set TELEGRAM_BOT_TOKEN env"}
                </span>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-emerald-100/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.telegram_enabled}
                  onChange={(e) => setForm({ ...form, telegram_enabled: e.target.checked })}
                  className="h-4 w-4 accent-emerald-400"
                />
                Enabled
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-emerald-100/75">
                  Preetam&apos;s Telegram Chat ID
                </label>
                <input
                  type="text"
                  value={form.preetam_telegram_chat_id}
                  onChange={(e) =>
                    setForm({ ...form, preetam_telegram_chat_id: e.target.value })
                  }
                  placeholder="e.g. 123456789"
                  className="mt-1 w-full rounded-lg border border-[#2c463a] bg-[#08120e] px-3 py-2 font-mono text-xs text-white placeholder:text-emerald-100/35 focus:border-emerald-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-emerald-100/75">
                  Rahitya&apos;s Telegram Chat ID
                </label>
                <input
                  type="text"
                  value={form.rahitya_telegram_chat_id}
                  onChange={(e) =>
                    setForm({ ...form, rahitya_telegram_chat_id: e.target.value })
                  }
                  placeholder="e.g. 987654321"
                  className="mt-1 w-full rounded-lg border border-[#2c463a] bg-[#08120e] px-3 py-2 font-mono text-xs text-white placeholder:text-emerald-100/35 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="border-t border-[#253c31] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white">Discord Webhook Alert</span>
                <label className="inline-flex items-center gap-2 text-xs text-emerald-100/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.discord_enabled}
                    onChange={(e) =>
                      setForm({ ...form, discord_enabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-emerald-400"
                  />
                  Enabled
                </label>
              </div>
              <input
                type="url"
                value={form.discord_webhook_url}
                onChange={(e) =>
                  setForm({ ...form, discord_webhook_url: e.target.value })
                }
                placeholder="https://discord.com/api/webhooks/..."
                className="mt-2 w-full rounded-lg border border-[#2c463a] bg-[#08120e] px-3 py-2 font-mono text-xs text-white placeholder:text-emerald-100/35 focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          {feedback && (
            <div className="flex items-center gap-2 rounded-lg border border-[#345143] bg-[#14261f] px-3 py-2 text-xs text-emerald-50">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {testOutput && (
            <div className="rounded-xl border border-[#2c463a] bg-[#10201a] p-3 space-y-1.5">
              <div className="text-xs font-bold text-white">Test Results:</div>
              {testOutput.length === 0 ? (
                <p className="text-xs text-emerald-100/65">No enabled channels ran.</p>
              ) : (
                testOutput.map((r, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 text-xs">
                    <span className="capitalize text-emerald-100/80">
                      {r.person} ({r.channel})
                    </span>
                    <span
                      className={
                        r.status === "sent"
                          ? "text-emerald-300"
                          : r.status === "failed"
                            ? "text-rose-300"
                            : "text-amber-300"
                      }
                    >
                      {r.status}: {r.detail}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {recentReminders.length > 0 && (
            <div className="rounded-xl border border-[#2c463a] bg-[#10201a] p-3">
              <div className="mb-2 text-xs font-bold text-emerald-100">
                Recent Reminder History
              </div>
              <div className="max-h-28 space-y-1 overflow-y-auto text-[11px] text-emerald-100/65">
                {recentReminders.slice(0, 6).map((log) => (
                  <div key={log.id} className="flex items-center justify-between gap-2">
                    <span className="capitalize">
                      {log.log_date} · {log.person} · {log.channel}
                    </span>
                    <span
                      className={
                        log.status === "sent" ? "text-emerald-400" : "text-rose-400"
                      }
                    >
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#253c31] pt-4">
            <button
              type="button"
              disabled={testing || saving}
              onClick={handleTestReminder}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50"
            >
              {testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>Save &amp; Send Test Alert</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#345143] px-4 py-2 text-xs font-bold text-emerald-100/80 hover:bg-[#172922] cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300 cursor-pointer disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Settings</span>
              </button>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-[#23382e] bg-[#08120e] p-3 text-[11px] text-emerald-100/65">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <p>
              Daily evening reminders trigger via{" "}
              <code className="text-emerald-100">/api/reminders/run</code> at your configured cutoff time.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
