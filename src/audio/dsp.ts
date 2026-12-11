/** Pure sound maths with no Web Audio in it, so it is unit-tested in Node. */
import type { Envelope } from './format';

export const MIN_RELEASE = 0.004;
/** Exponential ramps cannot reach zero, so they aim here (about -80 dB). */
export const FLOOR = 0.0001;

export function clamp(x: number, lo: number, hi: number): number {
  if (!Number.isFinite(x)) return lo;
  return x < lo ? lo : x > hi ? hi : x;
}
export const clamp01 = (x: number): number => clamp(x, 0, 1);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function midiToHz(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}
export function semitoneRatio(semis: number): number {
  return Math.pow(2, semis / 12);
}
export function centsRatio(cents: number): number {
  return Math.pow(2, cents / 1200);
}
export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}
export function stepSeconds(bpm: number, stepsPerBeat: number): number {
  return 60 / (bpm * stepsPerBeat);
}

const PITCH_CLASS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** 'C4' is 60. Accepts sharps and flats: 'F#3', 'Bb2'. */
export function noteToMidi(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`Bad note name "${name}"`);
  const pc = PITCH_CLASS[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 12 * (Number(m[3]) + 1) + pc;
}
export function midiToName(midi: number): string {
  const n = Math.round(midi);
  return `${NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Knuth's Poisson sampler; only used for small means (a few events per tick). */
export function poisson(mean: number, rand: () => number): number {
  if (!(mean > 0)) return 0;
  const limit = Math.exp(-Math.min(mean, 30));
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rand();
  } while (p > limit && k < 60);
  return k - 1;
}

// ---- Envelopes --------------------------------------------------------------

export interface EnvPoint { t: number; v: number }

/** Level (0..1) of an ADSR at time `t`, with the key released at `gate`. */
export function adsrLevel(env: Envelope, t: number, gate: number): number {
  if (!(t >= 0)) return 0;
  const a = Math.max(env.a, 0);
  const d = Math.max(env.d, 0);
  const s = clamp01(env.s);
  const r = Math.max(env.r, MIN_RELEASE);
  const held = (x: number): number => (x < a ? x / a : x < a + d ? 1 - (1 - s) * ((x - a) / d) : s);
  if (t <= gate) return held(t);
  const k = (t - gate) / r;
  return k >= 1 - 1e-9 ? 0 : held(gate) * (1 - k);
}

/** The ADSR as straight-line segments (exact, since every stage is linear). Ends at 0. */
export function adsrBreakpoints(env: Envelope, gate: number): EnvPoint[] {
  const a = Math.max(env.a, 0);
  const d = Math.max(env.d, 0);
  const r = Math.max(env.r, MIN_RELEASE);
  const g = Math.max(gate, 0.005);
  const times = [0, a, a + d].filter((t) => t < g);
  times.push(g, g + r);
  const out: EnvPoint[] = [];
  for (const t of times) {
    if (out.length > 0 && t - out[out.length - 1]!.t < 1e-5) continue;
    out.push({ t, v: adsrLevel(env, t, g) });
  }
  return out;
}

/** Fourier coefficients of a pulse wave of the given duty, for createPeriodicWave. */
export function pulseCoefficients(duty: number, harmonics: number): { real: Float32Array; imag: Float32Array } {
  const d = clamp(duty, 0.02, 0.5);
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let k = 1; k <= harmonics; k++) {
    const w = 2 * Math.PI * k * d;
    real[k] = (2 / (k * Math.PI)) * Math.sin(w);
    imag[k] = (2 / (k * Math.PI)) * (1 - Math.cos(w));
  }
  return { real, imag };
}

// ---- Crowd mapping ------------------------------------------------------------

export interface BedParams {
  /** Gain of the continuous murmur. */
  murmur: number;
  /** Centre of the murmur's upper band, Hz. */
  brightHz: number;
  chatterPerSec: number;
  chatterVol: number;
  clapPerSec: number;
  clapVol: number;
}

/** 0 is a quiet county ground, 1 is a packed final. */
export function bedParams(level: number): BedParams {
  const l = clamp01(level);
  return {
    murmur: 0.08 + 0.3 * Math.pow(l, 1.3),
    brightHz: 420 + 700 * l,
    chatterPerSec: 0.7 + 6 * l,
    chatterVol: 0.05 + 0.13 * l,
    clapPerSec: 0.12 + 3.2 * Math.pow(l, 1.6),
    clapVol: 0.04 + 0.1 * l,
  };
}

/**
 * Times (seconds from 0) of `n` claps spread over `dur`, thickest in the middle
 * when `swell` is true (an applause), otherwise front-loaded (a roar's claps).
 */
export function clapTimes(n: number, dur: number, swell: boolean, rand: () => number): number[] {
  const out: number[] = [];
  const count = Math.max(0, Math.floor(n));
  for (let i = 0; i < count; i++) {
    const u = rand();
    // Sum of two uniforms gives a bump; squaring skews towards the start.
    const x = swell ? (u + rand()) / 2 : u * u;
    out.push(x * dur);
  }
  return out.sort((a, b) => a - b);
}
