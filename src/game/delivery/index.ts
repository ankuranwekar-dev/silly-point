/** Public surface of the delivery view. Other code imports only from here. */
export { DeliveryScene, BAT_TOUCH, BOWL_TOUCH } from './scene';
export type { DeliveryHost } from './scene';
export type { BallRequest, BallDone, BowlSetup, HumanSide } from './types';
export type { BallReport, GradeBucket, WicketText } from './outcome';
export { GRADE_BUCKETS, GRADE_LABEL, SHOT_LABEL, buildReport, timingText } from './outcome';
export { pickCpuDelivery, pickCpuShot } from './cpu';
export { playBall } from './playball';
export { project, groundYAtRow, scaleAt } from './camera';
export { CAM, SPRITES, FLOW, BOWL, CPU, registerDeliveryTunables } from './tuning';
export { createClockSync, eventTick, ticksDue, ticksToRealMs } from './timing';
