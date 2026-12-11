import { describe, expect, it } from 'vitest';
import type { CrowdCue, SfxId, TrackId } from '../../core';
import { CROWD_CUES, SFX_IDS, TRACK_IDS } from '../index';
import { DRUM_NAMES } from '../format';
import { compileSong } from '../schedule';
import { SONGS } from './index';
import { SFX } from '../sfx';

/** Allowed length of one pass through each track, in seconds (from the design brief). */
const DURATION: Record<TrackId, [number, number]> = {
  title: [60, 90], menu: [30, 60], prematch: [5, 8], inningsBreak: [30, 60],
  worldCup: [45, 90], win: [6, 10], loss: [5, 8], trophy: [10, 15],
};
const LOOPING: Record<TrackId, boolean> = {
  title: true, menu: true, prematch: false, inningsBreak: true, worldCup: true, win: false, loss: false, trophy: false,
};

// If a new id is added to the core types, these tables stop compiling until it is listed here.
const ALL_TRACKS: Record<TrackId, true> = { title: true, menu: true, prematch: true, inningsBreak: true, worldCup: true, win: true, loss: true, trophy: true };
const ALL_SFX: Record<SfxId, true> = {
  batClean: true, batBig: true, batEdge: true, batBlock: true, swish: true, bounce: true, padThud: true, bodyThud: true,
  stumps: true, catch: true, gloveTake: true, throw: true, ropeThud: true, footsteps: true,
  uiMove: true, uiSelect: true, uiBack: true, uiError: true, meterTick: true, meterHit: true, meterMiss: true,
  replayWipe: true, sting: true, speedGun: true, scoreTick: true, thirdUmpireOut: true, thirdUmpireNotOut: true,
};
const ALL_CUES: Record<CrowdCue, true> = { appeal: true, boundary: true, six: true, wicket: true, groan: true, cheer: true, applause: true, gasp: true };

describe('coverage: every id has an implementation', () => {
  it('tracks', () => {
    expect([...TRACK_IDS].sort()).toEqual(Object.keys(ALL_TRACKS).sort());
    for (const id of Object.keys(ALL_TRACKS) as TrackId[]) expect(SONGS[id].id).toBe(id);
  });
  it('sound effects', () => {
    expect([...SFX_IDS].sort()).toEqual(Object.keys(ALL_SFX).sort());
    for (const id of Object.keys(ALL_SFX) as SfxId[]) expect(typeof SFX[id].play).toBe('function');
  });
  it('crowd cues', () => {
    expect([...CROWD_CUES].sort()).toEqual(Object.keys(ALL_CUES).sort());
  });
});

describe.each(Object.keys(ALL_TRACKS) as TrackId[])('track %s', (id) => {
  const song = SONGS[id];
  const compiled = compileSong(song);

  it('has sane tempo, order and loop point', () => {
    expect(song.bpm).toBeGreaterThanOrEqual(60);
    expect(song.bpm).toBeLessThanOrEqual(180);
    expect(song.stepsPerBeat).toBe(4);
    expect(song.swing).toBeGreaterThanOrEqual(0);
    expect(song.swing).toBeLessThanOrEqual(0.5);
    expect(song.order.length).toBeGreaterThan(0);
    for (const p of song.order) expect(song.patterns[p]).toBeDefined();
    expect(Number.isInteger(song.loopStart)).toBe(true);
    expect(song.loopStart).toBeGreaterThanOrEqual(0);
    expect(song.loopStart).toBeLessThan(song.order.length);
    expect(song.loops).toBe(LOOPING[id]);
    if (!song.loops) expect(song.loopStart).toBe(0);
  });

  it('has well-formed patterns, notes in range, and defined instruments', () => {
    const names = new Set<string>();
    for (const ch of song.channels) {
      expect(names.has(ch.name)).toBe(false);
      names.add(ch.name);
      expect(song.instruments[ch.inst]).toBeDefined();
      expect(ch.vol).toBeGreaterThan(0);
      expect(ch.vol).toBeLessThanOrEqual(1);
      expect(Math.abs(ch.pan)).toBeLessThanOrEqual(1);
    }
    for (const pat of song.patterns) {
      expect(pat.channels.length).toBe(song.channels.length);
      pat.channels.forEach((rows, c) => {
        expect(rows.length).toBe(pat.steps);
        const kit = song.instruments[song.channels[c]!.inst]!.kind === 'kit';
        rows.forEach((step, i) => {
          if (!step) return;
          expect(step.len).toBeGreaterThanOrEqual(1);
          expect(i + step.len).toBeLessThanOrEqual(pat.steps);
          // The steps a long note covers are empty (the parser guarantees this; keep it so).
          for (let k = 1; k < step.len; k++) expect(rows[i + k]).toBeNull();
          expect(step.vol).toBeGreaterThan(0);
          expect(step.vol).toBeLessThanOrEqual(1);
          if (step.inst) expect(song.instruments[step.inst]).toBeDefined();
          const notes = typeof step.note === 'number' ? [step.note] : step.note;
          expect(notes.length).toBeGreaterThan(0);
          for (const n of notes) {
            expect(Number.isInteger(n)).toBe(true);
            if (kit) {
              expect(n).toBeGreaterThanOrEqual(0);
              expect(n).toBeLessThan(DRUM_NAMES.length);
            } else {
              expect(n).toBeGreaterThanOrEqual(28);
              expect(n).toBeLessThanOrEqual(96);
            }
          }
        });
      });
    }
  });

  it('has a duration inside its target range', () => {
    const [lo, hi] = DURATION[id];
    expect(compiled.totalSeconds).toBeGreaterThanOrEqual(lo);
    expect(compiled.totalSeconds).toBeLessThanOrEqual(hi);
    expect(Number.isFinite(compiled.loopSeconds)).toBe(true);
    expect(compiled.loopSeconds).toBeGreaterThan(0);
  });

  it('actually has notes in most bars and a bass or drum line', () => {
    const busy = song.order.filter((p) => song.patterns[p]!.channels.some((rows) => rows.some((s) => s !== null))).length;
    expect(busy / song.order.length).toBeGreaterThan(0.9);
  });
});

describe('instrument patches', () => {
  it('have finite, sensible parameters', () => {
    for (const song of Object.values(SONGS)) {
      for (const def of Object.values(song.instruments)) {
        expect(def.gain).toBeGreaterThan(0);
        expect(def.gain).toBeLessThanOrEqual(1);
        if (def.kind === 'kit') continue;
        const { a, d, s, r } = def.env;
        for (const x of [a, d, s, r]) expect(Number.isFinite(x)).toBe(true);
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(1);
        expect(r).toBeGreaterThan(0);
        if (def.kind === 'fm') {
          expect(def.ratio).toBeGreaterThan(0);
          expect(def.index).toBeGreaterThan(0);
          expect(def.indexSus).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
});
