import { ImageResponse } from "next/og";

export const alt = "Ascent 180 — Preetam × Rahitya 180-day summit workout tracker";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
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
        <svg
          width="1200"
          height="630"
          viewBox="0 0 1200 630"
          style={{ position: "absolute", top: 0, left: 0 }}
        >
          <circle cx="1010" cy="120" r="64" fill="#fbbf24" opacity="0.9" />
          <polygon points="520,630 820,180 1060,630" fill="#173442" />
          <polygon points="660,630 940,120 1200,630" fill="#104030" />
          <polygon points="900,196 940,120 980,196 958,168 940,196 922,168" fill="#edf5f0" />
          <line x1="940" y1="120" x2="940" y2="64" stroke="#edf5f0" strokeWidth="6" />
          <polygon points="940,64 1010,78 940,94" fill="#f59e0b" />
          <circle cx="760" cy="560" r="13" fill="#fbbf24" />
          <circle cx="800" cy="470" r="13" fill="#fbbf24" />
          <circle cx="845" cy="380" r="13" fill="#fbbf24" />
          <circle cx="1080" cy="560" r="13" fill="#38bdf8" />
          <circle cx="1045" cy="470" r="13" fill="#38bdf8" />
          <circle cx="1010" cy="380" r="13" fill="#38bdf8" />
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
              fontSize: 30,
              fontWeight: 700,
              letterSpacing: 6,
              color: "#a7f3d0",
            }}
          >
            180 DAYS · ONE SUMMIT
          </div>
          <div style={{ fontSize: 104, fontWeight: 800, marginTop: 24 }}>
            Ascent 180
          </div>
          <div
            style={{
              display: "flex",
              gap: 14,
              fontSize: 42,
              color: "#cdeadd",
              marginTop: 16,
            }}
          >
            <span style={{ color: "#fbbf24", fontWeight: 700 }}>Preetam</span>
            <span>×</span>
            <span style={{ color: "#38bdf8", fontWeight: 700 }}>Rahitya</span>
          </div>
          <div
            style={{
              fontSize: 30,
              color: "#9fc4b2",
              marginTop: 28,
              maxWidth: 620,
              lineHeight: 1.45,
            }}
          >
            Daily workouts, enemy ambushes, weekly duels — climb together or
            get knocked back down the mountain.
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
