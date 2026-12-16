import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { currentCamp, nextCampLabel } from "@/lib/camps";
import { computePersonStats, diffDays, getNowInTimezone } from "@/lib/dates";
import { getTrackerState } from "@/lib/storage";
import type { Person } from "@/lib/types";

/**
 * Shareable progress card (1080×1350, story-friendly).
 * GET /api/share-card?person=preetam|rahitya
 * Rendered server-side from live tracker data.
 */
export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const person: Person =
    url.searchParams.get("person") === "rahitya" ? "rahitya" : "preetam";
  const label = person === "preetam" ? "Preetam" : "Rahitya";
  const accent = person === "preetam" ? "#fbbf24" : "#38bdf8";

  const state = await getTrackerState();
  const { date: today } = getNowInTimezone(state.settings.timezone);
  const stats = computePersonStats(
    person,
    state.logs,
    state.encounters,
    state.settings.start_date,
    today,
  );
  const dayNumber = Math.max(1, diffDays(state.settings.start_date, today) + 1);
  const pct = Math.min(100, (stats.altitude / 180) * 100);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#0b1512",
          color: "#edf5f0",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Mountain backdrop */}
        <svg
          width="1080"
          height="1350"
          viewBox="0 0 1080 1350"
          style={{ position: "absolute", top: 0, left: 0 }}
        >
          <circle cx="830" cy="240" r="90" fill="#fbbf24" opacity="0.9" />
          <polygon points="60,1350 420,520 700,1350" fill="#173442" />
          <polygon points="240,1350 580,380 940,1350" fill="#104030" />
          <polygon
            points="520,490 580,380 640,490 605,450 580,490 555,450"
            fill="#edf5f0"
          />
          <line x1="580" y1="380" x2="580" y2="300" stroke="#edf5f0" strokeWidth="8" />
          <polygon points="580,300 680,320 580,345" fill="#f59e0b" />
        </svg>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            padding: "72px 80px",
            position: "relative",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              fontSize: 34,
              fontWeight: 700,
              letterSpacing: 4,
              color: "#a7f3d0",
            }}
          >
            ASCENT 180
          </div>
          <div style={{ fontSize: 30, color: "#9fc4b2", marginTop: 8 }}>
            {`Day ${dayNumber} of 180 · ${currentCamp(stats.altitude).name}`}
          </div>

          <div
            style={{
              fontSize: 110,
              fontWeight: 800,
              marginTop: 90,
              color: accent,
            }}
          >
            {label}
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
            <div style={{ fontSize: 190, fontWeight: 800, lineHeight: 1 }}>
              {stats.altitude.toFixed(1)}
            </div>
            <div style={{ fontSize: 44, color: "#9fc4b2" }}>/ 180 steps</div>
          </div>

          {/* Progress bar */}
          <div
            style={{
              display: "flex",
              width: "100%",
              height: 26,
              borderRadius: 13,
              backgroundColor: "#1a2c24",
              marginTop: 44,
            }}
          >
            <div
              style={{
                width: `${Math.max(pct, 2)}%`,
                height: "100%",
                borderRadius: 13,
                backgroundColor: accent,
              }}
            />
          </div>
          <div style={{ fontSize: 32, color: "#cdeadd", marginTop: 20 }}>
            {`⛺ ${nextCampLabel(stats.altitude)}`}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 24,
            padding: "0 80px",
            marginTop: "auto",
            marginBottom: 80,
            position: "relative",
          }}
        >
          {[
            { value: `${stats.currentStreak}d`, label: "streak" },
            { value: `${stats.totalWorkouts}`, label: "workouts" },
            { value: `${stats.consistencyPct}%`, label: "consistency" },
            { value: `${stats.enemiesDefeated}`, label: "enemies slain" },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                flex: 1,
                backgroundColor: "rgba(13,25,21,0.88)",
                border: "2px solid #2f493d",
                borderRadius: 24,
                padding: "28px 8px",
              }}
            >
              <div style={{ fontSize: 56, fontWeight: 800 }}>{item.value}</div>
              <div style={{ fontSize: 25, color: "#9fc4b2", marginTop: 6 }}>
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
    { width: 1080, height: 1350 },
  );
}
