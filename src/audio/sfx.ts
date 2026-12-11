/**
 * Sound effects, each a small recipe over the synth toolbox. Tuned to read on a phone
 * speaker: the energy sits between 500 Hz and 5 kHz, with a sharp transient on
 * anything that is a hit. `p` is the pitch ratio (1 = as written).
 */
import type { SfxId } from '../core';
import type { Rand, Synth } from './synth';
import { midiToHz, noteToMidi } from './dsp';

export interface SfxCall {
  s: Synth;
  out: AudioNode;
  t: number;
  vol: number;
  p: number;
  rand: Rand;
}

export interface SfxDef {
  /** Random pitch spread as a fraction (0.04 = plus or minus 4%), so repeats differ. */
  vary: number;
  /** Do not retrigger within this many seconds (stops a stuck input from stacking). */
  gap: number;
  play: (c: SfxCall) => void;
}

const def = (vary: number, gap: number, play: (c: SfxCall) => void): SfxDef => ({ vary, gap, play });
const hz = (name: string): number => midiToHz(noteToMidi(name));

/** A little run of notes, each a pulse blip. */
function blips(c: SfxCall, notes: string[], step: number, len: number, vol: number, duty = 0.25): void {
  notes.forEach((n, i) => c.s.tone({ out: c.out, t: c.t + i * step, dur: len, vol: vol * c.vol, wave: duty, f0: hz(n) * c.p, shape: 'gate', attack: 0.003 }));
}

export const SFX: Record<SfxId, SfxDef> = {
  // ---- bat on ball ----------------------------------------------------------
  batClean: def(0.05, 0.03, ({ s, out, t, vol, p }) => {
    s.noiseHit({ out, t, dur: 0.014, vol: 0.9 * vol, filter: { type: 'highpass', f: 2500 * p } });
    s.tone({ out, t, dur: 0.1, vol: 0.8 * vol, f0: 950 * p, f1: 640 * p, sweep: 0.05 });
    s.tone({ out, t, dur: 0.06, vol: 0.45 * vol, f0: 1750 * p, f1: 1350 * p });
    s.tone({ out, t, dur: 0.13, vol: 0.55 * vol, f0: 200 * p, f1: 115 * p });
    s.noiseHit({ out, t, dur: 0.05, vol: 0.3 * vol, filter: { type: 'bandpass', f: 1200 * p, q: 3 } });
  }),
  batBig: def(0.04, 0.05, ({ s, out, t, vol, p }) => {
    s.noiseHit({ out, t, dur: 0.03, vol: 1 * vol, filter: { type: 'highpass', f: 1800 * p } });
    s.tone({ out, t, dur: 0.16, vol: 0.9 * vol, f0: 760 * p, f1: 480 * p, sweep: 0.09 });
    s.tone({ out, t, dur: 0.1, vol: 0.5 * vol, f0: 1500 * p, f1: 1000 * p });
    s.tone({ out, t, dur: 0.22, vol: 0.8 * vol, f0: 150 * p, f1: 70 * p, sweep: 0.12 });
    s.noiseHit({ out, t, dur: 0.22, vol: 0.4 * vol, filter: { type: 'bandpass', f: 1600 * p, q: 1.5 }, shape: 'bell' });
  }),
  batEdge: def(0.06, 0.03, ({ s, out, t, vol, p }) => {
    s.noiseHit({ out, t, dur: 0.012, vol: 0.8 * vol, filter: { type: 'highpass', f: 4200 * p } });
    s.tone({ out, t, dur: 0.045, vol: 0.5 * vol, f0: 2400 * p, f1: 1900 * p });
    s.tone({ out, t: t + 0.004, dur: 0.03, vol: 0.3 * vol, wave: 'triangle', f0: 3300 * p });
  }),
  batBlock: def(0.05, 0.03, ({ s, out, t, vol, p }) => {
    s.noiseHit({ out, t, dur: 0.04, vol: 0.7 * vol, filter: { type: 'lowpass', f: 900 * p } });
    s.tone({ out, t, dur: 0.08, vol: 0.8 * vol, f0: 230 * p, f1: 140 * p });
    s.tone({ out, t, dur: 0.04, vol: 0.3 * vol, f0: 520 * p, f1: 380 * p });
  }),
  swish: def(0.05, 0.1, ({ s, out, t, vol, p }) => {
    s.noiseHit({ out, t, dur: 0.3, vol: 0.6 * vol, shape: 'bell', filter: { type: 'bandpass', f: 500 * p, f1: 2600 * p, q: 1.4 }, filter2: { type: 'highpass', f: 300 } });
  }),

  // ---- ball on things -------------------------------------------------------
  bounce: def(0.08, 0.04, ({ s, out, t, vol, p }) => {
    s.tone({ out, t, dur: 0.09, vol: 0.9 * vol, f0: 170 * p, f1: 85 * p });
    s.noiseHit({ out, t, dur: 0.02, vol: 0.4 * vol, filter: { type: 'lowpass', f: 2200 } });
    s.tone({ out, t, dur: 0.04, vol: 0.3 * vol, f0: 620 * p, f1: 420 * p });
  }),
  padThud: def(0.07, 0.05, ({ s, out, t, vol, p }) => {
    s.noiseHit({ out, t, dur: 0.07, vol: 0.8 * vol, filter: { type: 'lowpass', f: 700 * p } });
    s.tone({ out, t, dur: 0.1, vol: 0.8 * vol, f0: 125 * p, f1: 70 * p });
    s.noiseHit({ out, t, dur: 0.012, vol: 0.3 * vol, filter: { type: 'bandpass', f: 1800, q: 1 } });
  }),
  bodyThud: def(0.07, 0.05, ({ s, out, t, vol, p }) => {
    s.noiseHit({ out, t, dur: 0.09, vol: 0.7 * vol, filter: { type: 'lowpass', f: 450 * p } });
    s.tone({ out, t, dur: 0.14, vol: 0.95 * vol, f0: 100 * p, f1: 55 * p, sweep: 0.1 });
    s.tone({ out, t, dur: 0.06, vol: 0.3 * vol, f0: 300 * p, f1: 200 * p });
  }),
  stumps: def(0.04, 0.2, ({ s, out, t, vol, p, rand }) => {
    // A crack, then a spray of wooden knocks and tinkling bails.
    s.noiseHit({ out, t, dur: 0.03, vol: 0.9 * vol, filter: { type: 'highpass', f: 2000 } });
    s.tone({ out, t, dur: 0.12, vol: 0.7 * vol, f0: 520 * p, f1: 330 * p });
    for (let i = 0; i < 8; i++) {
      const at = t + 0.03 + i * 0.045 + rand() * 0.03;
      const f = (500 + rand() * 1100) * p;
      s.tone({ out, t: at, dur: 0.07, vol: (0.55 - i * 0.04) * vol, f0: f, f1: f * 0.75 });
      s.noiseHit({ out, t: at, dur: 0.012, vol: 0.2 * vol, filter: { type: 'highpass', f: 2500 } });
    }
    for (let i = 0; i < 3; i++) s.tone({ out, t: t + 0.06 + i * 0.09 + rand() * 0.03, dur: 0.09, vol: 0.25 * vol, f0: (2300 + rand() * 900) * p, fm: { ratio: 2.7, index: 1.2, end: 0.1 } });
  }),
  catch: def(0.06, 0.08, ({ s, out, t, vol, p }) => {
    s.noiseHit({ out, t, dur: 0.035, vol: 0.9 * vol, filter: { type: 'bandpass', f: 1600 * p, q: 0.9 } });
    s.tone({ out, t, dur: 0.07, vol: 0.7 * vol, f0: 210 * p, f1: 130 * p });
    s.noiseHit({ out, t: t + 0.05, dur: 0.05, vol: 0.4 * vol, filter: { type: 'bandpass', f: 1100 * p, q: 1 } });
  }),
  gloveTake: def(0.07, 0.06, ({ s, out, t, vol, p }) => {
    s.noiseHit({ out, t, dur: 0.045, vol: 0.7 * vol, filter: { type: 'bandpass', f: 950 * p, q: 0.8 } });
    s.tone({ out, t, dur: 0.08, vol: 0.7 * vol, f0: 150 * p, f1: 95 * p });
  }),
  throw: def(0.08, 0.1, ({ s, out, t, vol, p }) => {
    s.noiseHit({ out, t, dur: 0.18, vol: 0.4 * vol, shape: 'bell', filter: { type: 'bandpass', f: 700 * p, f1: 1900 * p, q: 1.2 } });
    s.tone({ out, t, dur: 0.05, vol: 0.25 * vol, f0: 320 * p, f1: 240 * p });
  }),
  ropeThud: def(0.06, 0.1, ({ s, out, t, vol, p }) => {
    s.tone({ out, t, dur: 0.16, vol: 0.9 * vol, f0: 135 * p, f1: 62 * p, sweep: 0.1 });
    s.noiseHit({ out, t, dur: 0.1, vol: 0.5 * vol, filter: { type: 'lowpass', f: 650 } });
    s.noiseHit({ out, t: t + 0.02, dur: 0.12, vol: 0.18 * vol, filter: { type: 'bandpass', f: 2200 * p, q: 2 } });
  }),
  footsteps: def(0.1, 0.25, ({ s, out, t, vol, p, rand }) => {
    for (let i = 0; i < 4; i++) {
      const at = t + i * 0.17 + rand() * 0.015;
      s.noiseHit({ out, t: at, dur: 0.05, vol: (0.35 + rand() * 0.15) * vol, filter: { type: 'lowpass', f: (480 + rand() * 120) * p } });
      s.tone({ out, t: at, dur: 0.05, vol: 0.22 * vol, f0: 95 * p, f1: 70 * p });
    }
  }),

  // ---- interface ------------------------------------------------------------
  uiMove: def(0, 0.03, (c) => blips(c, ['A5'], 0, 0.035, 0.28, 0.5)),
  uiSelect: def(0, 0.05, (c) => blips(c, ['E5', 'B5'], 0.055, 0.07, 0.34)),
  uiBack: def(0, 0.05, (c) => blips(c, ['B5', 'E5'], 0.05, 0.07, 0.32)),
  uiError: def(0, 0.1, ({ s, out, t, vol, p }) => {
    for (let i = 0; i < 2; i++) s.tone({ out, t: t + i * 0.12, dur: 0.09, vol: 0.34 * vol, wave: 'sawtooth', f0: 150 * p, f1: 120 * p, shape: 'gate', filter: { type: 'lowpass', f: 900 } });
  }),
  meterTick: def(0, 0.015, ({ s, out, t, vol, p }) => s.tone({ out, t, dur: 0.03, vol: 0.25 * vol, wave: 'triangle', f0: 1250 * p, shape: 'gate', attack: 0.002 })),
  meterHit: def(0, 0.05, (c) => {
    blips(c, ['E6', 'B6'], 0.06, 0.09, 0.3);
    c.s.tone({ out: c.out, t: c.t + 0.06, dur: 0.5, vol: 0.28 * c.vol, f0: hz('B6') * c.p, fm: { ratio: 3.5, index: 1.6, end: 0.1 } });
  }),
  meterMiss: def(0, 0.05, ({ s, out, t, vol, p }) => {
    s.tone({ out, t, dur: 0.22, vol: 0.4 * vol, wave: 'sawtooth', f0: 330 * p, f1: 130 * p, filter: { type: 'lowpass', f: 1100 } });
  }),

  // ---- broadcast ------------------------------------------------------------
  replayWipe: def(0.02, 0.3, ({ s, out, t, vol, p }) => {
    s.noiseHit({ out, t, dur: 0.5, vol: 0.55 * vol, shape: 'bell', filter: { type: 'bandpass', f: 350 * p, f1: 6500 * p, q: 1.8 } });
    s.tone({ out, t, dur: 0.45, vol: 0.25 * vol, wave: 'sawtooth', f0: 120 * p, f1: 1500 * p, shape: 'gate', filter: { type: 'lowpass', f: 2500 } });
    s.noiseHit({ out, t: t + 0.42, dur: 0.1, vol: 0.4 * vol, filter: { type: 'highpass', f: 3000 } });
  }),
  sting: def(0, 1, ({ s, out, t, vol, p }) => {
    // A four-note channel ident, bright FM brass, ending on a chord and a shimmer.
    const notes = ['E4', 'G4', 'B4', 'E5'];
    notes.forEach((n, i) => s.tone({ out, t: t + i * 0.1, dur: 0.16, vol: 0.4 * vol, f0: hz(n) * p, wave: 'sine', shape: 'gate', fm: { ratio: 1, index: 2.4, end: 0.8 } }));
    for (const n of ['E4', 'B4', 'E5', 'G#5']) s.tone({ out, t: t + 0.42, dur: 0.7, vol: 0.28 * vol, f0: hz(n) * p, wave: 'sine', fm: { ratio: 1, index: 2.2, end: 0.5 } });
    s.noiseHit({ out, t: t + 0.42, dur: 0.8, vol: 0.2 * vol, src: 'metal', filter: { type: 'highpass', f: 5000 } });
  }),
  speedGun: def(0, 0.1, (c) => blips(c, ['F#6', 'C#7'], 0.07, 0.05, 0.28, 0.5)),
  scoreTick: def(0, 0.02, ({ s, out, t, vol, p }) => s.tone({ out, t, dur: 0.02, vol: 0.2 * vol, wave: 0.5, f0: 1700 * p, shape: 'gate', attack: 0.001 })),
  thirdUmpireOut: def(0, 0.5, ({ s, out, t, vol, p }) => {
    // A heavy brass stab that falls, over a low hit.
    s.tone({ out, t, dur: 0.7, vol: 0.5 * vol, f0: hz('G3') * p, f1: hz('G3') * p * 0.5, sweep: 0.6, wave: 'sine', fm: { ratio: 1, index: 3.4, end: 0.8 } });
    s.tone({ out, t, dur: 0.55, vol: 0.3 * vol, f0: hz('D4') * p, f1: hz('D4') * p * 0.6, sweep: 0.5, wave: 'sine', fm: { ratio: 1, index: 3, end: 0.7 } });
    s.tone({ out, t, dur: 0.4, vol: 0.9 * vol, f0: 120 * p, f1: 45, sweep: 0.15 });
    s.noiseHit({ out, t, dur: 0.5, vol: 0.35 * vol, filter: { type: 'lowpass', f: 1800, f1: 300 } });
  }),
  thirdUmpireNotOut: def(0, 0.5, ({ s, out, t, vol, p }) => {
    // Two bright rising bell strokes with a major chord under them.
    s.tone({ out, t, dur: 0.6, vol: 0.4 * vol, f0: hz('G5') * p, fm: { ratio: 3.5, index: 2.4, end: 0.1 } });
    s.tone({ out, t: t + 0.13, dur: 0.9, vol: 0.4 * vol, f0: hz('C6') * p, fm: { ratio: 3.5, index: 2.4, end: 0.1 } });
    for (const n of ['C4', 'E4', 'G4']) s.tone({ out, t: t + 0.13, dur: 0.6, vol: 0.2 * vol, f0: hz(n) * p, fm: { ratio: 1, index: 1.8, end: 0.5 } });
    s.noiseHit({ out, t: t + 0.13, dur: 0.4, vol: 0.12 * vol, src: 'metal', filter: { type: 'highpass', f: 6000 } });
  }),
};
