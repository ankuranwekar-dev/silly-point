/**
 * Batter animations. Shots are side-on (right-hander, chest to screen-left, head turned to the
 * camera). run / celebrate / walkOff are front views, nonStriker is a back view.
 * Bat angle: blade direction, 0 = down, -90 = pointing screen-left, +90 = right, 180 = up.
 */
import type { BatterAnim } from '../../core/types';
import type { AnimDef } from '../animdef';
import { k } from '../animdef';
import type { Key, PartialPose } from '../pose';

/** Side-on stance: the base every profile batter pose is merged over. */
export const SIDE_BASE: PartialPose = {
  hy: 44, lean: -8, tw: 0.22, near: 1, fLx: -11, fLy: -2, fRx: 9, fRy: 0, faL: -70, faR: -70,
  kL: -90, kR: -90, eL: -25, eR: -25, bo: 1, bx: -9, by: -31, ba: -6, bw: 0.6, bt: 1, hox: -1,
};

interface Shot {
  /** backlift: grip x, y, bat angle, lean */
  bl: PartialPose;
  /** contact pose */
  c: PartialPose;
  /** follow-through pose (merged over contact) */
  f: PartialPose;
  /** settled finish (merged over follow) */
  e?: PartialPose;
}

const CT = 5 / 9;

function shot(s: Shot): AnimDef {
  const c = { hy: 44, ...s.c };
  const f = { ...c, ...s.f };
  const e = { ...f, ...(s.e ?? {}) };
  const bl = { hy: 45, ...s.bl };
  const keys: Key[] = [
    k(0, {}),
    k(2 / 9, bl, 'out'),
    k(CT, c, 'in'),
    k(7 / 9, f, 'out'),
    k(1, e, 'smooth'),
  ];
  return { view: 'side', frames: 10, fps: 14, loop: false, base: SIDE_BASE, keys, markers: { contact: CT } };
}

const BACKLIFT: PartialPose = { bx: -6, by: -14, ba: 150, lean: -6, bw: 0.7 };

const SHOTS: Partial<Record<BatterAnim, AnimDef>> = {
  blockFront: shot({
    bl: { bx: -11, by: -20, ba: 60, lean: -10 },
    c: { bx: -17, by: -24, ba: -6, bw: 0.9, lean: -18, fLx: -15, fLy: -4, hy: 41 },
    f: { bx: -17, by: -26, ba: -4 }, e: { bx: -16, by: -28, ba: -5, lean: -14 },
  }),
  blockBack: shot({
    bl: { bx: -8, by: -10, ba: 130, lean: -4 },
    c: { bx: -12, by: -14, ba: 12, bw: 0.9, lean: -4, hy: 46, fRx: 12, fLx: -9, fLy: -1 },
    f: { bx: -12, by: -15, ba: 10 }, e: { bx: -11, by: -22, ba: 4, lean: -6 },
  }),
  driveStraight: shot({
    bl: { ...BACKLIFT, by: -6, ba: 165 },
    c: { bx: -13, by: -28, ba: -10, bw: 1, lean: -24, fLx: -15, fLy: -6, fRx: 11, hy: 40, tw: 0.35 },
    f: { bx: -11, by: 8, ba: -168, lean: -16, tw: 0.4, hy: 43 }, e: { bx: -9, by: 12, ba: -172, lean: -12, hy: 45 },
  }),
  driveCover: shot({
    bl: { ...BACKLIFT, by: -6, ba: 165 },
    c: { bx: -21, by: -29, ba: -32, bw: 0.55, lean: -24, fLx: -18, fLy: -5, fRx: 10, hy: 40, tw: 0.3 },
    f: { bx: -16, by: 4, ba: -150, lean: -14, tw: 0.35, hy: 43 }, e: { bx: -14, by: 8, ba: -158, lean: -10, hy: 45 },
  }),
  driveOn: shot({
    bl: { ...BACKLIFT, by: -6, ba: 165 },
    c: { bx: -5, by: -28, ba: 14, bw: 0.95, lean: -22, fLx: -13, fLy: -6, fRx: 10, hy: 40, tw: 0.45 },
    f: { bx: 4, by: 2, ba: 170, lean: -12, tw: 0.55, hy: 43 }, e: { bx: 6, by: 6, ba: 160, lean: -8, hy: 45 },
  }),
  punchBack: shot({
    bl: { ...BACKLIFT, by: -10, ba: 140 },
    c: { bx: -15, by: -19, ba: -38, bw: 0.7, lean: 0, fLx: -8, fRx: 13, fRy: 0, hy: 46, tw: 0.3 },
    f: { bx: -17, by: -9, ba: -100, lean: -2 }, e: { bx: -15, by: -12, ba: -90, lean: -4 },
  }),
  cut: shot({
    bl: { bx: -4, by: -6, ba: 150, lean: 2 },
    c: { bx: -14, by: -14, ba: -82, bw: 0.5, lean: 6, fLx: -6, fRx: 15, fRy: 1, hy: 46, tw: 0.5 },
    f: { bx: -20, by: -4, ba: -125, lean: 8, tw: 0.55 }, e: { bx: -18, by: -2, ba: -130, lean: 6 },
  }),
  lateCut: shot({
    bl: { bx: -6, by: -16, ba: 120, lean: -2 },
    c: { bx: -7, by: -27, ba: -28, bw: 0.6, lean: 0, fLx: -8, fRx: 13, fRy: 1, hy: 45, tw: 0.35 },
    f: { bx: -8, by: -30, ba: -12 }, e: { bx: -8, by: -31, ba: -8, lean: -4 },
  }),
  upperCut: shot({
    bl: { bx: -4, by: -4, ba: 150, lean: 2 },
    c: { bx: -17, by: 2, ba: -108, bw: 0.55, lean: 6, fLx: -7, fRx: 12, hy: 50, tw: 0.45 },
    f: { bx: -15, by: 14, ba: -152, lean: 8, hy: 51 }, e: { bx: -13, by: 12, ba: -156, lean: 4, hy: 48 },
  }),
  pull: shot({
    bl: { bx: -4, by: -8, ba: 150, lean: 0 },
    c: { bx: 9, by: -11, ba: 98, bw: 0.85, lean: 10, fLx: -6, fRx: 14, fRy: 1, hy: 46, tw: 0.6 },
    f: { bx: -2, by: 0, ba: -165, lean: 6, tw: 0.75 }, e: { bx: -5, by: -4, ba: -160, lean: 2, tw: 0.7 },
  }),
  hook: shot({
    bl: { bx: -4, by: -2, ba: 160, lean: 2 },
    c: { bx: 11, by: 2, ba: 118, bw: 0.85, lean: 14, fLx: -5, fRx: 14, fRy: 1, hy: 47, tw: 0.65 },
    f: { bx: -1, by: 12, ba: -168, lean: 10, tw: 0.8 }, e: { bx: -5, by: 8, ba: -165, lean: 4, tw: 0.7 },
  }),
  flick: shot({
    bl: { bx: -7, by: -18, ba: 130, lean: -6 },
    c: { bx: 4, by: -29, ba: 58, bw: 0.9, lean: -14, fLx: -14, fLy: -5, fRx: 10, hy: 41, tw: 0.5 },
    f: { bx: 9, by: -9, ba: 132, lean: -8, tw: 0.6 }, e: { bx: 8, by: -8, ba: 136, lean: -6 },
  }),
  glance: shot({
    bl: { bx: -7, by: -20, ba: 120, lean: -6 },
    c: { bx: -1, by: -30, ba: 34, bw: 0.75, lean: -12, fLx: -13, fLy: -4, fRx: 10, hy: 42, tw: 0.4 },
    f: { bx: 2, by: -27, ba: 62 }, e: { bx: 2, by: -26, ba: 66, lean: -8 },
  }),
  sweep: shot({
    bl: { bx: -10, by: -18, ba: 140, lean: -20, hy: 36 },
    c: { bx: -2, by: -36, ba: 84, bw: 0.9, lean: -32, fLx: -16, fLy: -4, fRx: 10, fRy: 0, hy: 27, tw: 0.4, kR: -90, kL: -90 },
    f: { bx: 6, by: -14, ba: 138, lean: -22, hy: 30 }, e: { bx: 6, by: -10, ba: 146, lean: -14, hy: 34 },
  }),
  reverseSweep: shot({
    bl: { bx: -10, by: -18, ba: -140, lean: -20, hy: 36 },
    c: { bx: -24, by: -36, ba: -84, bw: 0.55, lean: -32, fLx: -16, fLy: -4, fRx: 10, hy: 27, tw: 0.4 },
    f: { bx: -20, by: -14, ba: -138, lean: -22, hy: 30 }, e: { bx: -16, by: -10, ba: -146, lean: -14, hy: 34 },
  }),
  slogSweep: shot({
    bl: { bx: -6, by: -8, ba: 160, lean: -12, hy: 40 },
    c: { bx: 3, by: -33, ba: 92, bw: 0.9, lean: -26, fLx: -16, fLy: -4, fRx: 12, hy: 31, tw: 0.55 },
    f: { bx: 10, by: -4, ba: 160, lean: -14, tw: 0.75, hy: 36 }, e: { bx: 8, by: -2, ba: 165, lean: -8, hy: 40 },
  }),
  loftStraight: shot({
    bl: { bx: -4, by: 2, ba: 170, lean: 0, hy: 46 },
    c: { bx: -13, by: -22, ba: -14, bw: 1, lean: -16, fLx: -14, fLy: -5, fRx: 11, hy: 44, tw: 0.35 },
    f: { bx: -9, by: 17, ba: -176, lean: 6, hy: 48, tw: 0.4 }, e: { bx: -8, by: 18, ba: -178, lean: 8, hy: 49 },
  }),
  loftOff: shot({
    bl: { bx: -4, by: 2, ba: 170, lean: 0, hy: 46 },
    c: { bx: -20, by: -22, ba: -40, bw: 0.6, lean: -16, fLx: -16, fLy: -4, fRx: 11, hy: 44, tw: 0.3 },
    f: { bx: -17, by: 12, ba: -154, lean: 4, hy: 48 }, e: { bx: -15, by: 14, ba: -160, lean: 6, hy: 49 },
  }),
  loftLeg: shot({
    bl: { bx: -4, by: 2, ba: 170, lean: 0, hy: 46 },
    c: { bx: -2, by: -22, ba: 26, bw: 0.9, lean: -12, fLx: -11, fLy: -5, fRx: 10, hy: 44, tw: 0.5 },
    f: { bx: 6, by: 16, ba: 168, lean: 6, hy: 48, tw: 0.6 }, e: { bx: 7, by: 16, ba: 172, lean: 8, hy: 49 },
  }),
  ramp: shot({
    bl: { bx: -6, by: -14, ba: 140, lean: 4, hy: 38 },
    c: { bx: 8, by: 8, ba: 128, bw: 0.8, lean: 16, fLx: -10, fRx: 10, hy: 38, tw: 0.5 },
    f: { bx: 12, by: 4, ba: 60, lean: 12, hy: 40 }, e: { bx: 10, by: -6, ba: 40, lean: 6, hy: 42 },
  }),
};

function sideAnim(frames: number, fps: number, loop: boolean, keys: Key[]): AnimDef {
  return { view: 'side', frames, fps, loop, base: SIDE_BASE, keys };
}

const FRONT_BASE: PartialPose = {
  hy: 46, lean: 0, tw: 1, near: 1, fLx: -6, fRx: 6, faL: -70, faR: 70, kL: -90, kR: 90, eL: -15, eR: 15,
  bo: 3, hLx: -14, hLy: -33, hRx: 15, hRy: -32, ba: 8, bw: 0.7,
};

/** Running between the wickets, front view: knees driving high, a bounce, arms pumping, bat swung in the near hand. */
function runKeys(): Key[] {
  const arms = { eL: -55, eR: 55, kL: -60, kR: 60 };
  const A = { ...arms, hy: 44, hx: -1.5, fLx: -7, fLy: 15, fRx: 7, fRy: 0, hLx: -9, hLy: -8, hRx: 14, hRy: -31, lean: -3, ba: 28 };
  const B = { ...arms, hy: 51, hx: 0, fLx: -7, fLy: 6, fRx: 7, fRy: 6, hLx: -12, hLy: -20, hRx: 13, hRy: -20, ba: 8 };
  const C = { ...arms, hy: 44, hx: 1.5, fLx: -7, fLy: 0, fRx: 7, fRy: 15, hLx: -14, hLy: -31, hRx: 9, hRy: -8, lean: 3, ba: -12 };
  const D = { ...B, hLx: -13, hRx: 12, hLy: -20, hRy: -20, ba: 8 };
  return [k(0, A), k(0.25, B), k(0.5, C), k(0.75, D), k(1, A)];
}

const OTHERS: Partial<Record<BatterAnim, AnimDef>> = {
  stance: sideAnim(6, 5, true, [
    k(0, {}), k(0.5, { hy: 43.4, lean: -9, by: -30.5 }, 'smooth'), k(1, {}, 'smooth'),
  ]),
  leave: sideAnim(8, 12, false, [
    k(0, {}),
    k(0.3, { bx: -7, by: -8, ba: 168, lean: -4, hy: 46 }, 'out'),
    k(0.6, { bx: -6, by: 4, ba: 178, lean: 0, hy: 47, fLx: -10 }, 'out'),
    k(1, { bx: -6, by: 4, ba: 178, lean: 2, hy: 47, fLx: -10 }),
  ]),
  hitOnPad: sideAnim(8, 12, false, [
    k(0, {}),
    k(0.35, { bx: -9, by: -10, ba: 160, lean: 6, hy: 46, fLx: -13, fLy: -4, tw: 0.35 }, 'out'),
    k(1, { bx: -8, by: -12, ba: 150, lean: 10, hy: 46, fLx: -14, fLy: -4, fRx: 8, tw: 0.4, neck: 6 }, 'smooth'),
  ]),
  bowledReact: sideAnim(10, 10, false, [
    k(0, {}),
    k(0.25, { bx: -13, by: -22, ba: -18, lean: -16, hy: 40, fLx: -15, fLy: -4, tw: 0.35 }),
    k(0.55, { bx: -15, by: -36, ba: -4, lean: -10, hy: 44, neck: 10, tw: 0.4, hox: 2 }, 'out'),
    k(1, { bx: -14, by: -38, ba: -2, lean: -12, hy: 44, neck: 16, tw: 0.4, hox: 3, down: 1 }, 'smooth'),
  ]),
};

const FRONT: Partial<Record<BatterAnim, AnimDef>> = {
  run: { view: 'front', frames: 6, fps: 14, loop: true, base: FRONT_BASE, keys: runKeys() },
  walkOff: {
    view: 'front', frames: 8, fps: 7, loop: true,
    base: { ...FRONT_BASE, lean: 7, neck: 12, down: 1, ba: 0, hRy: -36, bo: 3, eL: -30, eR: 30 },
    keys: [
      k(0, { hy: 45, hx: -1.2, fLx: -6, fLy: 8, fRx: 6, fRy: 0, hLx: -11, hLy: -22, hRx: 15, hRy: -36 }),
      k(0.25, { hy: 47.4, hx: 0, fLx: -6, fLy: 3, fRx: 6, fRy: 3, hLx: -13, hLy: -29, hRx: 15, hRy: -36 }),
      k(0.5, { hy: 45, hx: 1.2, fLx: -6, fLy: 0, fRx: 6, fRy: 8, hLx: -15, hLy: -36, hRx: 12, hRy: -26 }),
      k(0.75, { hy: 47.4, hx: 0, fLx: -6, fLy: 3, fRx: 6, fRy: 3, hLx: -13, hLy: -29, hRx: 15, hRy: -36 }),
      k(1, { hy: 45, hx: -1.2, fLx: -6, fLy: 8, fRx: 6, fRy: 0, hLx: -11, hLy: -22, hRx: 15, hRy: -36 }),
    ],
  },
  celebrate: {
    view: 'front', frames: 8, fps: 10, loop: true,
    base: { ...FRONT_BASE, bo: 3, shout: 1, ba: 175, bw: 0.7, hRx: 12, hRy: 26, hLx: -15, hLy: 24, eL: -90, eR: 90, kL: -90, kR: 90 },
    keys: [
      k(0, { hy: 44, fLx: -8, fRx: 8, hLy: 20, hRy: 22 }),
      k(0.25, { hy: 56, fLx: -7, fRx: 7, fLy: 6, fRy: 6, hLy: 30, hRy: 32 }, 'out'),
      k(0.5, { hy: 46, fLx: -8, fRx: 8, hLy: 22, hRy: 24 }, 'in'),
      k(0.75, { hy: 56, fLx: -7, fRx: 7, fLy: 6, fRy: 6, hLy: 30, hRy: 32 }, 'out'),
      k(1, { hy: 44, fLx: -8, fRx: 8, hLy: 20, hRy: 22 }, 'in'),
    ],
  },
};

const NS_BASE: PartialPose = {
  hy: 46, lean: 4, tw: 1, near: 1, fLx: -6, fRx: 6, faL: -50, faR: 50, kL: -90, kR: 90, eL: -15, eR: 15,
  bo: 3, hLx: -13, hLy: -33, hRx: 14, hRy: -33, ba: 20, bw: 0.6,
};

const NON_STRIKER: AnimDef = {
  view: 'back', frames: 6, fps: 6, loop: true, base: NS_BASE,
  keys: [
    k(0, { hy: 45, lean: 7, fLx: -7, fLy: 3, fRx: 6, fRy: 0 }),
    k(0.5, { hy: 45.6, lean: 8, fLx: -6, fLy: 1, fRx: 6, fRy: 2.5, hRy: -31 }, 'smooth'),
    k(1, { hy: 45, lean: 7, fLx: -7, fLy: 3, fRx: 6, fRy: 0 }, 'smooth'),
  ],
};

export const BATTER_ANIMS: Record<BatterAnim, AnimDef> = {
  ...(SHOTS as Record<string, AnimDef>),
  ...(OTHERS as Record<string, AnimDef>),
  ...(FRONT as Record<string, AnimDef>),
  nonStriker: NON_STRIKER,
} as Record<BatterAnim, AnimDef>;
