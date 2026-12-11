/** Wicket-keeper, front view. Left/right are screen sides. */
import type { KeeperAnim, FielderAnim } from '../../core/types';
import type { AnimDef } from '../animdef';
import { k, mirrorAnim } from '../animdef';
import type { Key, PartialPose } from '../pose';

export const CROUCH_BASE: PartialPose = {
  hy: 36, lean: 0, tw: 1, near: 1, fLx: -12, fRx: 12, fLy: 0, fRy: 0, faL: -60, faR: 60, kL: -90, kR: 90, eL: -60, eR: 60,
  hLx: -11, hLy: -27, hRx: 11, hRy: -27,
};

const KEEP: PartialPose = { ...CROUCH_BASE };

const DIVE_L: Key[] = [
  k(0, {}),
  // push off: the legs drive and the body tips over
  k(0.2, { hy: 36, lean: -30, hLx: -20, hLy: -10, hRx: -8, hRy: -14, fLx: -14, fRx: 8, fLy: 2, fRy: 4, kL: -90, kR: -90 }, 'out'),
  // airborne and stretched flat, feet trailing high, head up and looking ahead
  k(0.5, { hx: -16, hy: 36, lean: -78, hLx: -36, hLy: 9, hRx: -28, hRy: 11, fLx: 7, fLy: 27, fRx: 12, fRy: 31, kL: 90, kR: 90, tw: 0.9, neck: 30 }, 'out'),
  k(0.78, { hx: -22, hy: 26, lean: -84, hLx: -38, hLy: 7, hRx: -30, hRy: 9, fLx: 6, fLy: 20, fRx: 13, fRy: 24, kL: 90, kR: 90, tw: 0.9, neck: 30 }, 'out'),
  // lands on the chest and slides
  k(1, { hx: -26, hy: 14, lean: -86, hLx: -38, hLy: 4, hRx: -31, hRy: 6, fLx: 4, fLy: 8, fRx: 15, fRy: 4, kL: 90, kR: 90, tw: 0.9, neck: 24 }, 'out'),
];

export const KEEPER_ANIMS: Record<KeeperAnim, AnimDef> = {
  stance: { view: 'front', frames: 6, fps: 5, loop: true, base: KEEP, keys: [k(0, {}), k(0.5, { hy: 35, hLy: -26 }, 'smooth'), k(1, {}, 'smooth')] },
  crouch: { view: 'front', frames: 6, fps: 5, loop: true, base: KEEP, keys: [k(0, { hy: 30, lean: 3, hLx: -9, hLy: -33, hRx: 9, hRy: -33, fLx: -14, fRx: 14 }), k(0.5, { hy: 29.4, lean: 3, hLx: -9, hLy: -33, hRx: 9, hRy: -33, fLx: -14, fRx: 14 }, 'smooth'), k(1, { hy: 30, lean: 3, hLx: -9, hLy: -33, hRx: 9, hRy: -33, fLx: -14, fRx: 14 }, 'smooth')] },
  take: {
    view: 'front', frames: 6, fps: 12, loop: false, base: KEEP,
    keys: [k(0, { hy: 30, lean: 3, hLx: -9, hLy: -33, hRx: 9, hRy: -33, fLx: -14, fRx: 14 }), k(0.4, { hy: 33, hLx: -7, hLy: -14, hRx: 7, hRy: -14 }, 'out'), k(1, { hy: 38, hLx: -6, hLy: -8, hRx: 6, hRy: -8, fLx: -11, fRx: 11 }, 'smooth')],
  },
  diveLeft: { view: 'front', frames: 8, fps: 14, loop: false, base: KEEP, keys: DIVE_L },
  diveRight: mirrorAnim({ view: 'front', frames: 8, fps: 14, loop: false, base: KEEP, keys: DIVE_L }),
  stumping: {
    view: 'front', frames: 8, fps: 14, loop: false, base: KEEP,
    keys: [
      k(0, { hy: 42, hLx: -9, hLy: -22, hRx: 9, hRy: -22, fLx: -10, fRx: 10 }),
      k(0.3, { hy: 40, lean: 6, hLx: -9, hLy: -14, hRx: 8, hRy: -16 }, 'out'),
      k(0.55, { hy: 42, lean: 12, hLx: -14, hLy: -6, hRx: -4, hRy: -10, fLx: -9, fRx: 12 }, 'in'),
      k(1, { hy: 44, lean: 6, hLx: -16, hLy: -8, hRx: -6, hRy: -12, fLx: -9, fRx: 11 }, 'smooth'),
    ],
  },
  appeal: {
    view: 'front', frames: 8, fps: 10, loop: true, base: { ...KEEP, shout: 1, hy: 44 },
    keys: [
      k(0, { hLx: -13, hLy: 22, hRx: 13, hRy: 22, fLx: -9, fRx: 9 }),
      k(0.5, { hy: 50, hLx: -12, hLy: 30, hRx: 12, hRy: 30, fLx: -8, fRx: 8, fLy: 3, fRy: 3 }, 'smooth'),
      k(1, { hLx: -13, hLy: 22, hRx: 13, hRy: 22, fLx: -9, fRx: 9 }, 'smooth'),
    ],
  },
  celebrate: {
    view: 'front', frames: 8, fps: 10, loop: true, base: { ...KEEP, shout: 1, hy: 44 },
    keys: [
      k(0, { hLx: -16, hLy: 24, hRx: 16, hRy: 24, fLx: -9, fRx: 9 }),
      k(0.25, { hy: 56, hLx: -13, hLy: 34, hRx: 13, hRy: 34, fLx: -8, fRx: 8, fLy: 6, fRy: 6 }, 'out'),
      k(0.5, { hLx: -16, hLy: 22, hRx: 16, hRy: 22, fLx: -9, fRx: 9 }, 'in'),
      k(0.75, { hy: 56, hLx: -13, hLy: 34, hRx: 13, hRy: 34, fLx: -8, fRx: 8, fLy: 6, fRy: 6 }, 'out'),
      k(1, { hLx: -16, hLy: 24, hRx: 16, hRy: 24, fLx: -9, fRx: 9 }, 'in'),
    ],
  },
};

// ── fielders (front view, no gear) ──
const FIELD: PartialPose = { ...CROUCH_BASE, hy: 39, fLx: -10, fRx: 10, hLx: -10, hLy: -25, hRx: 10, hRy: -25 };

/** Front-view running: pumping bent arms, big knee lift, and a bob. `amp` scales it for walking. */
function frontRun(amp: number, _armY: number): Key[] {
  const arm = (fwd: boolean): { x: number; y: number } => (fwd ? { y: -6 + (1 - amp) * -16, x: 9 } : { y: -30, x: 14 });
  const mk = (hy: number, lift: number, side: 1 | -1, hx: number): PartialPose => {
    const f = arm(side === 1), g = arm(side !== 1);
    return {
      hy, hx, fLx: -7, fRx: 7, fLy: side === 1 ? lift * amp : 0, fRy: side === -1 ? lift * amp : 0,
      kL: -60, kR: 60, eL: -55, eR: 55,
      hLx: -(side === 1 ? g.x : f.x), hLy: side === 1 ? g.y : f.y,
      hRx: side === 1 ? f.x : g.x, hRy: side === 1 ? f.y : g.y,
    };
  };
  const A = mk(44, 14, 1, -1.5), B = mk(50, 5, 1, 0), C = mk(44, 14, -1, 1.5), D = mk(50, 5, -1, 0);
  return [k(0, A), k(0.25, B), k(0.5, C), k(0.75, D), k(1, A)];
}

const FIELD_DIVE = mirrorAnim({ view: 'front', frames: 8, fps: 14, loop: false, base: FIELD, keys: DIVE_L });

export const FIELDER_ANIMS: Record<FielderAnim, AnimDef> = {
  idle: { view: 'front', frames: 6, fps: 5, loop: true, base: FIELD, keys: [k(0, {}), k(0.5, { hy: 38, hLy: -24, hRy: -24 }, 'smooth'), k(1, {}, 'smooth')] },
  walkIn: { view: 'front', frames: 6, fps: 8, loop: true, base: { ...FIELD, tw: 1, hy: 46 }, keys: frontRun(0.45, -32) },
  run: { view: 'front', frames: 6, fps: 14, loop: true, base: { ...FIELD, hy: 46 }, keys: frontRun(1, -34) },
  dive: { ...FIELD_DIVE, base: FIELD },
  pickUp: {
    view: 'front', frames: 6, fps: 12, loop: false, base: FIELD,
    keys: [k(0, { hy: 44, fLx: -8, fRx: 8, hLx: -11, hLy: -28, hRx: 11, hRy: -28 }), k(0.45, { hy: 29, lean: 12, hLx: -9, hLy: -34, hRx: 4, hRy: -35, fLx: -12, fRx: 12 }, 'out'), k(1, { hy: 41, lean: 4, hLx: -9, hLy: -22, hRx: 5, hRy: -14, fLx: -10, fRx: 10 }, 'smooth')],
  },
  throw: {
    view: 'front', frames: 8, fps: 14, loop: false, base: FIELD,
    keys: [
      k(0, { hy: 44, hLx: -12, hLy: -18, hRx: 11, hRy: -26 }),
      k(0.3, { hy: 45, lean: -6, hLx: -16, hLy: 4, hRx: 16, hRy: 14, fLx: -9, fRx: 11 }, 'out'),
      k(0.55, { hy: 43, lean: 8, hLx: -14, hLy: -10, hRx: 3, hRy: 30, fLx: -9, fLy: -3, fRx: 10 }, 'in'),
      k(1, { hy: 42, lean: 12, hLx: -12, hLy: -22, hRx: -10, hRy: -28, fLx: -9, fLy: -4, fRx: 10 }, 'smooth'),
    ],
  },
  catchHigh: {
    view: 'front', frames: 8, fps: 12, loop: false, base: FIELD,
    keys: [
      k(0, { hy: 40 }),
      k(0.3, { hy: 54, fLx: -7, fRx: 7, fLy: 4, fRy: 4, hLx: -6, hLy: 37, hRx: 6, hRy: 37 }, 'out'),
      k(0.6, { hy: 52, fLx: -7, fRx: 7, fLy: 3, fRy: 3, hLx: -2.5, hLy: 38, hRx: 2.5, hRy: 38 }),
      k(1, { hy: 41, lean: 2, hLx: -6, hLy: -4, hRx: 6, hRy: -4, fLx: -10, fRx: 10 }, 'smooth'),
    ],
  },
  catchLow: {
    view: 'front', frames: 8, fps: 12, loop: false, base: FIELD,
    keys: [
      k(0, { hy: 40 }),
      k(0.35, { hy: 27, lean: 6, fLx: -13, fRx: 13, hLx: -6, hLy: -38, hRx: 6, hRy: -38 }, 'out'),
      k(0.65, { hy: 27, lean: 6, fLx: -13, fRx: 13, hLx: -3, hLy: -36, hRx: 3, hRy: -36 }),
      k(1, { hy: 36, lean: 2, hLx: -6, hLy: -16, hRx: 6, hRy: -16 }, 'smooth'),
    ],
  },
  celebrate: { ...KEEPER_ANIMS.celebrate, base: { ...KEEPER_ANIMS.celebrate.base, hy: 44 } },
  appeal: { ...KEEPER_ANIMS.appeal },
};
