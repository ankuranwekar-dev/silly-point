/**
 * Silly Point art: pure TypeScript, no DOM. Everything returns PixelImage RGBA buffers.
 *
 * Conventions other code must know:
 *  - Batters, bowlers and the characters' handedness: ART IS RIGHT-HANDED ONLY. Render a left-hander
 *    (batter, or a left-arm bowler) by drawing the same image with flipX around anchorX.
 *  - heightPx is the figure's height in the neutral pose of its role, outline included:
 *    standing for batter/bowler/umpire, crouched for keeper/fielder (their `stance`/`idle`).
 *  - Every frame of one (role, heightPx) has the same image size and anchor, so frames never jitter.
 *    The anchor is the ground point between the feet.
 */
export { PALETTE, rampOf, hexToRgb, rgbToHex } from './palette';
export type { PaletteName, Rgb, Ramp } from './palette';
export { lookFor, UMPIRE_KIT, UMPIRE_APPEARANCE } from './look';
export type { CharacterLook, CharacterRole, Headwear, LookOptions } from './look';
export { characterFrame, animInfo, clearCharacterCache, cacheStats } from './character';
export type { CharacterRequest, AnimInfo } from './character';
export type { AnimName, BowlerType } from './registry';
export { ANIM_NAMES } from './registry';
export type { View } from './figure';
export { prop } from './props';
export type { PropId, PropOptions } from './props';

// ── field (overhead) view, world dressing, logos ──
export { fieldFigure, FIELD_ROLES, FIELD_ANIMS, FIELD_FACINGS, FIELD_FRAMES } from './field/figure';
export type { FieldFigureRequest, FieldRole, FieldAnim, FieldFacing } from './field/figure';
export { fieldBall } from './field/ball';
export type { FieldBall, FieldBallRequest } from './field/ball';
export { drawGround, groundTile, clearGroundTiles, groundTileStats, groundExtent, landmarkWorldPos } from './field/ground';
export type { GroundRequest, GroundTileRequest } from './field/ground';
export { landmarkBackdrop, landmarkOverhead, LANDMARK_IDS } from './world/landmarks';
export { deliveryBackdrop } from './world/backdrop';
export type { BackdropRequest, BackdropSponsor, BackdropLight } from './world/backdrop';
export { sillyPointLogo, channelLogo, trophy, CHANNEL } from './world/logos';
export { scaleImage, flipImage } from './draw';
