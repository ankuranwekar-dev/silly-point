import { describe, expect, it } from 'vitest';
import { createRng } from '../core';
import type { CommentaryKey } from '../core';
import { COMMENTARY, fillLine, pickLine } from './index';

const ALL_KEYS: CommentaryKey[] = [
  'dot', 'defended', 'left', 'beaten', 'single', 'twoOrThree', 'four', 'six',
  'edgeSafe', 'dropped', 'misfield', 'greatFielding', 'overthrows', 'quickSingle', 'nearRunOut', 'directHit',
  'wicketBowled', 'wicketCaught', 'wicketCaughtBehind', 'wicketLbw', 'wicketRunOut', 'wicketStumped', 'wicketHitWicket',
  'appealTurnedDown', 'wide', 'noBall', 'freeHit', 'byes', 'legByes',
  'bouncer', 'yorker', 'bigTurn', 'bigSwing', 'fastBall',
  'maiden', 'overComplete', 'fifty', 'hundred', 'fiveWickets', 'hatTrickBall', 'duck',
  'partnership50', 'partnership100', 'newBatter', 'bowlingChange',
  'inningsStart', 'inningsEnd', 'chaseStart', 'needRunsLate', 'closeFinish',
  'matchWon', 'matchTied', 'matchDrawn',
  'toss', 'declaration', 'followOn', 'newBall', 'lunch', 'tea', 'stumpsDay',
];
const HEAVY = new Set<CommentaryKey>([
  'dot', 'defended', 'single', 'four', 'six',
  'wicketBowled', 'wicketCaught', 'wicketCaughtBehind', 'wicketLbw', 'wicketRunOut', 'wicketStumped', 'wicketHitWicket',
]);
const ALLOWED = new Set(['batter', 'bowler', 'fielder', 'team', 'opponent', 'runs', 'score', 'wickets', 'overs', 'target', 'need', 'balls', 'speed', 'ground']);

describe('commentary coverage', () => {
  it('covers every key and nothing else', () => {
    expect(Object.keys(COMMENTARY).sort()).toEqual([...ALL_KEYS].sort());
  });

  it('has 400+ lines with the minimum per key', () => {
    let total = 0;
    for (const key of ALL_KEYS) {
      const n = COMMENTARY[key].length;
      total += n;
      expect(n, key).toBeGreaterThanOrEqual(HEAVY.has(key) ? 12 : 4);
    }
    expect(total).toBeGreaterThanOrEqual(400);
  });

  it('keeps lines short, tidy, unique and on-contract', () => {
    const seen = new Set<string>();
    for (const key of ALL_KEYS) {
      for (const line of COMMENTARY[key]) {
        expect(line.text.length, line.text).toBeLessThanOrEqual(110);
        expect(line.text.length, line.text).toBeGreaterThan(8);
        expect(line.text, line.text).toBe(line.text.trim());
        expect(['veteran', 'excitable', 'either']).toContain(line.by);
        for (const m of line.text.matchAll(/\{(\w*)\}/g)) expect(ALLOWED.has(m[1]!), `${key}: ${line.text}`).toBe(true);
        expect(line.text.replace(/\{\w+\}/g, ''), line.text).not.toMatch(/[{}]/);
        expect(seen.has(line.text), `duplicate: ${line.text}`).toBe(false);
        seen.add(line.text);
      }
    }
  });

  it('gives each voice something to say for every key', () => {
    for (const key of ALL_KEYS) {
      const by = COMMENTARY[key].map((l) => l.by);
      expect(by.some((b) => b === 'veteran' || b === 'either'), key).toBe(true);
      expect(by.some((b) => b === 'excitable' || b === 'either'), key).toBe(true);
    }
  });

  it('avoids the famous catchphrases and any game or board names', () => {
    const banned = ['sensational', 'cricket 9', 'brian lara', 'ea sports', 'ashes to ashes'];
    for (const key of ALL_KEYS) for (const l of COMMENTARY[key]) for (const b of banned) expect(l.text.toLowerCase()).not.toContain(b);
  });
});

describe('pickLine', () => {
  it('avoids lines used recently', () => {
    const rng = createRng(7);
    const recent: string[] = [];
    for (let i = 0; i < 40; i++) {
      const picked = pickLine('four', rng, recent);
      expect(recent.slice(-10)).not.toContain(picked.text);
      expect(COMMENTARY.four.some((l) => l.text === picked.text)).toBe(true);
      recent.push(picked.text);
    }
  });

  it('does not repeat until a key is exhausted, then recycles the oldest', () => {
    const rng = createRng(3);
    const n = COMMENTARY.maiden.length;
    const recent: string[] = [];
    for (let i = 0; i < n; i++) recent.push(pickLine('maiden', rng, recent).text);
    expect(new Set(recent).size).toBe(n);
    expect(pickLine('maiden', rng, recent).text).toBe(recent[0]);
  });

  it('alternates the two voices', () => {
    const rng = createRng(11);
    const recent: string[] = [];
    let switches = 0;
    let last: string | null = null;
    for (let i = 0; i < 60; i++) {
      const p = pickLine('dot', rng, recent.slice(-8));
      recent.push(p.text);
      if (last !== null && last !== p.by) switches++;
      last = p.by;
    }
    expect(switches).toBeGreaterThan(35);
  });

  it('is deterministic for a given seed', () => {
    const run = () => {
      const rng = createRng(99);
      const recent: string[] = [];
      const out: string[] = [];
      for (let i = 0; i < 20; i++) {
        const p = pickLine('wicketBowled', rng, recent);
        recent.push(p.text);
        out.push(`${p.by}:${p.text}`);
      }
      return out;
    };
    expect(run()).toEqual(run());
  });

  it('only returns a speaker who can say the line', () => {
    const rng = createRng(5);
    for (const key of ALL_KEYS) {
      for (let i = 0; i < 10; i++) {
        const p = pickLine(key, rng, []);
        const src = COMMENTARY[key].find((l) => l.text === p.text)!;
        expect(src.by === 'either' || src.by === p.by).toBe(true);
      }
    }
  });
});

describe('fillLine', () => {
  it('fills placeholders and blanks missing ones', () => {
    expect(fillLine('{batter} hits {runs} off {bowler}', { batter: 'A. Test', runs: 4, bowler: 'B. Test' })).toBe('A. Test hits 4 off B. Test');
    expect(fillLine('{batter} to {fielder}', { batter: 'X' })).toBe('X to ');
    expect(fillLine('plain', {})).toBe('plain');
  });

  it('leaves no braces after filling any real line', () => {
    const vars = { batter: 'A', bowler: 'B', fielder: 'C', team: 'T', opponent: 'O', runs: 1, score: '1', wickets: 0, overs: '1.0', target: 2, need: 1, balls: 1, speed: 90, ground: 'G' };
    for (const lines of Object.values(COMMENTARY)) for (const l of lines) expect(fillLine(l.text, vars)).not.toMatch(/[{}]/);
  });
});
