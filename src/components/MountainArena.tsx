"use client";

import { Component, useEffect, useState, type ReactNode } from "react";
import {
  Bell,
  Bot,
  Check,
  ChevronDown,
  Flame,
  Loader2,
  Moon,
  Mountain,
  RefreshCw,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { nextCampLabel } from "@/lib/camps";
import type { Person, PersonStats, WorkoutStatus } from "@/lib/types";
import { Mountain3DCanvas, type CameraFocus } from "./Mountain3DCanvas";
import { MountainFallback } from "./MountainFallback";

/** True only if this browser can actually create a WebGL context. */
function webglSupported(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

/** If the 3D scene throws for any reason, swap in the 2D mountain. */
class MountainErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.warn("3D mountain failed, using 2D fallback:", error.message);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

interface MountainArenaProps {
  stats: Record<Person, PersonStats>;
  today: string;
  currentTimeInZone: string;
  savingKey: string | null;
  sfxEnabled: boolean;
  refreshing: boolean;
  scrollProgressRef: React.MutableRefObject<number>;
  hudFadeOpacity: number;
  onToggleSfx: () => void;
  onRefresh: () => void;
  onOpenSettings: () => void;
  onQuickStatus: (person: Person, status: WorkoutStatus) => void;
  onOpenCoach: (person: Person) => void;
  onScrollToLogs: () => void;
}

function FloatingHudCard({
  person,
  label,
  stat,
  today,
  isSaving,
  onQuickStatus,
  onFocusCamera,
  onOpenCoach,
}: {
  person: Person;
  label: string;
  stat: PersonStats;
  today: string;
  isSaving: boolean;
  onQuickStatus: (person: Person, status: WorkoutStatus) => void;
  onFocusCamera: () => void;
  onOpenCoach: (person: Person) => void;
}) {
  const isPreetam = person === "preetam";
  const isDone = stat.todayStatus === "done";
  const isRest = stat.todayStatus === "rest";

  return (
    <div
      className={`pointer-events-auto rounded-2xl border bg-[#0d1915]/76 p-3.5 shadow-[0_12px_32px_rgba(4,12,9,0.55)] backdrop-blur-md ${
        isPreetam ? "border-amber-400/45" : "border-sky-400/45"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onFocusCamera}
          className="group flex items-center gap-2 text-left cursor-pointer"
          title={`Focus 3D camera on ${label}`}
        >
          <span
            className={`h-2.5 w-2.5 rounded-full shadow-sm ${
              isPreetam
                ? "bg-amber-400 shadow-amber-400/60"
                : "bg-sky-400 shadow-sky-400/60"
            }`}
          />
          <span
            className="text-base font-bold tracking-tight text-white group-hover:text-emerald-200"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {label}
          </span>
        </button>

        <span
          className={`rounded-lg border px-2 py-0.5 font-mono text-[11px] font-bold ${
            isPreetam
              ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
              : "border-sky-400/35 bg-sky-500/15 text-sky-200"
          }`}
        >
          {stat.altitude.toFixed(1)} / 180
        </span>
      </div>

      <div className="mt-1.5 flex items-center gap-3 text-xs text-emerald-100/80">
        <span className="font-semibold text-white">
          {stat.totalWorkouts} {stat.totalWorkouts === 1 ? "day" : "days"}
        </span>
        <span className="text-emerald-200/40">·</span>
        <span className="inline-flex items-center gap-1 font-mono text-amber-300">
          <Flame className="h-3.5 w-3.5" />
          {stat.currentStreak}d streak
        </span>
      </div>

      <div className="mt-1 text-[11px] font-medium text-emerald-100/65">
        ⛺ {nextCampLabel(stat.altitude)}
      </div>

      <div className="mt-3 flex items-center gap-1.5">
        <button
          type="button"
          disabled={isSaving}
          onClick={() => onQuickStatus(person, isDone ? "pending" : "done")}
          title={`Check off today (${today})`}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
            isDone
              ? isPreetam
                ? "border-amber-300 bg-amber-400 text-slate-950"
                : "border-sky-300 bg-sky-400 text-slate-950"
              : "border-[#3c594b] bg-[#162821]/85 text-emerald-50 hover:bg-[#1f372e]"
          }`}
        >
          {isSaving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
          )}
          <span>{isDone ? "Climbed ✓" : "Workout"}</span>
        </button>

        <button
          type="button"
          disabled={isSaving}
          onClick={() => onQuickStatus(person, isRest ? "pending" : "rest")}
          title="Mark Rest Day"
          className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
            isRest
              ? "border-emerald-400/70 bg-emerald-500/25 text-emerald-100"
              : "border-[#354f43] bg-[#101e19]/75 text-emerald-100/80 hover:bg-[#192d25]"
          }`}
        >
          <Moon className="h-3.5 w-3.5" />
          <span>Rest</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenCoach(person)}
          title={`Ask ${label}'s Trainer`}
          className="inline-flex items-center justify-center rounded-xl border border-[#354f43] bg-[#101e19]/75 p-1.5 text-emerald-100 hover:bg-[#192d25] cursor-pointer"
        >
          <Bot className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function MountainArena({
  stats,
  today,
  currentTimeInZone,
  savingKey,
  sfxEnabled,
  refreshing,
  scrollProgressRef,
  hudFadeOpacity,
  onToggleSfx,
  onRefresh,
  onOpenSettings,
  onQuickStatus,
  onOpenCoach,
  onScrollToLogs,
}: MountainArenaProps) {
  const [cameraFocus, setCameraFocus] = useState<CameraFocus>("overview");
  const [zoomSignal, setZoomSignal] = useState({ seq: 0, delta: 0 });
  // null = not checked yet (SSR/first paint), then true/false.
  const [canRender3D, setCanRender3D] = useState<boolean | null>(null);

  useEffect(() => {
    // Browser-only capability check; must run after mount so the first
    // client render matches SSR (which renders the 2D fallback).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanRender3D(webglSupported());
  }, []);

  const nudgeZoom = (delta: number) => {
    setZoomSignal((prev) => ({ seq: prev.seq + 1, delta }));
  };

  return (
    <>
      {/* Fixed Full-Viewport Mountain & Forest Backdrop (never breaks on scroll!) */}
      <div className="fixed inset-0 z-0">
        {canRender3D ? (
          <MountainErrorBoundary
            fallback={
              <MountainFallback
                preetamAltitude={stats.preetam.altitude}
                rahityaAltitude={stats.rahitya.altitude}
                onSelectClimber={(p) => setCameraFocus(p)}
              />
            }
          >
            <Mountain3DCanvas
              preetamAltitude={stats.preetam.altitude}
              rahityaAltitude={stats.rahitya.altitude}
              cameraFocus={cameraFocus}
              zoomDeltaSignal={zoomSignal}
              scrollProgressRef={scrollProgressRef}
              onSelectClimber={(p) => setCameraFocus(p)}
            />
          </MountainErrorBoundary>
        ) : (
          <MountainFallback
            preetamAltitude={stats.preetam.altitude}
            rahityaAltitude={stats.rahitya.altitude}
            onSelectClimber={(p) => setCameraFocus(p)}
          />
        )}
      </div>

      {/* Smooth Forest-Mist Veil that deepens organically as you scroll into the logs */}
      <div
        aria-hidden="true"
        style={{ opacity: Math.min(0.84, (1 - hudFadeOpacity) * 0.92) }}
        className="pointer-events-none fixed inset-0 z-[5] bg-gradient-to-b from-[#091410]/70 via-[#0b1713]/82 to-[#09120f]/94 transition-opacity duration-150"
      />

      {/* 100vh Interactive Hero Spacer & Floating Top HUD */}
      <section
        aria-label="Full-Screen 3D Mountain Ascent"
        className="pointer-events-none relative z-10 h-screen min-h-[620px] w-full"
      >
        <div
          style={{ opacity: hudFadeOpacity }}
          className="inset-x-0 top-0 p-3 transition-opacity duration-150 sm:p-5"
        >
          <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-3 lg:grid-cols-[270px_1fr_270px] lg:items-start">
            <FloatingHudCard
              person="preetam"
              label="Preetam"
              stat={stats.preetam}
              today={today}
              isSaving={savingKey === `preetam:${today}`}
              onQuickStatus={onQuickStatus}
              onFocusCamera={() => setCameraFocus("preetam")}
              onOpenCoach={onOpenCoach}
            />

            <div className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#3c594b]/60 bg-[#0d1915]/76 px-3.5 py-2 shadow-xl backdrop-blur-md">
              <div className="flex items-center gap-2 pr-1">
                <Mountain className="h-4 w-4 text-emerald-300" />
                <span
                  className="text-xs font-bold tracking-wide text-white sm:text-sm"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  Ascent 180
                </span>
                <span className="hidden sm:inline font-mono text-[11px] text-emerald-100/75">
                  {today} · {currentTimeInZone}
                </span>
              </div>

              <div className="flex items-center rounded-xl border border-[#354f43] bg-[#0a1410]/80 p-0.5 text-[11px] font-semibold">
                {(["overview", "preetam", "rahitya", "summit"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setCameraFocus(mode)}
                    className={`rounded-lg px-2.5 py-1 capitalize transition-colors cursor-pointer ${
                      cameraFocus === mode
                        ? "bg-emerald-500/25 text-white"
                        : "text-emerald-100/75 hover:text-white"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => nudgeZoom(-8)}
                  className="rounded-xl border border-[#354f43] bg-[#0a1410]/70 p-1.5 text-emerald-100 hover:bg-[#192d25] cursor-pointer"
                  title="Zoom in"
                  aria-label="Zoom in 3D view"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => nudgeZoom(8)}
                  className="rounded-xl border border-[#354f43] bg-[#0a1410]/70 p-1.5 text-emerald-100 hover:bg-[#192d25] cursor-pointer"
                  title="Zoom out"
                  aria-label="Zoom out 3D view"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onToggleSfx}
                  className="rounded-xl border border-[#354f43] bg-[#0a1410]/70 p-1.5 text-emerald-100 hover:bg-[#192d25] cursor-pointer"
                  title={sfxEnabled ? "Mute SFX" : "Unmute SFX"}
                  aria-label="Toggle sound effects"
                >
                  {sfxEnabled ? (
                    <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 text-slate-500" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={refreshing}
                  className="rounded-xl border border-[#354f43] bg-[#0a1410]/70 p-1.5 text-emerald-100 hover:bg-[#192d25] cursor-pointer disabled:opacity-50"
                  title="Refresh synced progress"
                  aria-label="Refresh progress"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/30 cursor-pointer"
                >
                  <Bell className="h-3 w-3" />
                  <span className="hidden sm:inline">Setup</span>
                </button>
              </div>
            </div>

            <FloatingHudCard
              person="rahitya"
              label="Rahitya"
              stat={stats.rahitya}
              today={today}
              isSaving={savingKey === `rahitya:${today}`}
              onQuickStatus={onQuickStatus}
              onFocusCamera={() => setCameraFocus("rahitya")}
              onOpenCoach={onOpenCoach}
            />
          </div>
        </div>

        {/* Minimal Scroll Arrow Cue */}
        <div
          style={{ opacity: hudFadeOpacity }}
          className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center transition-opacity duration-150"
        >
          <button
            type="button"
            onClick={onScrollToLogs}
            aria-label="Scroll down to calendar and daily logs"
            className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-[#3c594b] bg-[#0d1915]/75 text-emerald-100 shadow-lg backdrop-blur-md transition-transform hover:scale-110 cursor-pointer"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      </section>
    </>
  );
}
