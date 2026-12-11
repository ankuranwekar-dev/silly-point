import { describe, expect, it } from 'vitest';
import { HALF_PITCH, SIM_DT, STRIKER_CREASE_Y, legSign, offSign } from '../../core/constants';
import { hashSeed } from '../../core/rng';
import { makeBallSetup, makeBowling, makeGround, makePlayer } from '../../core/testkit';
import type { BallSetup, BallState, BowlingStyle, DeliveryPlan, DeliveryRun, Hand, Variation } from '../../core/types';
import { chooseShot, createDelivery, gradeOf, lbwVerdict, naturalPath, physics, planeY, stepFreeBall, sweetZone } from './index';
import { flightNoBall, isWide } from './geometry';
import { crossingY, PX, PY, PZ, STRIDE, type Path } from './flight';

function setupFor(style: BowlingStyle, o: Partial<BallSetup> = {}, bowling = {}): { setup: BallSetup; bowlerId: string } {
  const bowler = makePlayer({ bowling: makeBowling(style, { accuracy: 99, skill: 99, ...bowling }) });
  return { setup: makeBallSetup({ bowler, ...o }), bowlerId: bowler.id };
}
function planOf(id: string, v: Variation, x: number, y: number, err = 0): DeliveryPlan {
  return { bowlerId: id, variation: v, side: 'over', target: { x, y }, releaseError: err };
}
function runAll(run: DeliveryRun): void {
  let g = 0;
  while (!run.done && g++ < 2000) run.step();
}
/** Straight-line path through points, for crafted law cases. */
function craftedPath(pts: { x: number; y: number; z: number }[], pitchAt: { x: number; y: number } | null): Path {
  const data = new Float64Array(pts.length * STRIDE);
  pts.forEach((p, k) => { data[k * STRIDE + PX] = p.x; data[k * STRIDE + PY] = p.y; data[k * STRIDE + PZ] = p.z; });
  return { n: pts.length, data, pitchTick: pitchAt ? 1 : -1, pitchAt };
}
/** A straight path crossing the pad line (y=8.84) at (xi, zi) and the stump line at (xs, zs). */
const line = (xi: number, zi: number, xs: number, zs: number): { x: number; y: number; z: number }[] => {
  const out = [];
  for (let y = 8; y <= 12; y += 0.2) {
    const t = (y - 8.84) / 1.22;
    out.push({ x: xi + (xs - xi) * t, y, z: zi + (zs - zi) * t });
  }
  return out;
};

describe('release', () => {
  const cases: [BowlingStyle, Variation, number, number][] = [
    ['fast', 'stock', 0, 4.5], ['fast', 'outswing', 0.2, 6.5], ['fast', 'inswing', -0.3, 8.8], ['fast', 'stock', 0.1, 1.5],
    ['legSpin', 'googly', 0, 5], ['offSpin', 'flighted', 0.3, 6], ['leftArmOrthodox', 'quicker', -0.2, 3.5], ['medium', 'slower', 0, 5],
  ];
  it.each(cases)('%s %s lands within 5 cm of the target without scatter', (style, v, x, y) => {
    const { setup, bowlerId } = setupFor(style);
    const { path } = naturalPath(setup, planOf(bowlerId, v, x, y), { noScatter: true });
    expect(path.pitchAt).not.toBeNull();
    expect(Math.hypot(path.pitchAt!.x - x, path.pitchAt!.y - y)).toBeLessThan(0.05);
  });
  it('a perfect tap by an accurate bowler pitches within 5 cm through createDelivery', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { setup, bowlerId } = setupFor('fast', { seed });
      const run = createDelivery(setup, planOf(bowlerId, 'stock', 0.1, 5));
      expect(Math.hypot(run.predictedPitch.x - 0.1, run.predictedPitch.y - 5)).toBeLessThan(0.05);
    }
  });
  it('release point follows arm and side; speed gun reads release speed', () => {
    const rh = makePlayer({ bowling: makeBowling('fast', { arm: 'R', speedKph: 140 }) });
    const lh = makePlayer({ bowling: makeBowling('fast', { arm: 'L', speedKph: 140 }) });
    const xs = (p: typeof rh, side: 'over' | 'round'): number => {
      const { path } = naturalPath(makeBallSetup({ bowler: p }), { ...planOf(p.id, 'stock', 0, 5), side }, { noScatter: true });
      return path.data[PX]!;
    };
    expect(xs(rh, 'over')).toBeCloseTo(-0.35); expect(xs(rh, 'round')).toBeCloseTo(0.75);
    expect(xs(lh, 'over')).toBeCloseTo(0.35); expect(xs(lh, 'round')).toBeCloseTo(-0.75);
    const run = createDelivery(makeBallSetup({ bowler: rh }), planOf(rh.id, 'slower', 0, 5));
    expect(run.speedKph).toBeCloseTo(112, 0);
  });
  it('sweet zone is wider for skilled, fresh bowlers and narrower for effort balls', () => {
    const skilled = makePlayer({ bowling: makeBowling('fast', { skill: 95 }) });
    const poor = makePlayer({ bowling: makeBowling('fast', { skill: 20 }) });
    expect(sweetZone(skilled, 0, 'stock')).toBeGreaterThan(sweetZone(poor, 0, 'stock'));
    expect(sweetZone(skilled, 1, 'stock')).toBeLessThan(sweetZone(skilled, 0, 'stock'));
    expect(sweetZone(skilled, 0, 'effort')).toBeLessThan(sweetZone(skilled, 0, 'stock'));
    for (const b of [skilled, poor]) expect(sweetZone(b, 0, 'stock')).toBeGreaterThanOrEqual(0.05);
    expect(sweetZone(skilled, 0, 'stock')).toBeLessThanOrEqual(0.22);
  });
});

describe('swing and spin directions', () => {
  const atY = (path: Path, y: number): number => crossingY(path, y)!.x;
  for (const bats of ['R', 'L'] as Hand[]) {
    it(`outswing goes to the off side, inswing to leg, for a ${bats} batter`, () => {
      const { setup, bowlerId } = setupFor('fast', { striker: makePlayer({ bats }), conditions: { pitch: 'flat', wear: 0, weather: 'overcast', light: 'day', ballAgeOvers: 0, ball: 'red' } });
      const out = naturalPath(setup, planOf(bowlerId, 'outswing', 0, 5), { noScatter: true }).path;
      const inn = naturalPath(setup, planOf(bowlerId, 'inswing', 0, 5), { noScatter: true }).path;
      // Before the pitch the swinging ball has moved sideways relative to its own pitch point.
      const dOut = atY(out, 2.5) - atY(out, 4.9);
      const dIn = atY(inn, 2.5) - atY(inn, 4.9);
      expect(Math.sign(dOut - dIn)).toBe(-offSign(bats));
    });
  }
  it('swing is later in the flight than the middle', () => {
    const { setup, bowlerId } = setupFor('fast', { conditions: { pitch: 'flat', wear: 0, weather: 'overcast', light: 'day', ballAgeOvers: 0, ball: 'red' } });
    const p = naturalPath(setup, planOf(bowlerId, 'outswing', 0, 7), { noScatter: true }).path;
    const vx = (y: number): number => crossingY(p, y)!.vx;
    const early = Math.abs(vx(-2) - vx(-8));
    const late = Math.abs(vx(6.5) - vx(-2));
    expect(late).toBeGreaterThan(early * 3);
  });
  const turn = (style: BowlingStyle, v: Variation): number => {
    const { setup, bowlerId } = setupFor(style, { conditions: { pitch: 'dusty', wear: 0.7, weather: 'sunny', light: 'day', ballAgeOvers: 30, ball: 'red' } });
    const p = naturalPath(setup, planOf(bowlerId, v, 0, 5), { noScatter: true }).path;
    // Sideways velocity just after the bounce minus just before it.
    const k = p.pitchTick;
    return p.data[(k + 6) * STRIDE + 3]! - p.data[(k - 2) * STRIDE + 3]!;
  };
  it('turn directions follow the Variation doc comment', () => {
    expect(turn('offSpin', 'stock')).toBeGreaterThan(0.5);
    expect(turn('legSpin', 'stock')).toBeLessThan(-0.5);
    expect(turn('legSpin', 'googly')).toBeGreaterThan(0.5);
    expect(turn('leftArmOrthodox', 'stock')).toBeLessThan(-0.5);
    expect(turn('leftArmWrist', 'stock')).toBeGreaterThan(0.5);
    expect(turn('leftArmWrist', 'googly')).toBeLessThan(-0.5);
    expect(turn('fast', 'offCutter')).toBeGreaterThan(0.3);
    expect(turn('fast', 'legCutter')).toBeLessThan(-0.3);
    expect(Math.abs(turn('legSpin', 'slider'))).toBeLessThan(Math.abs(turn('legSpin', 'stock')) * 0.35);
    expect(Math.abs(turn('legSpin', 'topSpinner'))).toBeLessThan(Math.abs(turn('legSpin', 'stock')) * 0.5);
    expect(Math.abs(turn('offSpin', 'flighted'))).toBeGreaterThan(Math.abs(turn('offSpin', 'quicker')));
  });
});

describe('law: wides, no-balls, LBW', () => {
  const lh = (x: number, fmt: 'oneDay' | 'test'): ReturnType<typeof createDelivery> => {
    const { setup, bowlerId } = setupFor('medium', { format: fmt });
    const run = createDelivery(setup, planOf(bowlerId, 'stock', x, 4.5));
    runAll(run);
    return run;
  };
  it('wide lines differ by format', () => {
    expect(lh(-1.8, 'oneDay').result!.extra).toBe('wide');
    expect(lh(1.8, 'oneDay').result!.extra).toBe('wide');
    expect(lh(0, 'oneDay').result!.extra).toBe('none');
    expect(isWide(-1.0, 'R', 'test')).toBe(false);
    expect(isWide(-1.0, 'R', 'oneDay')).toBe(true);
    expect(isWide(-1.3, 'R', 'test')).toBe(true);
    expect(isWide(0.95, 'R', 'test')).toBe(false);
    expect(isWide(1.3, 'R', 'test')).toBe(true);
    expect(lh(-1.8, 'oneDay').events.some((e) => e.kind === 'wide')).toBe(true);
  });
  it('a bat contact is never a wide', () => {
    const { setup, bowlerId } = setupFor('medium');
    const run = createDelivery(setup, planOf(bowlerId, 'stock', -0.95, 4.5));
    run.shot({ tick: 100, dir: 'W', button: 'ground' });
    runAll(run);
    if (run.result!.contact === 'bat') expect(run.result!.extra).toBe('none');
  });
  it('overstep happens for late taps beyond the zone, rarely otherwise', () => {
    let late = 0, perfect = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { setup, bowlerId } = setupFor('fast', { seed }, { accuracy: 60, skill: 60 });
      if (createDelivery(setup, planOf(bowlerId, 'stock', 0, 5, 1)).noBall === 'overstep') late++;
      if (createDelivery(setup, planOf(bowlerId, 'stock', 0, 5, 0)).noBall === 'overstep') perfect++;
    }
    expect(late).toBeGreaterThan(30);
    expect(perfect).toBeLessThan(late / 5);
  });
  it('high full toss and over-the-head ball are no-balls; low ones are not', () => {
    const high = craftedPath([{ x: 0, y: 0, z: 2 }, { x: 0, y: 6, z: 1.3 }, { x: 0, y: 9.5, z: 1.2 }, { x: 0, y: 11, z: 1.1 }], null);
    expect(flightNoBall(high, false)?.reason).toBe('highFullToss');
    const waist = craftedPath([{ x: 0, y: 0, z: 2 }, { x: 0, y: 9, z: 0.8 }, { x: 0, y: 11, z: 0.7 }], null);
    expect(flightNoBall(waist, false)).toBeNull();
    const bouncer: Path = { ...craftedPath([{ x: 0, y: 0, z: 2 }, { x: 0, y: 5, z: 0.04 }, { x: 0, y: 9, z: 2.1 }, { x: 0, y: 11, z: 2.2 }], { x: 0, y: 5 }) };
    expect(flightNoBall(bouncer, false)?.reason).toBe('overHead');
    const chest = craftedPath([{ x: 0, y: 0, z: 2 }, { x: 0, y: 5, z: 0.04 }, { x: 0, y: 9, z: 1.4 }, { x: 0, y: 11, z: 1.5 }], { x: 0, y: 5 });
    expect(flightNoBall(chest, false)).toBeNull();
    // Through the sim: a bouncer from a fast bowler aimed very short.
    const { setup, bowlerId } = setupFor('fast');
    const run = createDelivery(setup, planOf(bowlerId, 'stock', 0, 0.0));
    runAll(run);
    expect(run.noBall === 'overHead' || run.noBall === null).toBe(true);
  });
  describe('LBW table', () => {
    const pitchIn = { x: 0, y: 5 };
    const table: [string, { x: number; y: number; z: number }[], { x: number; y: number } | null, number, boolean, boolean, boolean][] = [
      // name, points, pitch, impactX, shotOffered, expectOut, expectAppeal
      ['plumb', line(0, 0.4, 0, 0.4), pitchIn, 0, false, true, true],
      ['plumb, shot offered', line(0.02, 0.4, 0.02, 0.4), pitchIn, 0.02, true, true, true],
      ['pitched outside leg', line(0, 0.4, 0, 0.4), { x: 0.4, y: 5 }, 0, false, false, true],
      ['struck outside off, shot offered', line(-0.3, 0.4, 0, 0.4), pitchIn, -0.3, true, false, true],
      ['struck outside off, no shot', line(-0.3, 0.4, 0, 0.4), pitchIn, -0.3, false, true, true],
      ['missing leg stump', line(0.3, 0.4, 0.3, 0.4), pitchIn, 0.3, false, false, false],
      ['going over the stumps', line(0, 0.5, 0, 1.2), pitchIn, 0, false, false, false],
      ['umpire\'s call on the edge', line(0.14, 0.4, 0.14, 0.4), pitchIn, 0.14, false, false, true],
    ];
    it.each(table)('%s', (_n, pts, pitch, ix, shot, out, appeal) => {
      const v = lbwVerdict(craftedPath(pts, pitch), ix, 'R', shot);
      expect(v.out).toBe(out);
      expect(v.appeal).toBe(appeal);
    });
    it('mirrors for a left-hander', () => {
      const p = craftedPath(line(0.3, 0.4, 0, 0.4), pitchIn); // outside off for a left-hander
      expect(lbwVerdict(p, 0.3, 'L', true).out).toBe(false);
      expect(lbwVerdict(p, 0.3, 'L', false).out).toBe(true);
    });
  });
});

describe('dismissals through the sim', () => {
  it('bowled: a yorker on the stumps can hit them and says so', () => {
    for (let seed = 1; seed < 400; seed++) {
      const { setup, bowlerId } = setupFor('fast', { seed });
      const run = createDelivery(setup, planOf(bowlerId, 'stock', -0.1, 8.9));
      runAll(run);
      if (run.result!.wicket?.kind === 'bowled') {
        const kinds = run.result!.events.map((e) => e.kind);
        expect(kinds).toContain('hitStumps');
        expect(run.result!.state).toBe('dead');
        expect(run.result!.wicket!.playerOutId).toBe(setup.striker.id);
        return;
      }
    }
    throw new Error('never bowled');
  });
  it('a leave outside off is never out', () => {
    for (let seed = 1; seed < 150; seed++) {
      const { setup, bowlerId } = setupFor('fast', { seed });
      const run = createDelivery(setup, planOf(bowlerId, 'stock', -0.8, 4.5));
      runAll(run);
      expect(run.result!.wicket).toBeNull();
    }
  });
  it('stumped: keeper up, spinner, big step-out drive that misses', () => {
    for (let seed = 1; seed < 800; seed++) {
      const { setup, bowlerId } = setupFor('legSpin', { seed, field: { preset: 'balanced', keeperUp: true, spots: [] } });
      const plan = planOf(bowlerId, 'stock', 0.2, 6.9);
      const probe = createDelivery(setup, plan);
      const plane = crossingY(naturalPath(setup, plan).path, planeY('front'))!;
      probe.shot({ tick: Math.round(plane.t - 26 - 12), dir: 'N', button: 'loft' });
      runAll(probe);
      const w = probe.result!.wicket;
      if (w?.kind === 'stumped') {
        expect(w.fielderId).toBe(setup.keeper.id);
        expect(probe.result!.events.some((e) => e.kind === 'hitStumps' && e.by === 'batter')).toBe(true);
        expect(probe.result!.state).toBe('dead');
        return;
      }
    }
    throw new Error('never stumped');
  });
});

describe('timing and shots', () => {
  it('grades follow the windows', () => {
    const p = 0.02, g = 0.05;
    expect(gradeOf(0.01, p, g)).toBe('perfect');
    expect(gradeOf(-0.04, p, g)).toBe('good');
    expect(gradeOf(-0.08, p, g)).toBe('early');
    expect(gradeOf(0.08, p, g)).toBe('late');
    expect(gradeOf(-0.2, p, g)).toBe('veryEarly');
    expect(gradeOf(0.2, p, g)).toBe('veryLate');
  });
  it('the shot event carries the grade of a shot played at a chosen offset', () => {
    const { setup, bowlerId } = setupFor('fast', { timing: { perfectS: 0.02, goodS: 0.056 } });
    const plan = planOf(bowlerId, 'stock', -0.3, 6.9);
    const plane = crossingY(naturalPath(setup, plan).path, planeY('front'))!;
    const grades: Record<string, number> = { perfect: 0, early: -0.09, late: 0.09, veryEarly: -0.2, veryLate: 0.2 };
    for (const [grade, off] of Object.entries(grades)) {
      const run = createDelivery(setup, plan);
      run.shot({ tick: Math.round(plane.t + off / SIM_DT - 26), dir: 'NW', button: 'ground' });
      runAll(run);
      expect(run.result!.timing).toBe(grade);
    }
  });
  it('shot table maps screen direction by hand and length', () => {
    const ctx = (bats: Hand, pitchY: number, lineX = 0): Parameters<typeof chooseShot>[1] => ({ bats, pitchY, lineX, heightZ: 0.5, spin: false });
    expect(chooseShot({ dir: 'NW', button: 'ground' }, ctx('R', 6.5)).shot).toBe('coverDrive');
    expect(chooseShot({ dir: 'NE', button: 'ground' }, ctx('L', 6.5)).shot).toBe('coverDrive');
    expect(chooseShot({ dir: 'NE', button: 'ground' }, ctx('R', 6.5)).shot).toBe('onDrive');
    expect(chooseShot({ dir: 'W', button: 'ground' }, ctx('R', 3)).shot).toBe('squareCut');
    expect(chooseShot({ dir: 'E', button: 'ground' }, ctx('R', 3)).shot).toBe('pull');
    expect(chooseShot({ dir: 'E', button: 'ground' }, ctx('L', 3)).shot).toBe('squareCut');
    expect(chooseShot({ dir: 'N', button: 'defend' }, ctx('R', 3)).shot).toBe('blockBack');
    expect(chooseShot({ dir: 'N', button: 'ground' }, ctx('R', 6.5)).foot).toBe('front');
    expect(chooseShot({ dir: 'N', button: 'ground' }, ctx('R', 3)).foot).toBe('back');
    expect(chooseShot({ dir: 'SW', button: 'ground' }, { ...ctx('R', 6.5), spin: true }).shot).toBe('reverseSweep');
  });
});

describe('free ball', () => {
  const ground = makeGround();
  const start = (): BallState => ({ pos: { x: 0, y: 8, z: 0.8 }, vel: { x: 0, y: -25, z: 6 }, spin: { x: 0, y: 0, z: 0 }, phase: 'struck', bounces: 0 });
  it('bounces, rolls, decelerates and stops', () => {
    let b = start();
    let lastSpeed = Infinity;
    let sawBounce = false, sawRoll = false;
    for (let i = 0; i < 6000 && b.phase !== 'dead'; i++) {
      b = stepFreeBall(b, ground, SIM_DT);
      if (b.bounces > 0) sawBounce = true;
      if (b.phase === 'rolling') {
        sawRoll = true;
        const s = Math.hypot(b.vel.x, b.vel.y);
        expect(s).toBeLessThanOrEqual(lastSpeed + 1e-9);
        lastSpeed = s;
      }
      expect(b.pos.z).toBeGreaterThanOrEqual(0.0359);
    }
    expect(sawBounce && sawRoll).toBe(true);
    expect(b.phase).toBe('dead');
    expect(b.pos.y).toBeLessThan(-30);
  });
  it('does not mutate its input and handles big dt', () => {
    const a = start();
    const out = stepFreeBall(a, ground, 0.5);
    expect(a.pos.y).toBe(8);
    expect(out.pos.y).toBeLessThan(8);
  });
});

describe('determinism and speed', () => {
  const play = (): { hash: number; run: DeliveryRun } => {
    const { setup, bowlerId } = setupFor('fast', { seed: 424242 }, { accuracy: 60, skill: 60 });
    const plan = planOf(bowlerId, 'outswing', 0.1, 5.2, 0.15);
    const run = createDelivery(setup, plan);
    run.shot({ tick: 80, dir: 'NW', button: 'ground' });
    runAll(run);
    const r = run.result!;
    const text = JSON.stringify([r.state, r.tick, r.ball, r.events, r.wicket, r.shot, r.timing, r.edge]);
    return { hash: hashSeed(text), run };
  };
  it('two identical runs are deep-equal', () => {
    const a = play(), b = play();
    expect(a.run.result).toEqual(b.run.result);
    expect(a.run.events).toEqual(b.run.events);
    expect(a.hash).toBe(b.hash);
  });
  it('pins one fixed case so later changes notice', () => {
    expect(play().hash).toBe(633724155);
  });
  it('a full delivery averages under 2 ms', () => {
    const t0 = process.hrtime.bigint();
    const n = 300;
    for (let i = 0; i < n; i++) {
      const { setup, bowlerId } = setupFor('fast', { seed: i + 1 }, { accuracy: 50 });
      const run = createDelivery(setup, planOf(bowlerId, i % 2 ? 'outswing' : 'stock', 0, 4 + (i % 5), 0.1));
      if (i % 3 === 0) run.shot({ tick: 80, dir: 'N', button: 'ground' });
      runAll(run);
    }
    const ms = Number(process.hrtime.bigint() - t0) / 1e6 / n;
    expect(ms).toBeLessThan(2);
  });
  it('exposes the PhysicsApi object', () => {
    expect(typeof physics.createDelivery).toBe('function');
    expect(legSign('R')).toBe(1);
    void STRIKER_CREASE_Y; void HALF_PITCH;
  });
});
