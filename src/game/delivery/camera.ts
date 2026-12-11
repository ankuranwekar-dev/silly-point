/**
 * The one projection every drawn thing goes through: pitch, creases, stumps, players, ball and
 * shadow. World (x, y, z) metres in the ball frame to screen pixels in the 384x216 buffer.
 *
 * The camera sits behind and above the bowler's end and is tilted down so that the ground point
 * (0, aimY, 0) lands on screen row `aimScreenY`. Horizontal screen position is centred.
 */
import { SCREEN_H, SCREEN_W } from '../../core';
import { CAM } from './tuning';

export interface Projected {
  sx: number;
  sy: number;
  /** Pixels per metre at this depth, for sizing sprites. */
  scale: number;
  /** Distance along the view axis; larger = further away. */
  depth: number;
  /** False if the point is behind the camera plane (the ball that sails over the camera). */
  visible: boolean;
}

interface Rig { key: string; sinT: number; cosT: number }

let rig: Rig = { key: '', sinT: 0, cosT: 1 };

function currentRig(): Rig {
  const key = `${CAM.y}|${CAM.height}|${CAM.aimY}`;
  if (key !== rig.key) {
    const theta = Math.atan2(CAM.height, CAM.aimY - CAM.y);
    rig = { key, sinT: Math.sin(theta), cosT: Math.cos(theta) };
  }
  return rig;
}

/** Depths below this are treated as behind the lens. */
const NEAR_PLANE = 0.8;

export function project(x: number, y: number, z: number, out?: Projected): Projected {
  const { sinT, cosT } = currentRig();
  const vy = y - CAM.y;
  const vz = z - CAM.height;
  const depth = vy * cosT - vz * sinT;
  const up = vy * sinT + vz * cosT;
  const o = out ?? { sx: 0, sy: 0, scale: 0, depth: 0, visible: false };
  o.depth = depth;
  o.visible = depth > NEAR_PLANE;
  const d = Math.max(depth, NEAR_PLANE);
  o.scale = CAM.focal / d;
  o.sx = SCREEN_W / 2 + x * o.scale;
  o.sy = CAM.aimScreenY - up * o.scale;
  return o;
}

/** Pixels per metre for a ground point at world y (x does not matter: the lens is centred). */
export function scaleAt(y: number, z = 0): number {
  return project(0, y, z).scale;
}

/**
 * Inverse for the ground plane: which world y does screen row `sy` show? Null above the horizon.
 * Used to paint the mowing stripes row by row.
 */
export function groundYAtRow(sy: number): number | null {
  const { sinT, cosT } = currentRig();
  const k = (CAM.aimScreenY - sy) / CAM.focal; // tan of the angle above the view axis
  const denom = sinT - k * cosT;
  if (denom <= 1e-6) return null;
  const t = CAM.height / denom;
  return CAM.y + t * (cosT + k * sinT);
}

/** World x at screen column `sx` for a ground point at world y. */
export function groundXAtColumn(sx: number, y: number): number {
  return (sx - SCREEN_W / 2) / scaleAt(y);
}

/** Where the horizon would be (the vanishing row of lines running down the pitch). */
export function horizonRow(): number {
  const { sinT, cosT } = currentRig();
  return CAM.aimScreenY - CAM.focal * (sinT / cosT);
}

export function onScreen(p: Projected, margin = 0): boolean {
  return p.visible && p.sx >= -margin && p.sx < SCREEN_W + margin && p.sy >= -margin && p.sy < SCREEN_H + margin;
}
