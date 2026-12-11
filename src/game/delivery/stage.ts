/** Where the keeper and slips stand and what they are doing, from the delivery run. */
import type { DeliveryRun, Player } from '../../core';
import { offSign } from '../../core';
import type { AnimName } from '../../art';
import { TUNING } from '../../sim/physics';
import { STAGE } from './tuning';
import type { BallRequest } from './types';

export interface KeeperPose { x: number; y: number; anim: AnimName; /** -1 = loop by time, else 0..1 */ progress: number }

export function keeperPose(run: DeliveryRun | null, req: BallRequest): KeeperPose {
  const up = !(req.bowler.bowling && ['fast', 'fastMedium', 'medium'].includes(req.bowler.bowling.style));
  const y = up ? TUNING.keeperUpY : TUNING.keeperBackY;
  if (!run || run.tick === 0) return { x: 0, y, anim: 'crouch', progress: -1 };
  const k = run.keeper;
  const loops = k.anim === 'crouch' || k.anim === 'stance';
  return { x: k.pos.x, y: k.pos.y, anim: k.anim, progress: loops ? -1 : k.progress };
}

export interface SlipSpot { x: number; y: number; player: Player }

/** First and second slip for a keeper standing back; nobody when he is up to the stumps. */
export function slipsOf(req: BallRequest, keeper: KeeperPose): SlipSpot[] {
  if (keeper.y < TUNING.keeperUpY + 1) return [];
  const off = offSign(req.striker.bats);
  return STAGE.slips.map((s, i) => ({ x: off * s.off, y: keeper.y + s.dy, player: req.slips?.[i] ?? req.keeper }));
}
