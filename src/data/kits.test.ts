import { describe, expect, it } from 'vitest';
import type { Hex, Kit } from '../core';
import { colourDistance } from './colour';
import { TEAMS, kitDistance, kitsForMatch, whitesDistance } from './index';
import { TUNING } from './tuning';

const HEX = /^#[0-9a-f]{6}$/;
function checkKit(k: Kit, label: string) {
  for (const c of [k.shirt, k.shirtAlt, k.trousers, k.trim, k.cap, k.helmet, k.text] as Hex[]) expect(c, label).toMatch(HEX);
  expect(colourDistance(k.text, k.shirt), `${label} text readable`).toBeGreaterThanOrEqual(40);
}

describe('colour distance', () => {
  it('is zero for equal colours and large for black vs white', () => {
    expect(colourDistance('#336699', '#336699')).toBe(0);
    expect(colourDistance('#000000', '#ffffff')).toBeGreaterThan(95);
    expect(colourDistance('#ff0000', '#00ff00')).toBeGreaterThan(80);
  });
});

describe('kits', () => {
  it('gives every team valid one-day, alternative and whites kits', () => {
    for (const t of TEAMS) {
      checkKit(t.kits.oneDay, `${t.id} oneDay`);
      checkKit(t.altOneDay, `${t.id} alt`);
      checkKit(t.kits.test, `${t.id} test`);
      expect(t.kits.test.shirt).toMatch(/^#f[0-9a-f]{5}$/);
      expect(colourDistance(t.kits.test.shirt, '#f4f1e6')).toBeLessThan(6);
      expect(colourDistance(t.kits.test.cap, t.kits.test.shirt)).toBeGreaterThan(40);
      expect(kitDistance(t.kits.oneDay, t.altOneDay), `${t.id} alt differs from main`).toBeGreaterThanOrEqual(TUNING.kitClashDistance);
    }
  });

  it('varies one-day patterns across the teams', () => {
    expect(new Set(TEAMS.map((t) => t.kits.oneDay.pattern)).size).toBeGreaterThanOrEqual(6);
  });

  it('keeps every pairing distinct enough in one-day matches', () => {
    let swaps = 0;
    for (const home of TEAMS) {
      for (const away of TEAMS) {
        if (home === away) continue;
        const k = kitsForMatch(home, away, 'oneDay');
        const label = `${home.id} v ${away.id} (${k.swapped})`;
        expect(kitDistance(k.home, k.away), label).toBeGreaterThanOrEqual(TUNING.kitClashDistance);
        expect(colourDistance(k.home.shirt, k.away.shirt), label).toBeGreaterThanOrEqual(TUNING.kitShirtMin);
        if (k.swapped === null) { expect(k.home).toBe(home.kits.oneDay); expect(k.away).toBe(away.kits.oneDay); }
        if (k.swapped === 'away') expect(k.away).toBe(away.altOneDay);
        if (k.swapped === 'home') expect(k.home).toBe(home.altOneDay);
        if (k.swapped) swaps++;
      }
    }
    // Some clashes exist (that is why alternatives exist) but most pairings are fine.
    expect(swaps).toBeGreaterThan(0);
    expect(swaps).toBeLessThan(66);
  });

  it('keeps Test sides distinguishable by cap and trim even though both wear cream', () => {
    for (const a of TEAMS) {
      for (const b of TEAMS) {
        if (a === b) continue;
        const k = kitsForMatch(a, b, 'test');
        expect(k.swapped).toBeNull();
        expect(whitesDistance(k.home, k.away), `${a.id} v ${b.id}`).toBeGreaterThanOrEqual(22);
      }
    }
  });
});
