/** Ball physics and the contact model (T2). Other code imports only from here. */
import type { PhysicsApi } from '../../core/types';
import { createDelivery, naturalPath } from './delivery';
import { stepFreeBall } from './freeball';
import { sweetZone } from './release';

export const physics: PhysicsApi = { createDelivery, sweetZone, stepFreeBall };

export { createDelivery, naturalPath, stepFreeBall, sweetZone };
export { SHOT_ANIM, chooseShot, lengthBucket, sectorOf, footFor } from './shots';
export type { ChosenShot, LengthBucket, Sector, ShotContext } from './shots';
export { gradeOf, odds, resolveContact, suitability, timingQuality } from './contact';
export { planRelease, bowlingOf, releaseX } from './release';
export { stockTurnDirection, turnDirection, cutterDirection, ballFreshness } from './bounce';
export { lbwVerdict, isWide, hitsStumps, planeY, padY } from './geometry';
export { TUNING, PITCH_TUNING, VARIATION_TUNING, SHOT_PROFILE } from './tuning';
