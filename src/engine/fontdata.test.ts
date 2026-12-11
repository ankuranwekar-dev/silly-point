import { describe, expect, it } from 'vitest';
import { getFont, measureText, PRINTABLE_ASCII, rasteriseText } from './fontdata';

describe('fonts', () => {
  it('small font covers every printable ASCII character', () => {
    const f = getFont('small');
    for (const ch of PRINTABLE_ASCII) expect(f.has(ch), `missing ${JSON.stringify(ch)}`).toBe(true);
  });
  it('small font has the extras and 6px advance', () => {
    const f = getFont('small');
    for (const ch of '•×°←→↑↓') expect(f.has(ch)).toBe(true);
    for (const ch of PRINTABLE_ASCII) expect(f.glyph(ch).advance).toBe(6);
  });
  it('small glyph rows are 5 wide and 7 tall (9 with descenders)', () => {
    const f = getFont('small');
    for (const ch of PRINTABLE_ASCII) {
      const g = f.glyph(ch);
      expect([7, 9]).toContain(g.rows.length);
      for (const row of g.rows) expect(row).toMatch(/^[#.]{5}$/);
    }
  });
  it('big font has 12-row, consistent-width glyphs for letters, digits and common punctuation', () => {
    const f = getFont('big');
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,:!?-+/\'"%()') {
      const g = f.glyph(ch);
      expect(g.rows, ch).toHaveLength(12);
      for (const row of g.rows) expect(row.length, ch).toBe(g.width);
      expect(g.width).toBeLessThanOrEqual(8);
    }
    expect(f.has('a')).toBe(true); // lowercase falls back to capitals
  });
  it('score font has digits and scoreboard separators', () => {
    const f = getFont('score');
    for (const ch of '0123456789 -./:') expect(f.has(ch), ch).toBe(true);
    for (const ch of '0123456789') expect(f.glyph(ch).advance).toBe(8);
  });
  it('unknown characters fall back instead of throwing', () => {
    expect(getFont('small').glyph('中').rows.length).toBeGreaterThan(0);
    expect(getFont('score').glyph('Q').width).toBe(0);
  });
  it('measures text, including lines', () => {
    const f = getFont('small');
    expect(measureText(f, 'ABC').width).toBe(18);
    expect(measureText(f, 'AB\nABCD').width).toBe(24);
    expect(measureText(f, 'AB\nABCD').lines).toBe(2);
  });
  it('rasterises with a shadow offset by one pixel', () => {
    const img = rasteriseText(getFont('small'), '.', [255, 255, 255, 255], [0, 0, 0, 255]);
    let ink = 0, shadow = 0;
    for (let i = 0; i < img.data.length; i += 4) {
      if (img.data[i + 3] === 0) continue;
      if (img.data[i] === 255) ink++; else shadow++;
    }
    expect(ink).toBe(4);
    expect(shadow).toBeGreaterThan(0);
  });
});
