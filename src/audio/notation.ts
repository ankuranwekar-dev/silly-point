/**
 * Mini-notation for writing pattern rows as text. One token per step, e.g.
 *   "F#4*2 A4 D5*3 . A4@6 C4+E4+G4*4 =bell"
 *   NOTE        C4, F#4, Bb3       (octave 0-9, C4 = middle C)
 *   a+b+c       a chord (all notes sound together)
 *   .           a rest (a rest can take *n too)
 *   *n          length in steps; the next n-1 steps stay empty
 *   @v          volume 0..9 (9 = full)
 *   =name       instrument override for this note
 *   / ~ \ ^ '   slide-in, vibrato, dive, rise, staccato
 * Drum rows use k s h o t1 t2 t3 c p (kick, snare, hat, open hat, toms, crash, clap),
 * and "k+h" means both at once. "|" is ignored, for readability.
 */
import { DRUM_NAMES } from './format';
import type { Row, Step, StepFx } from './format';
import { noteToMidi } from './dsp';

const DRUM_TOKENS: Record<string, number> = {
  k: DRUM_NAMES.indexOf('kick'), s: DRUM_NAMES.indexOf('snare'),
  h: DRUM_NAMES.indexOf('hatC'), o: DRUM_NAMES.indexOf('hatO'),
  t1: DRUM_NAMES.indexOf('tom1'), t2: DRUM_NAMES.indexOf('tom2'), t3: DRUM_NAMES.indexOf('tom3'),
  c: DRUM_NAMES.indexOf('crash'), p: DRUM_NAMES.indexOf('clap'),
};

const DEFAULT_VOL = 0.8;
const MODIFIER = /[*@=/~\\^']/;
const FX: Record<string, StepFx> = { '/': 'slide', '~': 'vibrato', '\\': 'dive', '^': 'rise', "'": 'staccato' };

interface Token { base: string; len: number; vol: number; inst?: string; fx?: StepFx }

function parseToken(tok: string): Token {
  const at = tok.search(MODIFIER);
  const t: Token = { base: at < 0 ? tok : tok.slice(0, at), len: 1, vol: DEFAULT_VOL };
  let rest = at < 0 ? '' : tok.slice(at);
  while (rest.length > 0) {
    const c = rest[0]!;
    rest = rest.slice(1);
    if (c === '*') {
      const m = /^\d+/.exec(rest);
      if (!m) throw new Error(`Bad length in "${tok}"`);
      t.len = Number(m[0]);
      rest = rest.slice(m[0].length);
    } else if (c === '@') {
      const m = /^\d/.exec(rest);
      if (!m) throw new Error(`Bad volume in "${tok}"`);
      t.vol = Number(m[0]) / 9;
      rest = rest.slice(1);
    } else if (c === '=') {
      const m = /^\w+/.exec(rest);
      if (!m) throw new Error(`Bad instrument in "${tok}"`);
      t.inst = m[0];
      rest = rest.slice(m[0].length);
    } else {
      const fx = FX[c];
      if (!fx) throw new Error(`Bad modifier "${c}" in "${tok}"`);
      t.fx = fx;
    }
  }
  if (t.len < 1) throw new Error(`Length must be at least 1 in "${tok}"`);
  return t;
}

export function parseRow(src: string, steps: number, kit: boolean, label = 'row'): Row[] {
  const row: Row[] = [];
  const tokens = src.replace(/\|/g, ' ').trim().split(/\s+/).filter((s) => s.length > 0);
  for (const tok of tokens) {
    const t = parseToken(tok);
    if (t.base === '.') {
      for (let i = 0; i < t.len; i++) row.push(null);
      continue;
    }
    const parts = t.base.split('+');
    const notes = parts.map((p) => {
      if (kit) {
        const d = DRUM_TOKENS[p];
        if (d === undefined) throw new Error(`Unknown drum "${p}" in ${label}`);
        return d;
      }
      return noteToMidi(p);
    });
    const step: Step = { note: notes.length === 1 ? notes[0]! : notes, len: t.len, vol: t.vol };
    if (t.inst) step.inst = t.inst;
    if (t.fx) step.fx = t.fx;
    row.push(step);
    for (let i = 1; i < t.len; i++) row.push(null);
  }
  if (row.length !== steps) throw new Error(`${label}: expected ${steps} steps but got ${row.length}: "${src}"`);
  return row;
}
