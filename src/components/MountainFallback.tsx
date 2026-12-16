"use client";

import { Flag } from "lucide-react";
import { CAMPS } from "@/lib/camps";
import type { Person } from "@/lib/types";

/**
 * 2D fallback for the mountain scene, shown when WebGL is unavailable
 * (old devices, disabled GPU, some in-app browsers) or the 3D canvas
 * crashes. The app must never die just because the mountain can't render.
 */

interface MountainFallbackProps {
  preetamAltitude: number;
  rahityaAltitude: number;
  onSelectClimber?: (person: Person) => void;
}

/** Point on a quadratic bezier, in % coordinates. */
function trailPoint(person: Person, t: number): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const side = person === "preetam" ? -1 : 1;
  const p0 = { x: 50 + side * 34, y: 94 };
  const p1 = { x: 50 + side * 26, y: 42 };
  const p2 = { x: 50, y: 10 };
  const u = 1 - clamped;
  return {
    x: u * u * p0.x + 2 * u * clamped * p1.x + clamped * clamped * p2.x,
    y: u * u * p0.y + 2 * u * clamped * p1.y + clamped * clamped * p2.y,
  };
}

function trailPath(person: Person): string {
  const side = person === "preetam" ? -1 : 1;
  return `M ${50 + side * 34} 94 Q ${50 + side * 26} 42 50 10`;
}

function ClimberMarker({
  person,
  label,
  altitude,
  onSelect,
}: {
  person: Person;
  label: string;
  altitude: number;
  onSelect?: (person: Person) => void;
}) {
  const isPreetam = person === "preetam";
  const pos = trailPoint(person, altitude / 180);
  return (
    <button
      type="button"
      onClick={() => onSelect?.(person)}
      aria-label={`${label} at ${altitude.toFixed(1)} of 180 steps`}
      className="group absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center cursor-pointer"
      style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
    >
      <span
        className={`block h-11 w-11 overflow-hidden rounded-full border-2 shadow-[0_6px_20px_rgba(0,0,0,0.55)] transition-transform group-hover:scale-110 sm:h-14 sm:w-14 ${
          isPreetam ? "border-amber-300" : "border-sky-300"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={isPreetam ? "/game/preetam-portrait.jpg" : "/game/rahitya-portrait.jpg"}
          alt={label}
          className="h-full w-full object-cover"
          draggable={false}
        />
      </span>
      <span
        className={`mt-1 block whitespace-nowrap rounded-lg border px-2 py-0.5 text-[11px] font-bold tracking-wide shadow-lg backdrop-blur-md ${
          isPreetam
            ? "border-amber-400/75 bg-[#0e1a16]/85 text-amber-200"
            : "border-sky-400/75 bg-[#0e1a16]/85 text-sky-200"
        }`}
      >
        {label} · {altitude.toFixed(1)}d
      </span>
    </button>
  );
}

export function MountainFallback({
  preetamAltitude,
  rahityaAltitude,
  onSelectClimber,
}: MountainFallbackProps) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b1512]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/game/mountain-bg.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover"
        draggable={false}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#0b1512]/55 via-transparent to-[#0b1512]/85"
      />

      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {(["preetam", "rahitya"] as const).map((person) => (
          <path
            key={person}
            d={trailPath(person)}
            fill="none"
            stroke={person === "preetam" ? "#fbbf24" : "#38bdf8"}
            strokeWidth="0.45"
            strokeDasharray="1.6 1.4"
            strokeLinecap="round"
            opacity="0.75"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      {/* Camp markers (HTML so they stay round at any aspect ratio) */}
      {(["preetam", "rahitya"] as const).flatMap((person) =>
        CAMPS.slice(1, -1).map((camp) => {
          const pos = trailPoint(person, camp.altitude / 180);
          return (
            <span
              key={`${person}-${camp.altitude}`}
              title={camp.name}
              aria-hidden="true"
              className="absolute z-[5] h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-200/80 bg-[#0e1a16]"
              style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
            />
          );
        }),
      )}

      {/* Summit flag */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-[10%] z-10 flex -translate-x-1/2 -translate-y-full flex-col items-center"
      >
        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/60 bg-[#0e1a16]/85 px-2 py-0.5 text-[11px] font-bold tracking-wide text-emerald-200 shadow-lg backdrop-blur-md">
          <Flag className="h-3 w-3" /> Summit · Day 180
        </span>
      </div>

      <ClimberMarker
        person="preetam"
        label="Preetam"
        altitude={preetamAltitude}
        onSelect={onSelectClimber}
      />
      <ClimberMarker
        person="rahitya"
        label="Rahitya"
        altitude={rahityaAltitude}
        onSelect={onSelectClimber}
      />
    </div>
  );
}
