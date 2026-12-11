import { describe, expect, it } from 'vitest';
import { GROUNDS, getGround, getTeam, TEAMS } from './index';

const REAL_VENUES = [
  'lord', 'oval', 'mcg', 'sydney cricket', 'eden', 'wankhede', 'gabba', 'waca', 'newlands', 'wanderers', 'headingley',
  'edgbaston', 'trent bridge', 'old trafford', 'galle', 'sabina', 'kensington', 'queens park', 'basin reserve',
  'hagley', 'gaddafi', 'newlands', 'centurion', 'adelaide', 'chepauk', 'feroz', 'harare sports', 'malahide', 'shere',
];

describe('grounds', () => {
  it('has 13 grounds: one per team plus a neutral final venue', () => {
    expect(GROUNDS).toHaveLength(13);
    expect(new Set(GROUNDS.map((g) => g.id)).size).toBe(13);
    for (const t of TEAMS) expect(GROUNDS.filter((g) => g.countryId === t.id)).toHaveLength(1);
    expect(GROUNDS.filter((g) => g.countryId === null)).toHaveLength(1);
    expect(getGround(getTeam('IND').homeGroundId).countryId).toBe('IND');
    expect(() => getGround('nope')).toThrow();
  });

  it('keeps boundaries legal (62-78 m) and shape plausible', () => {
    for (const g of GROUNDS) {
      for (const v of [g.boundary.straight, g.boundary.square]) {
        expect(v, g.id).toBeGreaterThanOrEqual(62);
        expect(v, g.id).toBeLessThanOrEqual(78);
      }
    }
    expect(new Set(GROUNDS.map((g) => `${g.boundary.straight}/${g.boundary.square}`)).size).toBeGreaterThanOrEqual(11);
  });

  it('suits pitches to regions', () => {
    for (const id of ['ENG', 'NZ', 'IRE'] as const) expect(getGround(getTeam(id).homeGroundId).pitch).toBe('green');
    for (const id of ['IND', 'SL', 'BAN', 'AFG'] as const) expect(getGround(getTeam(id).homeGroundId).pitch).toBe('dusty');
    expect(getGround(getTeam('AUS').homeGroundId).pitch).toBe('flat');
  });

  it('is fully specified with invented names', () => {
    for (const g of GROUNDS) {
      expect(g.name.length, g.id).toBeGreaterThan(4);
      expect(g.city.length, g.id).toBeGreaterThan(2);
      expect(g.weather.length, g.id).toBeGreaterThan(0);
      expect(g.grass, g.id).toMatch(/^#[0-9a-f]{6}$/);
      expect(g.crowd.colours.length, g.id).toBeGreaterThanOrEqual(3);
      for (const c of g.crowd.colours) expect(c, g.id).toMatch(/^#[0-9a-f]{6}$/);
      expect(g.crowd.density, g.id).toBeGreaterThan(0);
      expect(g.crowd.density, g.id).toBeLessThanOrEqual(1);
      const lower = `${g.name} ${g.city}`.toLowerCase();
      for (const real of REAL_VENUES) expect(lower, `${g.id} ~ ${real}`).not.toContain(real === 'oval' ? 'the oval' : real);
    }
    expect(new Set(GROUNDS.map((g) => g.landmark)).size).toBeGreaterThanOrEqual(11);
    expect(new Set(GROUNDS.map((g) => g.name)).size).toBe(13);
    expect(GROUNDS.some((g) => g.floodlights)).toBe(true);
    expect(GROUNDS.some((g) => !g.floodlights)).toBe(true);
  });
});
