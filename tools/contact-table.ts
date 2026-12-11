/**
 * Contact table: thousands of seeded deliveries per (shot x length x timing grade),
 * printing outcome rates. Run: npx tsx tools/contact-table.ts [n]
 */
import { SIM_DT, STRIKER_CREASE_Y } from '../src/core/constants';
import { makeBallSetup, makeBowling, makePlayer } from '../src/core/testkit';
import type { Dir8, ShotButton, TimingGrade } from '../src/core/types';
import { chooseShot, createDelivery, naturalPath, planeY } from '../src/sim/physics';
import { crossingY } from '../src/sim/physics/flight';
import { TUNING } from '../src/sim/physics/tuning';

const N = Number(process.argv[2] ?? 600);
const GOOD = 0.056, PERFECT = 0.021;
const OFFSET: Record<TimingGrade, number> = {
  perfect: 0, good: (PERFECT + GOOD) / 2 * 0.9, early: -1.6 * GOOD, late: 1.6 * GOOD, veryEarly: -3.4 * GOOD, veryLate: 3.4 * GOOD,
};
const LENGTHS: Record<string, number> = { short: 2.5, good: 4.9, full: 6.9, fullToss: 8.6 };

export interface Row {
  n: number; clean: number; edge: number; miss: number; bowled: number; lbw: number; stumped: number; wicketOther: number;
  avgExit: number; sixes: number; lofts: number; inPlay: number;
}

export function runCell(opts: {
  dir: Dir8; button: ShotButton | 'leave'; length: number; grade: TimingGrade; lineX: number; n: number; style?: 'fast' | 'legSpin'; keeperUp?: boolean;
}): Row & { shots: Record<string, number> } {
  const r = { n: opts.n, clean: 0, edge: 0, miss: 0, bowled: 0, lbw: 0, stumped: 0, wicketOther: 0, avgExit: 0, sixes: 0, lofts: 0, inPlay: 0, shots: {} as Record<string, number> };
  let exitSum = 0, exitN = 0;
  for (let i = 0; i < opts.n; i++) {
    const style = opts.style ?? 'fast';
    const bowler = makePlayer({ bowling: makeBowling(style, { accuracy: 99, skill: 60 }) });
    const setup = makeBallSetup({ seed: 1000 + i, bowler, field: { preset: 'balanced', keeperUp: opts.keeperUp ?? style === 'legSpin', spots: [] }, timing: { perfectS: PERFECT, goodS: GOOD } });
    const plan = { bowlerId: bowler.id, variation: 'stock' as const, side: 'over' as const, target: { x: opts.lineX, y: opts.length }, releaseError: 0 };
    const run = createDelivery(setup, plan);
    if (opts.button !== 'leave') {
      const { path } = naturalPath(setup, plan);
      const crease = crossingY(path, STRIKER_CREASE_Y);
      const chosen = chooseShot({ dir: opts.dir, button: opts.button }, { bats: 'R', pitchY: path.pitchAt?.y ?? Infinity, lineX: crease?.x ?? 0, heightZ: crease?.z ?? 0.5, spin: style === 'legSpin' });
      const plane = crossingY(path, planeY(chosen.foot));
      const planeT = plane ? plane.t : run.arrivalTick;
      const tick = Math.round(planeT + OFFSET[opts.grade] / SIM_DT - TUNING.swingTicks);
      run.shot({ tick: Math.max(1, tick), dir: opts.dir, button: opts.button });
      r.shots[chosen.shot] = (r.shots[chosen.shot] ?? 0) + 1;
    }
    let guard = 0;
    while (!run.done && guard++ < 1500) run.step();
    const res = run.result!;
    const kinds = res.events.map((e) => e.kind);
    if (opts.button !== 'leave') {
      if (res.contact === 'bat' && !kinds.includes('edged')) r.clean++;
      else if (kinds.includes('edged')) r.edge++;
      else if (kinds.includes('beaten')) r.miss++;
    }
    if (res.wicket?.kind === 'bowled') r.bowled++;
    else if (res.wicket?.kind === 'lbw') r.lbw++;
    else if (res.wicket?.kind === 'stumped') r.stumped++;
    else if (res.wicket) r.wicketOther++;
    if (res.state === 'inPlay') r.inPlay++;
    if (res.contact === 'bat' && !kinds.includes('edged')) {
      const v = res.ball.vel;
      exitSum += Math.hypot(v.x, v.y, v.z); exitN++;
      if (opts.button === 'loft') {
        r.lofts++;
        // Carry distance with the free-ball model against a 70 m rope.
        if (carry(res.ball) >= 70) r.sixes++;
      }
    }
  }
  r.avgExit = exitN ? exitSum / exitN : 0;
  return r;
}

import { stepFreeBall } from '../src/sim/physics';
import { makeGround } from '../src/core/testkit';
import type { BallState } from '../src/core/types';
/** Horizontal distance from the striker at first bounce (a six carries the rope on the full). */
export function carry(b: BallState): number {
  let ball = b;
  const g = makeGround();
  for (let i = 0; i < 2000 && ball.bounces === 0 && ball.phase !== 'dead'; i++) ball = stepFreeBall(ball, g, SIM_DT);
  return Math.hypot(ball.pos.x, ball.pos.y - STRIKER_CREASE_Y);
}

function pct(a: number, n: number): string { return `${((100 * a) / n).toFixed(0)}`.padStart(4); }

const cases: { name: string; dir: Dir8; button: ShotButton | 'leave'; len: string; lineX: number; style?: 'fast' | 'legSpin' }[] = [
  { name: 'cover drive half-volley', dir: 'NW', button: 'ground', len: 'full', lineX: -0.35 },
  { name: 'straight drive half-volley', dir: 'N', button: 'ground', len: 'full', lineX: 0 },
  { name: 'on drive half-volley', dir: 'NE', button: 'ground', len: 'full', lineX: 0.2 },
  { name: 'cover drive good length', dir: 'NW', button: 'ground', len: 'good', lineX: -0.35 },
  { name: 'slog good length', dir: 'NE', button: 'loft', len: 'good', lineX: 0 },
  { name: 'lofted straight, full', dir: 'N', button: 'loft', len: 'full', lineX: 0 },
  { name: 'lofted on, full', dir: 'NE', button: 'loft', len: 'full', lineX: 0.15 },
  { name: 'pull, short', dir: 'E', button: 'ground', len: 'short', lineX: 0.1 },
  { name: 'square cut, short wide', dir: 'W', button: 'ground', len: 'short', lineX: -0.6 },
  { name: 'defend, good', dir: null, button: 'defend', len: 'good', lineX: 0 },
  { name: 'drive to short (wrong)', dir: 'N', button: 'ground', len: 'short', lineX: 0 },
  { name: 'sweep vs spin, full', dir: 'SE', button: 'ground', len: 'full', lineX: 0, style: 'legSpin' },
  { name: 'drive vs spin, full (keeper up)', dir: 'N', button: 'ground', len: 'full', lineX: 0.2, style: 'legSpin' },
  { name: 'leave, straight good', dir: null, button: 'leave', len: 'good', lineX: 0 },
  { name: 'leave, wide off', dir: null, button: 'leave', len: 'good', lineX: -0.8 },
  { name: 'leave, yorker straight', dir: null, button: 'leave', len: 'fullToss', lineX: 0 },
];
const grades: TimingGrade[] = ['perfect', 'good', 'early', 'late', 'veryEarly', 'veryLate'];

console.info(`n=${N} per cell. columns: clean edge miss | bowled lbw stumped other | avgExit sixes%(of lofts, carry>=70m)`);
for (const c of cases) {
  console.info(`\n${c.name} (${c.len})`);
  for (const g of c.button === 'leave' ? (['perfect'] as TimingGrade[]) : grades) {
    const r = runCell({ dir: c.dir, button: c.button, length: LENGTHS[c.len]!, grade: g, lineX: c.lineX, n: N, style: c.style });
    console.info(`  ${g.padEnd(9)} ${pct(r.clean, r.n)} ${pct(r.edge, r.n)} ${pct(r.miss, r.n)} |${pct(r.bowled, r.n)}${pct(r.lbw, r.n)}${pct(r.stumped, r.n)}${pct(r.wicketOther, r.n)} | ${r.avgExit.toFixed(1)} ${r.lofts ? pct(r.sixes, r.lofts) : '   -'}`);
  }
}
