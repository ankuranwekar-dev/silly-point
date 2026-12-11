import { describe, expect, it } from 'vitest';
import { DRUM_NAMES } from './format';
import { parseRow } from './notation';
import { arpLine, bassLine, chordLine, chordMidi, crashOn1, transpose } from './songs/compose';

describe('mini-notation', () => {
  it('parses lengths, rests, volume, instrument and fx', () => {
    const row = parseRow('C4*2 . E4@9=bell G4/ B4~ D5\\ F5^ A5\' C4+E4+G4', 10, false);
    expect(row.length).toBe(10);
    expect(row[0]).toMatchObject({ note: 60, len: 2 });
    expect(row[1]).toBeNull();
    expect(row[2]).toBeNull();
    expect(row[3]).toMatchObject({ note: 64, vol: 1, inst: 'bell' });
    expect(row[4]).toMatchObject({ fx: 'slide' });
    expect(row[5]).toMatchObject({ fx: 'vibrato' });
    expect(row[6]).toMatchObject({ fx: 'dive' });
    expect(row[7]).toMatchObject({ fx: 'rise' });
    expect(row[8]).toMatchObject({ fx: 'staccato' });
    expect(row[9]).toMatchObject({ note: [60, 64, 67] });
  });
  it('parses drums, including simultaneous hits', () => {
    const row = parseRow('k+h . s@5 c', 4, true);
    expect(row[0]).toMatchObject({ note: [DRUM_NAMES.indexOf('kick'), DRUM_NAMES.indexOf('hatC')] });
    expect(row[2]).toMatchObject({ note: DRUM_NAMES.indexOf('snare') });
    expect((row[2] as { vol: number }).vol).toBeCloseTo(5 / 9, 9);
    expect(() => parseRow('z', 1, true)).toThrow(/Unknown drum/);
  });
  it('rejects rows of the wrong length and bad tokens', () => {
    expect(() => parseRow('C4 D4', 3, false)).toThrow(/expected 3/);
    expect(() => parseRow('C4*0', 1, false)).toThrow();
    expect(() => parseRow('H9', 1, false)).toThrow();
    expect(() => parseRow('C4*', 1, false)).toThrow();
  });
});

describe('composition helpers', () => {
  it('builds chords and every generated line is 16 steps', () => {
    expect(chordMidi('Am', 4)).toEqual([69, 72, 76]);
    expect(chordMidi('Bbmaj7', 3)).toEqual([58, 62, 65, 69]);
    for (const chord of ['D', 'Bm', 'G7', 'Fmaj7', 'Bbmaj7', 'Dm7', 'Em7', 'C']) {
      for (const style of ['drive', 'bounce', 'whole', 'half', 'laid', 'walk', 'push', 'slow'] as const) {
        expect(parseRow(bassLine(style)(chord), 16, false).length).toBe(16);
      }
      for (const style of ['off', 'push', 'hold', 'half', 'comp', 'hits', 'quarter'] as const) {
        expect(parseRow(chordLine(style)(chord), 16, false).length).toBe(16);
      }
      for (const style of ['up16', 'updown', 'eighth', 'roll'] as const) {
        expect(parseRow(arpLine(style)(chord), 16, false).length).toBe(16);
      }
    }
  });
  it('transposes and adds crashes without changing length', () => {
    expect(transpose('C4*2 . E4', 12)).toBe('C5*2 . E5');
    expect(crashOn1('k+h . h')).toBe('c+k+h . h');
    expect(crashOn1('. h')).toBe('c h');
  });
});
