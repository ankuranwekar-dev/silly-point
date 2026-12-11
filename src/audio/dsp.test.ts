import { describe, expect, it } from 'vitest';
import {
  adsrBreakpoints, adsrLevel, bedParams, centsRatio, clamp, clapTimes, dbToGain, midiToHz, midiToName, mulberry32,
  noteToMidi, poisson, pulseCoefficients, semitoneRatio, stepSeconds,
} from './dsp';
import { fadeGain } from './schedule';

const finite = (xs: Iterable<number>): boolean => [...xs].every((x) => Number.isFinite(x));

describe('pitch helpers', () => {
  it('maps notes and frequencies', () => {
    expect(noteToMidi('C4')).toBe(60);
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('Bb2')).toBe(46);
    expect(noteToMidi('F#5')).toBe(78);
    expect(midiToHz(69)).toBeCloseTo(440, 6);
    expect(midiToHz(81)).toBeCloseTo(880, 6);
    expect(midiToName(61)).toBe('C#4');
    expect(() => noteToMidi('H4')).toThrow();
  });
  it('round-trips names', () => {
    for (let m = 24; m <= 100; m++) expect(noteToMidi(midiToName(m))).toBe(m);
  });
  it('ratios and tempo are finite and sensible', () => {
    expect(semitoneRatio(12)).toBeCloseTo(2, 9);
    expect(centsRatio(1200)).toBeCloseTo(2, 9);
    expect(dbToGain(-6)).toBeCloseTo(0.501, 2);
    expect(stepSeconds(120, 4)).toBeCloseTo(0.125, 9);
    for (const x of [-1e9, -1, 0, 1, 1e9, NaN, Infinity]) expect(Number.isFinite(clamp(x, 0, 1))).toBe(true);
  });
});

describe('envelopes', () => {
  const env = { a: 0.01, d: 0.1, s: 0.5, r: 0.2 };
  it('rises, decays to sustain, releases to zero', () => {
    expect(adsrLevel(env, 0, 1)).toBe(0);
    expect(adsrLevel(env, 0.01, 1)).toBeCloseTo(1, 9);
    expect(adsrLevel(env, 0.11, 1)).toBeCloseTo(0.5, 9);
    expect(adsrLevel(env, 0.5, 1)).toBeCloseTo(0.5, 9);
    expect(adsrLevel(env, 1.1, 1)).toBeCloseTo(0.25, 9);
    expect(adsrLevel(env, 1.2, 1)).toBe(0);
    expect(adsrLevel(env, 5, 1)).toBe(0);
  });
  it('breakpoints are ordered, finite and end at zero, even for very short notes', () => {
    for (const gate of [0, 0.001, 0.005, 0.02, 0.05, 0.3, 4]) {
      for (const e of [env, { a: 0, d: 0, s: 1, r: 0 }, { a: 0.3, d: 0.3, s: 0, r: 0.5 }]) {
        const pts = adsrBreakpoints(e, gate);
        expect(finite(pts.flatMap((p) => [p.t, p.v]))).toBe(true);
        for (let i = 1; i < pts.length; i++) expect(pts[i]!.t).toBeGreaterThan(pts[i - 1]!.t);
        expect(pts[pts.length - 1]!.v).toBe(0);
        expect(pts.every((p) => p.v >= 0 && p.v <= 1.0000001)).toBe(true);
      }
    }
  });
  it('a note released mid-attack releases from where it got to', () => {
    const pts = adsrBreakpoints({ a: 0.4, d: 0.1, s: 0.5, r: 0.1 }, 0.2);
    const atGate = pts.find((p) => Math.abs(p.t - 0.2) < 1e-9)!;
    expect(atGate.v).toBeCloseTo(0.5, 9);
  });
});

describe('pulse wave coefficients', () => {
  it('are finite, and a 50% pulse has only odd sine harmonics (a square)', () => {
    for (const duty of [0.05, 0.125, 0.25, 0.5, 0.9]) {
      const { real, imag } = pulseCoefficients(duty, 48);
      expect(finite(real)).toBe(true);
      expect(finite(imag)).toBe(true);
      expect(real[0]).toBe(0);
    }
    const sq = pulseCoefficients(0.5, 16);
    expect(Math.abs(sq.real[1]!)).toBeLessThan(1e-6);
    expect(sq.imag[1]!).toBeCloseTo(4 / Math.PI, 5);
    expect(Math.abs(sq.imag[2]!)).toBeLessThan(1e-6);
    expect(sq.imag[3]!).toBeCloseTo(4 / (3 * Math.PI), 5);
  });
});

describe('fades', () => {
  it('moves linearly and clamps at both ends', () => {
    expect(fadeGain(0, 2, 0, 1)).toBe(0);
    expect(fadeGain(1, 2, 0, 1)).toBeCloseTo(0.5, 9);
    expect(fadeGain(2, 2, 0, 1)).toBe(1);
    expect(fadeGain(9, 2, 0, 1)).toBe(1);
    expect(fadeGain(-3, 2, 0, 1)).toBe(0);
    expect(fadeGain(1, 0, 0.3, 0.9)).toBe(0.9);
    expect(fadeGain(1, 2, 1, 0)).toBeCloseTo(0.5, 9);
  });
});

describe('crowd maths', () => {
  it('bed parameters grow with level and stay finite for any input', () => {
    const lo = bedParams(0);
    const hi = bedParams(1);
    expect(hi.murmur).toBeGreaterThan(lo.murmur);
    expect(hi.chatterPerSec).toBeGreaterThan(lo.chatterPerSec);
    expect(hi.clapPerSec).toBeGreaterThan(lo.clapPerSec);
    for (const l of [-5, 0, 0.3, 1, 7, NaN, Infinity]) expect(finite(Object.values(bedParams(l)))).toBe(true);
  });
  it('claps land inside their window, sorted; applause is denser in the middle', () => {
    const r = mulberry32(5);
    const swell = clapTimes(400, 2, true, r);
    expect(swell.length).toBe(400);
    expect(swell.every((t) => t >= 0 && t <= 2)).toBe(true);
    expect(swell.every((t, i) => i === 0 || t >= swell[i - 1]!)).toBe(true);
    const middle = swell.filter((t) => t > 0.5 && t < 1.5).length;
    expect(middle).toBeGreaterThan(250);
    const roar = clapTimes(400, 2, false, mulberry32(5));
    expect(roar.filter((t) => t < 1).length).toBeGreaterThan(250);
  });
  it('poisson has about the right mean and handles empty means', () => {
    const r = mulberry32(9);
    let sum = 0;
    for (let i = 0; i < 4000; i++) sum += poisson(0.8, r);
    expect(sum / 4000).toBeGreaterThan(0.7);
    expect(sum / 4000).toBeLessThan(0.9);
    expect(poisson(0, r)).toBe(0);
    expect(poisson(NaN, r)).toBe(0);
  });
});
