/** Bowlers, seen from behind, running away. Right-arm; the game mirrors for left-armers. */
import type { BowlerAnim } from '../../core/types';
import type { AnimDef } from '../animdef';
import { k } from '../animdef';
import type { Key, PartialPose } from '../pose';

const BASE: PartialPose = {
  hy: 47.6, lean: 0, tw: 1, near: 1, fLx: -5.2, fRx: 5.2, faL: -45, faR: 45, kL: -90, kR: 90, eL: -15, eR: 55,
  hLx: -12, hLy: -34, hRx: 7, hRy: -17, ball: 2,
};

/** An upright run seen from behind: lead foot planted, the other kicked up behind, arms pumping, a slight forward lean. */
function runCycle(amp: number, bob: number): Key[] {
  const a = amp;
  const arm = { eL: -8, eR: 12 };
  const A = { ...arm, hy: 46.4 - bob, lean: 4, fLx: -5.5, fLy: 0, fRx: 7, fRy: 9 * a, kR: 80, hLx: -10, hLy: -17, hRx: 8, hRy: -30 };
  const B = { ...arm, hy: 47.6 + bob, lean: 4, fLx: -5.5, fLy: 0, fRx: 5.5, fRy: 3 * a, hLx: -11, hLy: -26, hRx: 8, hRy: -24 };
  const C = { ...arm, hy: 46.4 - bob, lean: 4, fLx: -7, fLy: 9 * a, fRx: 5.5, fRy: 0, kL: -80, hLx: -11, hLy: -31, hRx: 8, hRy: -17 };
  const D = { ...arm, hy: 47.6 + bob, lean: 4, fLx: -5.5, fLy: 3 * a, fRx: 5.5, fRy: 0, hLx: -11, hLy: -26, hRx: 8, hRy: -24 };
  return [k(0, A), k(0.25, B), k(0.5, C), k(0.75, D), k(1, A)];
}

const STRIDE_A: PartialPose = { eL: -8, eR: 12, hy: 46.4, lean: 4, fLx: -5.5, fLy: 0, fRx: 7, fRy: 9, kR: 80, hLx: -10, hLy: -17, hRx: 8, hRy: -30 };

function pace(): Record<BowlerAnim, AnimDef> {
  const d = (n: number) => n / 13;
  const release = d(8);
  return {
    idle: { view: 'back', frames: 6, fps: 5, loop: true, base: BASE, keys: [k(0, {}), k(0.5, { hy: 46.4, hRy: -23 }, 'smooth'), k(1, {}, 'smooth')] },
    runUp: { view: 'back', frames: 8, fps: 16, loop: true, base: BASE, keys: runCycle(1, 1.4) },
    delivery: {
      view: 'back', frames: 14, fps: 14, loop: false, base: BASE,
      keys: [
        k(0, STRIDE_A),
        // bound: both feet off the ground, the front arm reaching up and out
        k(d(2), { hy: 58, lean: 4, tw: 0.9, fLx: -7, fLy: 9, fRx: 6, fRy: 5, kR: 80, eL: -40, hLx: -9, hLy: 14, hRx: 8, hRy: -14 }, 'out'),
        // gather: turning side-on, back foot reaching the ground, front arm high
        k(d(4), { hy: 52, lean: 3, tw: 0.55, fLx: -8, fLy: 10, fRx: 4, fRy: 0, eL: -40, hLx: -6, hLy: 33, hRx: 14, hRy: -26 }),
        // front foot lands down the pitch (further up the screen), chest still side-on
        k(d(6), { hy: 46, lean: 4, tw: 0.5, fLx: -8, fLy: 9, fRx: 4, fRy: 0, eL: -40, hLx: -6, hLy: 37, hRx: 18, hRy: -6 }, 'in'),
        k(d(7), { hy: 49, lean: 7, tw: 0.65, fLx: -8, fLy: 9, fRx: 4, fRy: 0, eL: -40, hLx: -8, hLy: 30, hRx: 17, hRy: 20 }),
        // release: straight arm at the top of the arc, front arm pulled in, back foot leaving the ground
        k(release, { hy: 50, lean: 12, tw: 0.85, fLx: -8, fLy: 8, fRx: 4, fRy: 3, eL: -40, hLx: -13, hLy: -6, hRx: 3, hRy: 40 }),
        k(d(9), { hy: 49.5, lean: 17, tw: 0.95, fLx: -8, fLy: 5, fRx: 4, fRy: 7, kR: 80, eL: -40, hLx: -15, hLy: -14, hRx: -6, hRy: 18, ball: 0 }),
        k(d(10.5), { hy: 49, lean: 15, tw: 1, fLx: -7, fLy: 3, fRx: 5, fRy: 8, kR: 80, eL: -40, hLx: -15, hLy: -20, hRx: -12, hRy: -22, ball: 0 }),
        k(1, { ...STRIDE_A, fLx: -6, fLy: 1, fRx: 5.5, fRy: 6, lean: 8, ball: 0, kL: -80, kR: 90 }, 'smooth'),
      ],
      markers: { land: d(6), release },
    },
    followThrough: {
      view: 'back', frames: 8, fps: 10, loop: false, base: { ...BASE, ball: 0 },
      keys: [
        k(0, { hy: 48, lean: 8, fLx: -6, fLy: 1, fRx: 5.5, fRy: 6, eL: -25, eR: 40, hLx: -13, hLy: -26, hRx: 11, hRy: -26 }),
        k(0.5, { hy: 47.8, lean: 5, fLx: -6, fLy: 0, fRx: 5.5, fRy: 2, hLx: -12, hLy: -31, hRx: 11, hRy: -31 }, 'out'),
        k(1, { hy: 47.6, lean: 2, hLx: -12, hLy: -34, hRx: 11, hRy: -34 }, 'smooth'),
      ],
    },
    appeal: {
      view: 'back', frames: 8, fps: 10, loop: true, base: { ...BASE, ball: 0, shout: 1 },
      keys: [
        k(0, { hy: 47, hLx: -12, hLy: -8, hRx: 9, hRy: 34 }),
        k(0.5, { hy: 51, lean: 3, fLy: 3, fRy: 3, hLx: -12, hLy: -2, hRx: 10, hRy: 37 }, 'smooth'),
        k(1, { hy: 47, hLx: -12, hLy: -8, hRx: 9, hRy: 34 }, 'smooth'),
      ],
    },
    celebrate: {
      view: 'back', frames: 8, fps: 10, loop: true, base: { ...BASE, ball: 0, shout: 1 },
      keys: [
        k(0, { hy: 46, hLx: -15, hLy: 26, hRx: 15, hRy: 26 }),
        k(0.25, { hy: 56, fLy: 6, fRy: 6, hLx: -12, hLy: 36, hRx: 12, hRy: 36 }, 'out'),
        k(0.5, { hy: 46, hLx: -15, hLy: 24, hRx: 15, hRy: 24 }, 'in'),
        k(0.75, { hy: 56, fLy: 6, fRy: 6, hLx: -12, hLy: 36, hRx: 12, hRy: 36 }, 'out'),
        k(1, { hy: 46, hLx: -15, hLy: 26, hRx: 15, hRy: 26 }, 'in'),
      ],
    },
    walkBack: { view: 'back', frames: 8, fps: 7, loop: true, base: { ...BASE, ball: 2 }, keys: runCycle(0.35, 0.6) },
  };
}

function spin(): Record<BowlerAnim, AnimDef> {
  const d = (n: number) => n / 11;
  const p = pace();
  return {
    ...p,
    runUp: { view: 'back', frames: 6, fps: 12, loop: true, base: BASE, keys: runCycle(0.6, 0.9) },
    delivery: {
      view: 'back', frames: 12, fps: 12, loop: false, base: BASE,
      keys: [
        k(0, { ...STRIDE_A, fRy: 5 }),
        k(d(2), { hy: 48, lean: 4, tw: 0.8, fLx: -8, fLy: 7, fRx: 5, fRy: 1, eL: -40, hLx: -7, hLy: 26, hRx: 10, hRy: -14 }),
        k(d(4.5), { hy: 46, lean: 6, tw: 0.6, fLx: -8, fLy: 8, fRx: 4, fRy: 0, eL: -40, hLx: -5, hLy: 35, hRx: 15, hRy: 6 }, 'in'),
        // release: straight arm, snapping the wrist as it passes the top
        k(d(5), { hy: 46.5, lean: 8, tw: 0.7, fLx: -8, fLy: 8, fRx: 4, fRy: 0, eL: -40, hLx: -8, hLy: 14, hRx: 8, hRy: 24, flick: 0.5 }),
        k(d(6), { hy: 47, lean: 10, tw: 0.8, fLx: -8, fLy: 8, fRx: 4, fRy: 1, eL: -40, hLx: -12, hLy: -4, hRx: 3, hRy: 40, flick: 1 }),
        k(d(7.5), { hy: 47, lean: 14, tw: 0.9, fLx: -7, fLy: 8, fRx: 4, fRy: 4, eL: -40, hLx: -15, hLy: -12, hRx: -10, hRy: 8, ball: 0, flick: 0.8 }),
        k(d(9), { hy: 46.5, lean: 14, tw: 1, fLx: -6, fLy: 7, fRx: 5, fRy: 9, eL: -40, hLx: -15, hLy: -20, hRx: -14, hRy: -20, ball: 0 }),
        k(1, { ...STRIDE_A, fLx: -6, fLy: 2, fRx: 5.5, fRy: 6, lean: 8, ball: 0 }, 'smooth'),
      ],
      markers: { land: d(4.5), release: d(6) },
    },
  };
}

export function bowlerAnims(type: 'pace' | 'spin'): Record<BowlerAnim, AnimDef> {
  return type === 'pace' ? pace() : spin();
}
