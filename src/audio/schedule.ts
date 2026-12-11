/**
 * Sequencer timing as pure functions of (song, time). The Web Audio player only
 * asks "what starts between t0 and t1?" and plays the answer, so the maths that
 * decides when things happen is testable without a browser.
 *
 * Times are seconds from the song start. Step n is nominally at n * stepSeconds
 * (a multiplication, never an accumulated sum, so long loops cannot drift).
 */
import type { Song, StepFx } from './format';
import { clamp01, lerp, stepSeconds } from './dsp';

export interface CompiledSong {
  song: Song;
  stepSeconds: number;
  /** Every step of one pass through the order list. */
  rows: { pattern: number; row: number }[];
  loopStartStep: number;
  loopSteps: number;
  totalSteps: number;
  /** One pass, start to end. */
  totalSeconds: number;
  /** The repeating part. */
  loopSeconds: number;
}

export interface ScheduledNote {
  /** Seconds from the song start. */
  time: number;
  channel: number;
  /** MIDI notes, or drum indexes on a drum channel. */
  notes: readonly number[];
  /** Seconds the key is held. */
  duration: number;
  vol: number;
  inst: string;
  fx?: StepFx;
}

export function compileSong(song: Song): CompiledSong {
  const rows: CompiledSong['rows'] = [];
  let loopStartStep = 0;
  song.order.forEach((p, i) => {
    if (i === song.loopStart) loopStartStep = rows.length;
    const pat = song.patterns[p];
    if (!pat) throw new Error(`Order entry ${i} points at missing pattern ${p}`);
    for (let r = 0; r < pat.steps; r++) rows.push({ pattern: p, row: r });
  });
  const sd = stepSeconds(song.bpm, song.stepsPerBeat);
  return {
    song,
    stepSeconds: sd,
    rows,
    loopStartStep,
    loopSteps: rows.length - loopStartStep,
    totalSteps: rows.length,
    totalSeconds: rows.length * sd,
    loopSeconds: (rows.length - loopStartStep) * sd,
  };
}

/** Which row an absolute step number plays, or -1 once a non-looping song is over. */
export function locateStep(c: CompiledSong, absStep: number, loop: boolean): number {
  if (absStep < 0) return -1;
  if (absStep < c.totalSteps) return absStep;
  if (!loop || c.loopSteps <= 0) return -1;
  return c.loopStartStep + ((absStep - c.loopStartStep) % c.loopSteps);
}

/** Nominal start time of an absolute step, with swing applied to odd steps. */
export function stepTime(c: CompiledSong, absStep: number): number {
  const swing = absStep % 2 === 1 ? c.song.swing * c.stepSeconds : 0;
  return absStep * c.stepSeconds + swing;
}

/** Every note that starts in [from, to), measured on nominal step times. */
export function scheduleWindow(c: CompiledSong, loop: boolean, from: number, to: number): ScheduledNote[] {
  const out: ScheduledNote[] = [];
  if (!(to > from)) return out;
  const first = Math.max(0, Math.ceil(from / c.stepSeconds - 1e-9));
  const last = Math.ceil(to / c.stepSeconds - 1e-9) - 1;
  for (let n = first; n <= last; n++) {
    const idx = locateStep(c, n, loop);
    if (idx < 0) break;
    const { pattern, row } = c.rows[idx]!;
    const pat = c.song.patterns[pattern]!;
    for (let ch = 0; ch < pat.channels.length; ch++) {
      const step = pat.channels[ch]![row];
      if (!step) continue;
      const channel = c.song.channels[ch]!;
      const note: ScheduledNote = {
        time: stepTime(c, n),
        channel: ch,
        notes: typeof step.note === 'number' ? [step.note] : step.note,
        duration: step.len * c.stepSeconds,
        vol: step.vol,
        inst: step.inst ?? channel.inst,
      };
      if (step.fx) note.fx = step.fx;
      out.push(note);
    }
  }
  return out;
}

/** True once a non-looping song has no more steps at or after `time`. */
export function songFinished(c: CompiledSong, time: number): boolean {
  return Math.ceil(time / c.stepSeconds - 1e-9) >= c.totalSteps;
}

/** Linear fade gain: `elapsed` seconds into a fade from `from` to `to`. */
export function fadeGain(elapsed: number, durSeconds: number, from: number, to: number): number {
  if (!(durSeconds > 0)) return to;
  return lerp(from, to, clamp01(elapsed / durSeconds));
}
