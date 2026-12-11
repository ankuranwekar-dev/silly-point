import { describe, expect, it } from 'vitest';
import { SPIN_ARM, SPIN_STYLES, SQUAD_SIZE, VARIATIONS_BY_STYLE, XI_SIZE, isPace } from '../core';
import type { Player, TeamId } from '../core';
import { TEAMS, allPlayers, getPlayer, getTeam, xiStrength } from './index';

const TEAM_IDS: TeamId[] = ['AFG', 'AUS', 'BAN', 'ENG', 'IND', 'IRE', 'NZ', 'PAK', 'SA', 'SL', 'WI', 'ZIM'];
const NAMES: Record<TeamId, string> = {
  AFG: 'Afghanistan', AUS: 'Australia', BAN: 'Bangladesh', ENG: 'England', IND: 'India', IRE: 'Ireland',
  NZ: 'New Zealand', PAK: 'Pakistan', SA: 'South Africa', SL: 'Sri Lanka', WI: 'West Indies', ZIM: 'Zimbabwe',
};
const inRange = (v: number) => Number.isInteger(v) && v >= 0 && v <= 99;

function xiBowlers(squad: Player[]): Player[] {
  return squad.slice(0, XI_SIZE).filter((p) => p.bowling !== null);
}
const spinners = (ps: Player[]) => ps.filter((p) => SPIN_STYLES.includes(p.bowling!.style));
const seamers = (ps: Player[]) => ps.filter((p) => isPace(p.bowling!.style));

describe('teams', () => {
  it('has twelve teams with the real names and codes equal to ids', () => {
    expect(TEAMS.map((t) => t.id).sort()).toEqual([...TEAM_IDS].sort());
    for (const t of TEAMS) {
      expect(t.name).toBe(NAMES[t.id]);
      expect(t.code).toBe(t.id);
      expect(getTeam(t.id)).toBe(t);
    }
  });

  it('gives every team 16 players and 192 in total, with sequential unique ids', () => {
    expect(allPlayers()).toHaveLength(192);
    for (const t of TEAMS) {
      expect(t.squad).toHaveLength(SQUAD_SIZE);
      t.squad.forEach((p, i) => {
        expect(p.id).toBe(`${t.id}-${String(i + 1).padStart(2, '0')}`);
        expect(p.teamId).toBe(t.id);
        expect(getPlayer(p.id)).toBe(p);
      });
    }
    expect(new Set(allPlayers().map((p) => p.id)).size).toBe(192);
  });

  it('keeps every rating in 0-99', () => {
    for (const p of allPlayers()) {
      for (const v of [...Object.values(p.batting), ...Object.values(p.fielding)]) expect(inRange(v), p.id).toBe(true);
      if (p.bowling) {
        for (const v of [p.bowling.skill, p.bowling.movement, p.bowling.accuracy, p.bowling.stamina]) expect(inRange(v), p.id).toBe(true);
      }
    }
  });

  it('rates specialists and tailenders in the agreed bands', () => {
    for (const p of allPlayers()) {
      if (p.role === 'batter') {
        expect(Math.max(p.batting.vsPace, p.batting.vsSpin), p.id).toBeGreaterThanOrEqual(60);
        expect(Math.max(p.batting.vsPace, p.batting.vsSpin), p.id).toBeLessThanOrEqual(88);
      }
      if (p.role === 'bowler') {
        for (const v of [p.batting.vsPace, p.batting.vsSpin]) {
          expect(v, p.id).toBeGreaterThanOrEqual(15);
          expect(v, p.id).toBeLessThanOrEqual(35);
        }
      }
    }
  });

  it('puts exactly one keeper in each XI and gives keeping only to keepers', () => {
    for (const t of TEAMS) {
      const xi = t.squad.slice(0, XI_SIZE);
      expect(xi.filter((p) => p.role === 'keeper'), t.id).toHaveLength(1);
      expect(xi.filter((p) => p.fielding.keeping > 0), t.id).toHaveLength(1);
      const keeperIndex = xi.findIndex((p) => p.role === 'keeper');
      expect(keeperIndex, `${t.id} keeper bats 5-7`).toBeGreaterThanOrEqual(4);
      expect(keeperIndex).toBeLessThanOrEqual(6);
      // Reserves include a second keeper.
      expect(t.squad.slice(XI_SIZE).some((p) => p.role === 'keeper'), t.id).toBe(true);
    }
    for (const p of allPlayers()) {
      if (p.role === 'keeper') {
        expect(p.fielding.keeping, p.id).toBeGreaterThanOrEqual(65);
        expect(p.fielding.keeping, p.id).toBeLessThanOrEqual(90);
      } else {
        expect(p.fielding.keeping, p.id).toBe(0);
      }
    }
  });

  it('gives each XI at least five bowlers, two seamers and a spinner', () => {
    for (const t of TEAMS) {
      const b = xiBowlers(t.squad);
      expect(b.length, t.id).toBeGreaterThanOrEqual(5);
      expect(seamers(b).length, t.id).toBeGreaterThanOrEqual(2);
      expect(spinners(b).length, t.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('matches each side\'s bowling character', () => {
    const mix = (id: TeamId) => {
      const b = xiBowlers(getTeam(id).squad);
      return {
        spin: spinners(b).length,
        seam: seamers(b).length,
        fast: b.filter((p) => p.bowling!.style === 'fast').length,
        mediumish: b.filter((p) => p.bowling!.style === 'medium' || p.bowling!.style === 'fastMedium').length,
      };
    };
    for (const id of ['IND', 'SL', 'BAN', 'AFG'] as TeamId[]) {
      expect(mix(id).spin, id).toBeGreaterThanOrEqual(3);
      expect(getTeam(id).style.spinBias, id).toBeGreaterThanOrEqual(0.65);
    }
    for (const id of ['AUS', 'SA', 'NZ', 'ENG', 'WI'] as TeamId[]) {
      expect(mix(id).seam, id).toBeGreaterThanOrEqual(4);
      expect(getTeam(id).style.spinBias, id).toBeLessThanOrEqual(0.3);
    }
    expect(mix('PAK').fast).toBeGreaterThanOrEqual(2);
    expect(mix('PAK').spin).toBeGreaterThanOrEqual(2);
    for (const id of ['IRE', 'ZIM'] as TeamId[]) {
      expect(mix(id).mediumish, id).toBeGreaterThanOrEqual(4);
      expect(mix(id).fast, id).toBeLessThanOrEqual(1);
    }
    // Afghanistan has wrist spin.
    expect(xiBowlers(getTeam('AFG').squad).some((p) => p.bowling!.style === 'legSpin' || p.bowling!.style === 'leftArmWrist')).toBe(true);
  });

  it('obeys the variation, arm and speed rules', () => {
    const ranges = { fast: [140, 152], fastMedium: [130, 140], medium: [118, 130] } as const;
    for (const p of allPlayers()) {
      const b = p.bowling;
      if (!b) continue;
      expect(b.variations, p.id).toContain('stock');
      expect(new Set(b.variations).size, p.id).toBe(b.variations.length);
      for (const v of b.variations) expect(VARIATIONS_BY_STYLE[b.style], `${p.id} ${v}`).toContain(v);
      const arm = SPIN_ARM[b.style];
      if (arm) expect(b.arm, p.id).toBe(arm);
      if (isPace(b.style)) {
        const [lo, hi] = ranges[b.style as keyof typeof ranges];
        expect(b.speedKph, p.id).toBeGreaterThanOrEqual(lo);
        expect(b.speedKph, p.id).toBeLessThanOrEqual(hi);
      } else {
        expect(b.speedKph, p.id).toBeGreaterThanOrEqual(75);
        expect(b.speedKph, p.id).toBeLessThanOrEqual(95);
      }
    }
  });

  it('gives skilled bowlers more variations than part-timers', () => {
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const bowlers = allPlayers().filter((p) => p.bowling);
    const high = bowlers.filter((p) => p.bowling!.skill >= 75).map((p) => p.bowling!.variations.length);
    const low = bowlers.filter((p) => p.bowling!.skill < 60).map((p) => p.bowling!.variations.length);
    expect(avg(high)).toBeGreaterThan(avg(low) + 0.8);
  });

  it('has a plausible share of left-handers and some left-arm pace', () => {
    const all = allPlayers();
    const share = all.filter((p) => p.bats === 'L').length / all.length;
    expect(share).toBeGreaterThanOrEqual(0.24);
    expect(share).toBeLessThanOrEqual(0.36);
    for (const t of TEAMS) {
      const lefties = t.squad.filter((p) => p.bats === 'L').length;
      expect(lefties, t.id).toBeGreaterThanOrEqual(3);
      expect(lefties, t.id).toBeLessThanOrEqual(7);
    }
    const leftPace = all.filter((p) => p.bowling && isPace(p.bowling.style) && p.bowling.arm === 'L');
    expect(leftPace.length).toBeGreaterThanOrEqual(8);
  });

  it('keeps short names within 12 characters and unique per team', () => {
    for (const t of TEAMS) {
      const seen = new Set<string>();
      for (const p of t.squad) {
        expect(p.shortName.length, p.id).toBeGreaterThan(0);
        expect(p.shortName.length, `${p.id} ${p.shortName}`).toBeLessThanOrEqual(12);
        expect(seen.has(p.shortName), `${p.id} ${p.shortName}`).toBe(false);
        seen.add(p.shortName);
      }
    }
  });

  it('spreads team strength between about 55 and 70', () => {
    const s = TEAMS.map((t) => xiStrength(t.squad));
    expect(Math.max(...s)).toBeGreaterThanOrEqual(68);
    expect(Math.max(...s)).toBeLessThanOrEqual(72);
    expect(Math.min(...s)).toBeGreaterThanOrEqual(53);
    expect(Math.min(...s)).toBeLessThanOrEqual(58);
  });

  it('varies appearance within and across teams, with mostly helmets', () => {
    const all = allPlayers();
    const helmets = all.filter((p) => p.appearance.battingHeadwear === 'helmet').length;
    expect(helmets / all.length).toBeGreaterThan(0.75);
    expect(all.some((p) => p.appearance.battingHeadwear === 'cap')).toBe(true);
    expect(all.filter((p) => p.appearance.hair === 'mullet').length).toBeGreaterThanOrEqual(5);
    expect(all.filter((p) => p.appearance.facialHair === 'moustache').length).toBeGreaterThanOrEqual(10);
    expect(new Set(all.map((p) => p.appearance.skin)).size).toBe(6);
    for (const id of ['AUS', 'ENG', 'NZ', 'SA', 'IRE', 'ZIM'] as TeamId[]) {
      const skins = new Set(getTeam(id).squad.map((p) => p.appearance.skin));
      expect(skins.size, id).toBeGreaterThanOrEqual(id === 'IRE' ? 1 : 3);
    }
    for (const t of TEAMS) {
      expect(new Set(t.squad.map((p) => p.appearance.hair)).size, t.id).toBeGreaterThanOrEqual(3);
      expect(new Set(t.squad.map((p) => p.appearance.build)).size, t.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('is identical on every load (no randomness at import time)', async () => {
    const again = await import('./teams/build');
    const t = getTeam('IND');
    const rebuilt = again.buildPlayer({ teamId: 'IND', lift: 1, spinSkew: 1, aggression: 0.6 }, ['Vikram Sandhu', 'b', 'R', 74, '', '2tkbath'], 1);
    expect(rebuilt).toEqual(t.squad[0]);
  });

  it('points every team at an existing home ground', async () => {
    const { GROUNDS } = await import('./index');
    for (const t of TEAMS) expect(GROUNDS.some((g) => g.id === t.homeGroundId && g.countryId === t.id), t.id).toBe(true);
  });
});
