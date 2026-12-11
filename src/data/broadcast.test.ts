import { describe, expect, it } from 'vitest';
import { BROADCASTER, COMMENTATORS, SPONSORS } from './index';

const HEX = /^#[0-9a-f]{6}$/;

describe('broadcast identity', () => {
  it('has a logo-sized channel name', () => {
    expect(BROADCASTER.name.length).toBeLessThanOrEqual(10);
    expect(BROADCASTER.tagline.length).toBeGreaterThan(0);
    expect(BROADCASTER.logoMotif.length).toBeGreaterThan(10);
    for (const c of Object.values(BROADCASTER.colours)) expect(c).toMatch(HEX);
  });

  it('has the two commentators', () => {
    expect(COMMENTATORS.map((c) => c.id)).toEqual(['veteran', 'excitable']);
    for (const c of COMMENTATORS) {
      expect(c.name.length).toBeGreaterThan(3);
      expect(c.bio.length).toBeGreaterThan(20);
    }
  });

  it('has 10-12 sponsor boards that fit', () => {
    expect(SPONSORS.length).toBeGreaterThanOrEqual(10);
    expect(SPONSORS.length).toBeLessThanOrEqual(12);
    expect(new Set(SPONSORS.map((s) => s.id)).size).toBe(SPONSORS.length);
    for (const s of SPONSORS) {
      expect(s.text.length, s.id).toBeLessThanOrEqual(14);
      expect(s.colours, s.id).toHaveLength(2);
      for (const c of s.colours) expect(c).toMatch(HEX);
      expect(s.colours[0]).not.toBe(s.colours[1]);
    }
  });
});
