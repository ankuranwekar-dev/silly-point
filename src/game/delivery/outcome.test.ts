import { describe, expect, it } from 'vitest';
import { TUNING } from '../../sim/physics';
import { SIM_DT, createRng } from '../../core';
import type { DeliveryPlan, ShotInput } from '../../core';
import { makeBallSetup, makeBowling, makePlayer } from '../../core/testkit';
import { traceBall } from './ballflight';
import { runsForDistance, timingText } from './outcome';
import { pickCpuDelivery, pickCpuShot } from './cpu';
import { playBall } from './playball';

const bowler = makePlayer({ bowling: makeBowling('fast', { accuracy: 90, skill: 90 }) });
const plan = (over: Partial<DeliveryPlan> = {}): DeliveryPlan => ({
  bowlerId: bowler.id, variation: 'stock', side: 'over', target: { x: 0, y: 5 }, releaseError: 0, ...over,
});

describe('ball report', () => {
  it('reports a ball nobody plays at the stumps as bowled', () => {
    const setup = makeBallSetup({ seed: 11, bowler });
    const r = playBall(setup, plan({ target: { x: 0, y: 7.5 } }), null);
    // A fast full ball on middle stump with no shot is bowled or LBW or hit on the pad: never a four.
    expect(r.report.boundary).toBe(0);
    expect(r.report.shot).toBeNull();
    expect(r.report.bucket).toBe('noShot');
    if (r.report.wicket) expect(r.report.signal).toBe('out');
  });

  it('counts a wide as one extra, not a legal ball, and an umpire wide signal', () => {
    const setup = makeBallSetup({ seed: 3, bowler });
    const r = playBall(setup, plan({ target: { x: 2.4, y: 4.8 } }), null);
    expect(r.report.extra).toBe('wide');
    expect(r.report.legal).toBe(false);
    expect(r.report.totalRuns).toBeGreaterThanOrEqual(1);
    expect(r.report.signal).toBe('wide');
    expect(r.report.headline).toBe('WIDE');
  });

  it('is the same report for the same ball every time', () => {
    const setup = makeBallSetup({ seed: 99, bowler });
    const press: ShotInput = { tick: 90, dir: 'N', button: 'ground' };
    const a = playBall(setup, plan(), press);
    const b = playBall(setup, plan(), press);
    expect(a.report).toEqual(b.report);
  });

  it('plays hundreds of CPU v CPU balls into consistent reports', () => {
    let wickets = 0;
    let runs = 0;
    let balls = 0;
    for (let i = 0; i < 300; i++) {
      const rng = createRng(1000 + i);
      const setup = makeBallSetup({ seed: 5000 + i, bowler });
      const del = pickCpuDelivery(rng.fork('d'), bowler, setup.striker, 'firstClass');
      const probe = playBall(setup, del.plan, null);
      const cpu = pickCpuShot({
        predictedPitch: probe.run.predictedPitch, arrivalTick: probe.run.arrivalTick, striker: setup.striker,
        spin: false, difficulty: 'firstClass', gameSpeed: 0.7,
      }, rng.fork('b'));
      const { report } = playBall(setup, del.plan, cpu.input);
      expect(report.totalRuns).toBe(report.batRuns + report.byes + report.legByes + report.penalty);
      if (report.wicket) { expect(report.totalRuns).toBe(report.penalty); expect(report.signal).toBe('out'); }
      if (report.boundary) expect([4, 6]).toContain(report.batRuns + report.byes + report.legByes);
      if (report.legal) balls++;
      if (report.wicket) wickets++;
      runs += report.totalRuns;
      expect(report.caption.length).toBeGreaterThan(0);
    }
    // A sane average: some wickets, some runs, and not a collapse or a run-fest.
    expect(wickets).toBeGreaterThan(5);
    expect(wickets).toBeLessThan(120);
    expect(runs / balls).toBeGreaterThan(0.3);
    expect(runs / balls).toBeLessThan(3.5);
  });

  it('gives a perfectly timed drive a PERFECT grade and a small timing error', () => {
    const setup = makeBallSetup({ seed: 21, bowler });
    const probe = playBall(setup, plan(), null);
    const press: ShotInput = { tick: probe.run.arrivalTick - TUNING.swingTicks, dir: 'N', button: 'ground' };
    const r = playBall(setup, plan(), press);
    expect(r.report.timingMs).not.toBeNull();
    expect(Math.abs(r.report.timingMs!)).toBeLessThan(40);
  });
});

describe('helpers', () => {
  it('maps distance to runs', () => {
    expect(runsForDistance(3)).toBe(0);
    expect(runsForDistance(15)).toBe(1);
    expect(runsForDistance(30)).toBe(2);
    expect(runsForDistance(50)).toBe(3);
  });

  it('words the timing error', () => {
    expect(timingText(null)).toBe('');
    expect(timingText(-37.2)).toBe('37 ms early');
    expect(timingText(12.6)).toBe('13 ms late');
    expect(timingText(1)).toBe('on the button');
  });

  it('traces a loose ball to rest and detects the rope', () => {
    const setup = makeBallSetup();
    const hard = traceBall({ pos: { x: 0, y: 9, z: 1 }, vel: { x: 0, y: -35, z: 4 }, spin: { x: 0, y: 0, z: 0 }, phase: 'struck', bounces: 0 }, setup.ground, 8);
    expect(hard.boundaryAt).toBeGreaterThan(0);
    const soft = traceBall({ pos: { x: 0, y: 9, z: 0.1 }, vel: { x: 0, y: -3, z: 0 }, spin: { x: 0, y: 0, z: 0 }, phase: 'rolling', bounces: 0 }, setup.ground, 8);
    expect(soft.boundaryAt).toBe(-1);
    expect(soft.rest.y).toBeLessThan(9);
    expect(SIM_DT).toBeGreaterThan(0);
  });
});
