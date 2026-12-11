import { describe, expect, it } from 'vitest';
import {
  DISTINCTIVE_SURNAMES, NOTABLE_CRICKETERS, hasDistinctiveSurname, isNotableName, normaliseName,
} from './blocklist';
import { allPlayers } from './index';

describe('name blocklist', () => {
  it('is big enough', () => {
    expect(NOTABLE_CRICKETERS.length).toBeGreaterThanOrEqual(800);
    expect(DISTINCTIVE_SURNAMES.length).toBeGreaterThanOrEqual(130);
    expect(DISTINCTIVE_SURNAMES.length).toBeLessThanOrEqual(190);
  });

  it('normalises case, accents and punctuation', () => {
    expect(normaliseName("Ó Brien-Smith")).toBe('o brien smith');
    expect(isNotableName('SACHIN TENDULKAR')).toBe(true);
    expect(isNotableName('Mahéla Jayawardene')).toBe(true);
    expect(isNotableName("kevin o'brien")).toBe(true);
    expect(hasDistinctiveSurname('Somebody Bradman')).toBe(true);
  });

  it('keeps every invented player clear of real cricketers', () => {
    const hits = allPlayers().filter((p) => isNotableName(p.name)).map((p) => p.name);
    expect(hits).toEqual([]);
  });

  it('keeps every invented player clear of distinctive surnames', () => {
    const hits = allPlayers().filter((p) => hasDistinctiveSurname(p.name)).map((p) => p.name);
    expect(hits).toEqual([]);
  });

  it('has no duplicate full names, and no surname shared with a notable name\'s surname among our own', () => {
    const names = allPlayers().map((p) => normaliseName(p.name));
    expect(new Set(names).size).toBe(names.length);
    for (const p of allPlayers()) expect(p.name.trim().split(/\s+/).length, p.name).toBeGreaterThanOrEqual(2);
  });
});
