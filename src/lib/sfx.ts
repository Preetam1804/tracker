"use client";

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === "suspended") void audioCtx.resume();
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType, delay = 0, gainVal = 0.08) {
  const ctx = getCtx();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playGameSfx(event: "climb" | "defeat" | "knockback" | "summon", enabled: boolean) {
  if (!enabled) return;
  try {
    if (event === "climb") {
      playTone(440, 0.14, "triangle", 0, 0.07);
      playTone(554.37, 0.16, "triangle", 0.08, 0.07);
      playTone(659.25, 0.24, "triangle", 0.16, 0.08);
    } else if (event === "defeat") {
      playTone(329.63, 0.1, "sawtooth", 0, 0.05);
      playTone(523.25, 0.14, "triangle", 0.07, 0.08);
      playTone(783.99, 0.28, "triangle", 0.15, 0.09);
    } else if (event === "knockback") {
      playTone(220, 0.18, "sawtooth", 0, 0.07);
      playTone(146.83, 0.28, "sawtooth", 0.12, 0.07);
    } else if (event === "summon") {
      playTone(293.66, 0.14, "triangle", 0, 0.06);
      playTone(440, 0.22, "triangle", 0.1, 0.07);
    }
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}
