/**
 * The tracker-style song format. Pure data: nothing here touches Web Audio, so
 * every track can be validated and scheduled in Node.
 */
import type { TrackId } from '../core';

export const DRUM_NAMES = ['kick', 'snare', 'hatC', 'hatO', 'tom1', 'tom2', 'tom3', 'crash', 'clap'] as const;
export type DrumName = (typeof DRUM_NAMES)[number];

/** Per-step playing tricks. Written as one-character suffixes in the mini-notation. */
export type StepFx = 'slide' | 'vibrato' | 'dive' | 'rise' | 'staccato';

export interface Step {
  /** MIDI note(s); for a drum channel, indexes into DRUM_NAMES. An array is a chord. */
  note: number | readonly number[];
  /** Length in steps, at least 1. */
  len: number;
  /** 0..1. */
  vol: number;
  /** Instrument override for this note. */
  inst?: string;
  fx?: StepFx;
}
export type Row = Step | null;

export interface Envelope { a: number; d: number; s: number; r: number }

interface InstrumentBase {
  /** Level of a full-volume note, before channel volume. */
  gain: number;
  env: Envelope;
  /** Shift in whole octaves (can be negative). */
  octave?: number;
}

export interface OscInstrument extends InstrumentBase {
  kind: 'osc';
  wave: 'pulse' | 'triangle' | 'saw' | 'sine';
  /** Pulse width, 0.05..0.5. */
  duty?: number;
  /** Delayed vibrato; depth in cents. */
  vibrato?: { rate: number; depth: number; delay: number };
  /** Detuned copies for a thick pad. */
  unison?: { count: number; cents: number };
  filter?: { type: 'lowpass' | 'highpass' | 'bandpass'; freq: number; q?: number };
}

/** Two operators: a sine carrier phase-modulated by a sine at `ratio` times the pitch. */
export interface FmInstrument extends InstrumentBase {
  kind: 'fm';
  ratio: number;
  /** Peak modulation index (how bright the attack is). */
  index: number;
  /** Index the sound settles to, as a fraction of `index`. */
  indexSus: number;
  /** Seconds to fall from peak to the settled index. */
  indexDecay: number;
  /** Seconds to rise to the peak (0 for an instantly bright attack, as on a bass). */
  indexAtk?: number;
  /** Level of a sine one octave down, relative to the carrier. */
  sub?: number;
}

export interface KitInstrument { kind: 'kit'; gain: number }

export type InstrumentDef = OscInstrument | FmInstrument | KitInstrument;

export interface Channel {
  name: string;
  /** Default instrument for the channel. */
  inst: string;
  vol: number;
  /** -1..1 */
  pan: number;
}

export interface Pattern {
  steps: number;
  /** One row array per channel, each exactly `steps` long. */
  channels: Row[][];
}

export interface Song {
  id: TrackId;
  bpm: number;
  stepsPerBeat: number;
  /** How far odd steps are delayed, as a fraction of a step (0..0.5). */
  swing: number;
  channels: Channel[];
  instruments: Record<string, InstrumentDef>;
  patterns: Pattern[];
  /** Pattern indexes in play order. */
  order: number[];
  /** Index in `order` that a looping song returns to. */
  loopStart: number;
  /** Whether the track loops unless the caller says otherwise. */
  loops: boolean;
}
