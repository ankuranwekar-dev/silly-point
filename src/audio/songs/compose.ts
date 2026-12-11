/**
 * Helpers for writing songs: chord-driven bass, stab, arpeggio and pad lines, a small
 * drum library, and a builder that turns text bars into deduplicated patterns.
 */
import type { Channel, InstrumentDef, Pattern, Row, Song } from '../format';
import type { TrackId } from '../../core';
import { midiToName, noteToMidi } from '../dsp';
import { parseRow } from '../notation';

const QUALITY: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
  sus4: [0, 5, 7], dim: [0, 3, 6], '5': [0, 7, 12], '6': [0, 4, 7, 9],
};

export interface Chord { root: number; tones: number[] }

/** 'Bbmaj7' -> pitch class and intervals. Root is a pitch class 0..11. */
export function parseChord(spec: string): Chord {
  const m = /^([A-G][#b]?)(.*)$/.exec(spec);
  const tones = m ? QUALITY[m[2]!] : undefined;
  if (!m || !tones) throw new Error(`Unknown chord "${spec}"`);
  return { root: noteToMidi(`${m[1]}4`) - 60, tones };
}

/** Chord tones with the root in the given octave. */
export function chordMidi(spec: string, octave: number): number[] {
  const c = parseChord(spec);
  const base = 12 * (octave + 1) + c.root;
  return c.tones.map((t) => base + t);
}

function fill(template: string, map: Record<string, string>): string {
  return template
    .trim()
    .split(/\s+/)
    .map((tok) => {
      const sym = tok[0]!;
      const repl = map[sym];
      return repl === undefined ? tok : repl + tok.slice(1);
    })
    .join(' ');
}

/** Symbols: R root, O octave, F fifth, T third, L fifth below, S seventh. */
const BASS_STYLES: Record<string, string> = {
  drive: 'R*2 R*2 O*2 R*2 R*2 R*2 O*2 R*2',
  bounce: 'R . . R . O . R R . . R . O R .',
  whole: 'R*16',
  half: 'R*8 F*8',
  laid: 'R*3 . . R*2 . O*3 . . F*2 .',
  walk: 'R*4 T*4 F*4 S*4',
  push: 'R*3 . R*3 . O*2 . R*2 F*2 .',
  slow: 'R*6 . . F*4 R*4',
};

export function bassLine(style: keyof typeof BASS_STYLES, octave = 2): (chord: string) => string {
  const template = BASS_STYLES[style]!;
  return (chord) => {
    const tones = chordMidi(chord, octave);
    const root = tones[0]!;
    const third = tones[1]!;
    const seventh = tones[3] ?? root + 10;
    return fill(template, {
      R: midiToName(root), O: midiToName(root + 12), F: midiToName(root + 7),
      T: midiToName(third), L: midiToName(root - 5), S: midiToName(seventh),
    });
  };
}

/** X is the whole chord at once. */
const STAB_STYLES: Record<string, string> = {
  off: '. . X . . . X . . . X . . . X .',
  push: 'X*3 . X*3 . X*2 . . X*2 . .',
  hold: 'X*16',
  half: 'X*8 X*8',
  comp: 'X*3 . . X*2 . . X*3 . . X*2',
  hits: 'X*2 . . . . . X*2 . . . . . X*2',
  quarter: 'X*3 . X*3 . X*3 . X*3 .',
};

export function chordLine(style: keyof typeof STAB_STYLES, octave = 4): (chord: string) => string {
  const template = STAB_STYLES[style]!;
  return (chord) => fill(template, { X: chordMidi(chord, octave).map(midiToName).join('+') });
}

/** Letters a..f pick chord tones (wrapping up an octave). */
const ARP_STYLES: Record<string, string> = {
  up16: 'a b c d a b c d a b c d a b c d',
  updown: 'a b c d c b a b a b c d c b c b',
  eighth: 'a . b . c . d . c . b . a . b .',
  roll: 'a b c a b c a b c a b c a b c d',
};

export function arpLine(style: keyof typeof ARP_STYLES, octave = 5): (chord: string) => string {
  const template = ARP_STYLES[style]!;
  return (chord) => {
    const tones = chordMidi(chord, octave);
    const map: Record<string, string> = {};
    'abcdef'.split('').forEach((letter, i) => {
      map[letter] = midiToName(tones[i % tones.length]! + 12 * Math.floor(i / tones.length));
    });
    return fill(template, map);
  };
}

/** Moves every note in a row string by `semitones`. */
export function transpose(row: string, semitones: number): string {
  return row.replace(/[A-G][#b]?\d/g, (n) => midiToName(noteToMidi(n) + semitones));
}

/** Puts a crash on the first step of a drum bar. */
export function crashOn1(bar: string): string {
  const toks = bar.trim().split(/\s+/);
  toks[0] = toks[0] === '.' ? 'c' : `c+${toks[0]}`;
  return toks.join(' ');
}

/** Drum bars (16 steps). k kick, s snare, h hat, o open hat, p clap, t1-t3 toms, c crash. */
export const DRUMS = {
  basic: 'k+h . h . s+h . h . k+h . h . s+h . h .',
  drive: 'k+h . h . s+h . h . k+h . k+h . s+h . h o',
  four: 'k+h . h . k+s+h . h . k+h . h . k+s+h . h h',
  half: 'k+h . h . . . h . s+h . h . k . h .',
  light: 'h@4 . h@4 . h@4 . h@4 . h@4 . h@4 . h@4 . h@4 .',
  lazy: 'k+h . h . s+h . h . . . h k s+h . h .',
  sixteen: 'k+h h@5 h h@5 s+h h@5 h h@5 k+h h@5 k+h h@5 s+h h@5 h o',
  carnival: 'k+h . h . s+p+h . h . k+h . k+h . s+p+h . t1 t2',
  fill1: 'k . s . s . s s t1 t1 t2 t2 t3 t3 s s',
  roll: 's@3 s@3 s@4 s@4 s@5 s@5 s@6 s@6 s@7 s@7 s@8 s@8 s@9 s@9 s@9 s@9',
  tomRoll: 't1@5 t1@5 t1@6 t2@6 t2@7 t2@7 t3@8 t3@8 t3@9 t3@9 k+t3 t3 k+s s k+s s',
  hits: 'k+c . . . . . . . . . . . . . . .',
  brush: 'h@3 . h@2 h@3 s@2 . h@3 . h@3 . h@2 h@3 s@2 . h@3 .',
  rest: '. . . . . . . . . . . . . . . .',
  kick4: 'k . . . k . . . k . . . k . . .',
} as const;

export const REST_BAR = '. . . . . . . . . . . . . . . .';
const STEPS_PER_BAR = 16;

type Part = string | readonly string[] | ((chord: string, i: number) => string);

export class SongBuilder {
  private readonly patterns: Pattern[] = [];
  private readonly seen = new Map<string, number>();
  private readonly order: number[] = [];

  constructor(
    private readonly meta: {
      id: TrackId; bpm: number; swing?: number; loops: boolean;
      channels: Channel[]; instruments: Record<string, InstrumentDef>;
    },
  ) {}

  /** The next order position (use it to mark where the loop starts). */
  get position(): number {
    return this.order.length;
  }

  /** Adds one bar. Channels not named play nothing. */
  bar(parts: Record<string, string>): void {
    for (const name of Object.keys(parts)) {
      if (!this.meta.channels.some((c) => c.name === name)) throw new Error(`${this.meta.id}: no channel "${name}"`);
    }
    const key = JSON.stringify(this.meta.channels.map((c) => parts[c.name] ?? ''));
    let idx = this.seen.get(key);
    if (idx === undefined) {
      const channels: Row[][] = this.meta.channels.map((c) => {
        const src = parts[c.name];
        const kit = this.meta.instruments[c.inst]?.kind === 'kit';
        const label = `${this.meta.id}/${c.name}`;
        return parseRow(src === undefined || src === '' ? REST_BAR : src, STEPS_PER_BAR, kit, label);
      });
      idx = this.patterns.length;
      this.patterns.push({ steps: STEPS_PER_BAR, channels });
      this.seen.set(key, idx);
    }
    this.order.push(idx);
  }

  /** One bar per chord; each part is a fixed string, a per-bar list, or a chord-driven function. */
  section(chords: readonly string[], parts: Record<string, Part>): void {
    chords.forEach((chord, i) => {
      const bar: Record<string, string> = {};
      for (const [name, part] of Object.entries(parts)) {
        bar[name] = typeof part === 'function' ? part(chord, i) : typeof part === 'string' ? part : part[i % part.length]!;
      }
      this.bar(bar);
    });
  }

  build(loopStart = 0): Song {
    return {
      id: this.meta.id,
      bpm: this.meta.bpm,
      stepsPerBeat: 4,
      swing: this.meta.swing ?? 0,
      channels: this.meta.channels,
      instruments: this.meta.instruments,
      patterns: this.patterns,
      order: this.order,
      loopStart,
      loops: this.meta.loops,
    };
  }
}
