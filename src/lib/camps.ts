/** Milestone camps on the 180-step ascent, one every 30 days. */
export interface Camp {
  altitude: number;
  name: string;
}

export const CAMPS: Camp[] = [
  { altitude: 0, name: "Base Camp" },
  { altitude: 30, name: "Camp I · Pine Ridge" },
  { altitude: 60, name: "Camp II · Glacier Gate" },
  { altitude: 90, name: "Camp III · Halfway Col" },
  { altitude: 120, name: "Camp IV · Storm Wall" },
  { altitude: 150, name: "Camp V · Death Zone" },
  { altitude: 180, name: "Summit" },
];

/** The camp a climber is currently at or has most recently passed. */
export function currentCamp(altitude: number): Camp {
  let camp = CAMPS[0];
  for (const c of CAMPS) {
    if (altitude >= c.altitude) camp = c;
  }
  return camp;
}

/** Next camp ahead, or null once the summit is reached. */
export function nextCamp(altitude: number): Camp | null {
  return CAMPS.find((c) => c.altitude > altitude) ?? null;
}

/** Short label like "Camp I in 28 steps" / "Summit reached 🏔️". */
export function nextCampLabel(altitude: number): string {
  const next = nextCamp(altitude);
  if (!next) return "Summit reached 🏔️";
  const steps = Math.ceil(next.altitude - altitude);
  return `${next.name} in ${steps} step${steps === 1 ? "" : "s"}`;
}
