/** The umpire, seen from behind. Arms are right (screen-right) unless a signal needs both. */
import type { UmpireAnim } from '../../core/types';
import type { AnimDef } from '../animdef';
import { k } from '../animdef';
import type { Key, PartialPose } from '../pose';

const BASE: PartialPose = {
  hy: 47, lean: 0, tw: 1, near: 1, fLx: -5.5, fRx: 5.5, faL: -45, faR: 45, kL: -90, kR: 90, eL: -60, eR: 60,
  hLx: -4, hLy: -31, hRx: 4, hRy: -31,
};

const sig = (keys: Key[], frames = 10): AnimDef => ({ view: 'back', frames, fps: 10, loop: false, base: BASE, keys });

export const UMPIRE_ANIMS: Record<UmpireAnim, AnimDef> = {
  idle: { view: 'back', frames: 6, fps: 4, loop: true, base: BASE, keys: [k(0, {}), k(0.5, { hy: 46.6, lean: 1 }, 'smooth'), k(1, {}, 'smooth')] },
  // OUT: the index finger goes up, elbow bent, the other hand on the hip
  out: sig([
    k(0, {}),
    k(0.4, { hRx: 8, hRy: 8, eR: 90, hLx: -9, hLy: -22, eL: -90 }, 'out'),
    k(0.6, { hRx: 16, hRy: 26, eR: 110, point: 1, hLx: -9, hLy: -22, eL: -90 }, 'out'),
    k(1, { hRx: 16, hRy: 27, eR: 110, point: 1, hLx: -9, hLy: -22, eL: -90 }),
  ]),
  // FOUR: one arm waved across the body, side to side at chest height
  four: sig([
    k(0, {}),
    k(0.2, { hRx: 44, hRy: 2, eR: 0, hLx: -5, hLy: -30 }, 'out'),
    k(0.4, { hRx: -20, hRy: 0, eR: 10, hLx: -5, hLy: -30 }),
    k(0.6, { hRx: 44, hRy: 2, eR: 0, hLx: -5, hLy: -30 }),
    k(0.8, { hRx: -20, hRy: 0, eR: 10, hLx: -5, hLy: -30 }),
    k(1, { hRx: 44, hRy: 2, eR: 0, hLx: -5, hLy: -30 }),
  ]),
  // SIX: both arms straight up and held
  six: sig([
    k(0, {}),
    k(0.4, { hLx: -8, hLy: 8, hRx: 8, hRy: 8, eL: -90, eR: 90 }, 'out'),
    k(0.6, { hLx: -7, hLy: 41, hRx: 7, hRy: 41, eL: -90, eR: 90 }, 'out'),
    k(1, { hLx: -7, hLy: 41, hRx: 7, hRy: 41, eL: -90, eR: 90, hy: 48 }),
  ]),
  // WIDE: both arms straight out to the sides
  wide: sig([
    k(0, {}),
    k(0.5, { hLx: -45, hLy: 3, hRx: 45, hRy: 3, eL: 0, eR: 0 }, 'out'),
    k(1, { hLx: -46, hLy: 3, hRx: 46, hRy: 3, eL: 0, eR: 0 }),
  ]),
  // NO BALL: one arm straight out to the side and the other hand on the hip
  noBall: sig([
    k(0, {}),
    k(0.5, { hRx: 45, hRy: 3, eR: 0, hLx: -9, hLy: -22, eL: -90 }, 'out'),
    k(1, { hRx: 46, hRy: 3, eR: 0, hLx: -9, hLy: -22, eL: -90 }),
  ]),
  // BYE: one arm straight up, open hand
  bye: sig([
    k(0, {}),
    k(0.45, { hRx: 10, hRy: 22, eR: 40, hLx: -5, hLy: -30 }, 'out'),
    k(1, { hRx: 3, hRy: 41, eR: 20, hLx: -5, hLy: -30 }),
  ]),
  legBye: sig([
    k(0, {}),
    k(0.5, { fRx: 12, fRy: 16, kR: 120, hRx: 10, hRy: -17, eR: 20, hLx: -5, hLy: -30, hy: 46 }, 'out'),
    k(1, { fRx: 12, fRy: 16, kR: 120, hRx: 10, hRy: -17, eR: 20, hLx: -5, hLy: -30, hy: 46 }),
  ]),
  deadBall: sig([
    k(0, {}),
    k(0.5, { hLx: 6, hLy: -34, hRx: -6, hRy: -34, eL: 20, eR: -20 }, 'out'),
    k(1, { hLx: 6, hLy: -34, hRx: -6, hRy: -34, eL: 20, eR: -20 }),
  ]),
};
