/**
 * Overhead-camera players: about 10 px of figure plus a 1 px outline. They are drawn pixel by pixel
 * (a rigged character would be mush at this size) in a high-angle "3/4 from above" style.
 *
 * Eight facings come from five drawn views (front, back, side, front 3/4, back 3/4); the west-facing
 * ones are the east-facing ones mirrored. Pose tables are written for a figure facing right.
 */
import type { PixelImage } from '../../core/types';
import type { CharacterLook } from '../look';
import { Paint } from '../draw';
import type { Rgb } from '../draw';
import { PALETTE, hexToRgb, mix } from '../palette';
import { FIELD_TUNING as T } from './tuning';

export type FieldRole = 'batter' | 'fielder' | 'keeper' | 'bowler' | 'umpire';
export type FieldAnim = 'idle' | 'run' | 'dive' | 'pickUp' | 'throw' | 'catch' | 'celebrate';
export type FieldFacing = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export const FIELD_ROLES: readonly FieldRole[] = ['batter', 'fielder', 'keeper', 'bowler', 'umpire'];
export const FIELD_ANIMS: readonly FieldAnim[] = ['idle', 'run', 'dive', 'pickUp', 'throw', 'catch', 'celebrate'];
export const FIELD_FACINGS: readonly FieldFacing[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const FIELD_FRAMES: Record<FieldAnim, number> = { idle: 2, run: 4, dive: 3, pickUp: 3, throw: 4, catch: 3, celebrate: 4 };

export interface FieldFigureRequest {
  role: FieldRole;
  anim: FieldAnim;
  frame: number;
  look: CharacterLook;
  facing: FieldFacing;
}

type V = [number, number];
/** Hands are [forward-or-outward, up] from the shoulder; up is positive. */
interface Pose {
  bob: number; crouch: number; lean: number; headDrop: number;
  sL: number; sR: number; lL: number; lR: number;
  hL: V; hR: V;
  bat?: V;
  ball?: boolean;
  shout?: boolean;
}
const P = (o: Partial<Pose>): Pose => ({ bob: 0, crouch: 0, lean: 0, headDrop: 0, sL: 0, sR: 0, lL: 0, lR: 0, hL: [0, -3], hR: [0, -3], ...o });

function poseFor(role: FieldRole, anim: FieldAnim, f: number): Pose {
  const idleCrouch = role === 'keeper' ? 2 : role === 'fielder' ? 1 : 0;
  switch (anim) {
    case 'idle': return f === 0
      ? P({ crouch: idleCrouch, hL: [1, -2], hR: [1, -2], bat: role === 'batter' ? [1, -4] : undefined })
      : P({ crouch: idleCrouch, bob: 0, headDrop: 0, hL: [1, -3], hR: [0, -3], lean: role === 'keeper' ? 1 : 0, bat: role === 'batter' ? [2, -4] : undefined });
    case 'run': {
      const ph = [
        P({ lean: 1, sL: 2, sR: -2, hL: [2, 0], hR: [-2, -1] }),
        P({ lean: 1, bob: 1, sL: 1, sR: -1, lR: 1, hL: [1, -2], hR: [-1, -2] }),
        P({ lean: 1, sL: -2, sR: 2, hL: [-2, -1], hR: [2, 0] }),
        P({ lean: 1, bob: 1, sL: -1, sR: 1, lL: 1, hL: [-1, -2], hR: [1, -2] }),
      ][f]!;
      return role === 'batter' ? { ...ph, bat: [3, 3] } : ph;
    }
    case 'dive': return [P({ bob: 2, hL: [4, 1], hR: [4, 1] }), P({ bob: 1, hL: [5, 0], hR: [5, 0] }), P({ bob: 0, hL: [5, -1], hR: [5, -1] })][f]!;
    case 'pickUp': return [
      P({ crouch: 1, lean: 2, sL: 1, sR: -1, hL: [2, -4], hR: [2, -4] }),
      P({ crouch: 2, lean: 3, headDrop: 1, hL: [3, -6], hR: [3, -6] }),
      P({ crouch: 1, lean: 1, hL: [2, -1], hR: [2, 0], ball: true }),
    ][f]!;
    case 'throw': return [
      P({ lean: -1, hL: [2, 1], hR: [-2, 2] }),
      P({ lean: -2, sL: 1, sR: -1, hL: [3, 1], hR: [-3, 4], ball: true }),
      P({ lean: 2, sL: 2, sR: -1, hL: [-1, -1], hR: [3, 4], ball: true }),
      P({ lean: 3, sL: 2, sR: 0, lR: 1, hL: [-2, -2], hR: [2, -2] }),
    ][f]!;
    case 'catch': return [
      P({ crouch: 1, hL: [1, 4], hR: [1, 4] }),
      P({ bob: 1, hL: [1, 5], hR: [1, 5], ball: true }),
      P({ crouch: 1, hL: [1, 0], hR: [1, 0], ball: true }),
    ][f]!;
    case 'celebrate': {
      const up = f % 2 === 0;
      const ph = P({ bob: up ? 0 : 2, hL: up ? [2, 4] : [2, 6], hR: up ? [2, 5] : [2, 6], shout: true, sL: up ? 0 : 1, sR: up ? 0 : -1 });
      return role === 'batter' ? { ...ph, bat: [0, 5] } : ph;
    }
  }
}

interface View { vs: 'front' | 'back' | 'side' | 'front34' | 'back34'; flip: boolean }
const VIEW: Record<FieldFacing, View> = {
  S: { vs: 'front', flip: false }, N: { vs: 'back', flip: false },
  E: { vs: 'side', flip: false }, W: { vs: 'side', flip: true },
  SE: { vs: 'front34', flip: false }, SW: { vs: 'front34', flip: true },
  NE: { vs: 'back34', flip: false }, NW: { vs: 'back34', flip: true },
};

const SKIN = [PALETTE.skin0, PALETTE.skin1, PALETTE.skin2, PALETTE.skin3, PALETTE.skin4, PALETTE.skin5];
const HAIR: Record<string, string> = {
  black: PALETTE.hairBlack, darkBrown: PALETTE.hairDarkBrown, brown: PALETTE.hairBrown,
  blond: PALETTE.hairBlond, ginger: PALETTE.hairGinger, grey: PALETTE.hairGrey,
};
const INK = hexToRgb(PALETTE.ink);
const shade = (c: Rgb): Rgb => mix(c, INK, T.shade);
const lite = (c: Rgb): Rgb => mix(c, hexToRgb('#ffffff'), T.lite);

export function fieldFigure(req: FieldFigureRequest): PixelImage {
  const info = FIELD_FRAMES[req.anim];
  const f = ((Math.round(req.frame) % info) + info) % info;
  const pose = poseFor(req.role, req.anim, f);
  const { vs, flip } = VIEW[req.facing];
  const look = req.look;
  const app = look.appearance, kit = look.kit;
  const skin = hexToRgb(SKIN[app.skin]!);
  const hair = hexToRgb(HAIR[app.hairColour]!);
  const bald = app.hair === 'bald';
  const umpire = look.uniform === 'umpire';
  const shirt = hexToRgb(kit.shirt), alt = hexToRgb(kit.shirtAlt), trousers = hexToRgb(kit.trousers);
  const trim = hexToRgb(kit.trim);
  const hw = look.headwear;
  const headCol: Rgb | null = hw === 'helmet' ? hexToRgb(kit.helmet) : hw === 'none' ? null : hexToRgb(umpire ? PALETTE.umpHat : kit.cap);
  const glove: Rgb | null = req.role === 'keeper' ? hexToRgb(PALETTE.gloveTan) : req.role === 'batter' ? hexToRgb(PALETTE.padWhite) : null;
  const pads = req.role === 'keeper' || req.role === 'batter';
  const padC = hexToRgb(PALETTE.padWhite);
  const W = T.canvasW, H = T.canvasH, ax = T.anchorX, ay = T.anchorY;

  const fig = new Paint(W, H, ax, ay);
  const cx = ax;
  const side = vs === 'side' || vs === 'front34' || vs === 'back34';
  const frontish = vs === 'front' || vs === 'front34';

  // ── dive: the body lies along the ground, head leading ──
  if (req.anim === 'dive') {
    const air = [2, 1, 0][f]!;
    const y0 = ay - 2 - air;
    for (let i = 0; i < 4; i++) { fig.set(cx - 7 + i, y0 + 1, trousers); fig.set(cx - 7 + i, y0 + 2, shade(trousers)); }
    fig.set(cx - 8, y0 + 2, hexToRgb(PALETTE.white));
    fig.set(cx - 8, y0 + 1, hexToRgb(PALETTE.white));
    if (pads) fig.set(cx - 5, y0 + 1, padC);
    for (let x = cx - 3; x <= cx + 1; x++) { fig.set(x, y0, x === cx - 3 ? alt : shirt); fig.set(x, y0 + 1, shirt); fig.set(x, y0 + 2, shade(shirt)); }
    // head: cap row on top, face leading
    for (let x = cx + 2; x <= cx + 4; x++) { fig.set(x, y0 - 1, headCol ?? (bald ? skin : hair)); fig.set(x, y0, x === cx + 2 && headCol ? headCol : skin); fig.set(x, y0 + 1, skin); }
    if (!headCol && !bald) fig.set(cx + 2, y0, hair);
    if (headCol) fig.set(cx + 5, y0, shade(headCol));
    // arms stretched ahead: the hands lead the dive
    fig.line(cx + 1, y0 + 1, cx + 6, y0 + 1 - (f === 2 ? 0 : 1), shirt);
    const hx = cx + 7, hy = y0 + 1 - (f === 2 ? 0 : 1);
    fig.set(hx, hy, glove ?? skin); fig.set(hx, hy + 1, glove ?? skin);
    return finish(fig, flip, req);
  }

  // ── standing figures ──
  const legLen = Math.max(1, 3 - pose.crouch);
  const lift = pose.bob;
  const hipY = ay - legLen - lift;
  const tw = side ? 3 : 4;
  const tx0 = side ? cx - 1 : cx - 2;
  const lean = pose.lean;
  const legAt = (i: number): { x: number; foot: number; fy: number } => {
    const s = i === 0 ? pose.sL : pose.sR, l = i === 0 ? pose.lL : pose.lR;
    if (side) return { x: cx, foot: cx + s, fy: ay - l - (pose.bob > 0 && s !== 0 ? 0 : 0) };
    return { x: cx - 1 + i, foot: cx - 1 + i, fy: ay - l - (s >= 1 ? 1 : 0) };
  };
  const legCols = [shade(trousers), trousers];
  for (const i of vs === 'back' || vs === 'back34' ? [1, 0] : [0, 1]) {
    const lg = legAt(i);
    const near = side ? i === 1 : true;
    const col = side && !near ? shade(trousers) : legCols[i]!;
    const hipX = lg.x;
    fig.line(hipX, hipY, lg.foot, lg.fy - 1, col);
    if (legLen > 2 || lg.fy < ay) fig.line(hipX, hipY + 1, lg.foot, lg.fy - 1, col);
    if (pads) { fig.set(lg.foot, lg.fy - 1, padC); if (legLen >= 2) fig.set((hipX + lg.foot) >> 1, Math.round((hipY + lg.fy - 1) / 2), padC); }
    fig.set(lg.foot, lg.fy, hexToRgb(PALETTE.white));
    if (side) fig.set(lg.foot + 1, lg.fy, hexToRgb(PALETTE.white));
  }

  // torso: three rows, leaning forward at the shoulders
  const shY = hipY - 3;
  for (let r = 0; r < 3; r++) {
    const ox = r === 0 ? lean : r === 1 ? Math.trunc(lean / 2) : 0;
    for (let x = 0; x < tw; x++) {
      let c = shirt;
      if (r === 0 && kit.pattern !== 'plain') c = alt;
      if (umpire && r === 2) c = shirt;
      if (x === tw - 1 && !(vs === 'side' && x === 0)) c = shade(c);
      else if (x === 0 && r === 0) c = lite(c);
      fig.set(tx0 + x + ox, shY + r, c);
    }
  }
  if (umpire) for (let x = 0; x < tw; x++) fig.set(tx0 + x, hipY, shirt); // the coat hangs lower
  if (!umpire && vs !== 'back' && vs !== 'back34') fig.set(tx0 + (side ? 2 : 1) + lean, shY, trim);

  // head: 3x3, sat on the shoulders
  const hxn = cx + lean + (vs === 'front' || vs === 'back' ? 0 : 1) + (pose.headDrop ? 1 : 0);
  const hy0 = shY - 3 + pose.headDrop;
  const topC = headCol ?? (bald ? skin : hair);
  const wide = hw === 'sunhat' || hw === 'umpireHat';
  for (let x = -1; x <= 1; x++) fig.set(hxn + x, hy0, topC);
  const dark = headCol ? shade(headCol) : hair;
  if (vs === 'back') {
    for (let x = -1; x <= 1; x++) { fig.set(hxn + x, hy0 + 1, headCol ? dark : (bald ? skin : hair)); fig.set(hxn + x, hy0 + 2, bald ? skin : x === 0 && !headCol ? skin : hair); }
  } else if (vs === 'back34') {
    for (let x = -1; x <= 1; x++) { fig.set(hxn + x, hy0 + 1, headCol ? dark : (bald ? skin : hair)); fig.set(hxn + x, hy0 + 2, x === 1 ? skin : bald ? skin : hair); }
  } else if (vs === 'front') {
    for (let x = -1; x <= 1; x++) { fig.set(hxn + x, hy0 + 1, skin); fig.set(hxn + x, hy0 + 2, x === 0 && pose.shout ? shade(skin) : skin); }
    if (hw === 'helmet') { fig.set(hxn - 1, hy0 + 1, hexToRgb(PALETTE.steel)); fig.set(hxn + 1, hy0 + 1, hexToRgb(PALETTE.steel)); }
    else { fig.set(hxn - 1, hy0 + 1, mix(skin, INK, 0.55)); fig.set(hxn + 1, hy0 + 1, mix(skin, INK, 0.55)); } // eyes
  } else {
    // side and front 3/4: face leads, back of the head is hair or cap
    fig.set(hxn - 1, hy0 + 1, headCol ? dark : (bald ? skin : hair)); fig.set(hxn - 1, hy0 + 2, bald || headCol ? skin : hair);
    fig.set(hxn, hy0 + 1, skin); fig.set(hxn + 1, hy0 + 1, vs === 'front34' ? mix(skin, INK, 0.55) : skin);
    fig.set(hxn, hy0 + 2, skin); fig.set(hxn + 1, hy0 + 2, skin);
    if (headCol && hw !== 'helmet') fig.set(hxn + 2, hy0, dark); // the peak
    if (hw === 'helmet') fig.set(hxn + 1, hy0 + 2, hexToRgb(PALETTE.steel));
  }
  if (wide) { fig.set(hxn - 2, hy0 + 1, topC); fig.set(hxn + 2, hy0 + 1, topC); fig.set(hxn - 1, hy0 + 1, topC); fig.set(hxn + 1, hy0 + 1, topC); fig.set(hxn, hy0 + 1, vs === 'back' || vs === 'back34' ? topC : skin); }
  if (umpire && (vs === 'back' || vs === 'back34')) fig.set(hxn, hy0 + 1, hexToRgb(PALETTE.silver));

  // arms: a sleeve line from the shoulder, a hand pixel at the end
  const arm = (sx: number, sy: number, hand: V, outward: number, shirtC: Rgb): V => {
    const hx = sx + (side ? hand[0] : outward * hand[0]);
    const hy = sy - hand[1];
    fig.line(sx, sy, hx, hy, shirtC);
    const gc = glove ?? skin;
    fig.set(hx, hy, gc);
    if (glove && req.role === 'keeper') fig.set(hx + (side ? 1 : outward), hy, gc);
    return [hx, hy];
  };
  const sy0 = shY + 1;
  let nearHand: V;
  if (side) {
    const sx = tx0 + 1 + Math.trunc(lean / 2);
    arm(sx, sy0, pose.hL, 1, shade(shirt));
    nearHand = arm(sx, sy0, pose.hR, 1, shirt);
  } else {
    arm(tx0 - 1 + Math.trunc(lean / 2), sy0, pose.hL, -1, shirt);
    nearHand = arm(tx0 + tw + Math.trunc(lean / 2), sy0, pose.hR, 1, shirt);
  }
  void frontish;
  if (pose.bat) {
    const [bx, by] = pose.bat;
    const len = Math.hypot(bx, by) || 1;
    const n = T.batLen;
    for (let i = 1; i <= n; i++) {
      const x = Math.round(nearHand[0] + (bx / len) * i), y = Math.round(nearHand[1] - (by / len) * i);
      fig.set(x, y, i <= 1 ? hexToRgb(PALETTE.grip) : hexToRgb(i === n ? PALETTE.willowDark : PALETTE.willow));
    }
  }
  if (pose.ball) fig.set(nearHand[0] + (side ? 1 : 0), nearHand[1] - 1, hexToRgb(PALETTE.ballWhite));
  return finish(fig, flip, req);
}

function finish(fig: Paint, flip: boolean, req: FieldFigureRequest): PixelImage {
  fig.outline(INK);
  const out = new Paint(fig.w, fig.h, fig.img.anchorX, fig.img.anchorY);
  out.ellipse(fig.img.anchorX + (req.anim === 'dive' ? -1 : 0), fig.img.anchorY + 0.4, req.anim === 'dive' ? 5 : 3.2, 1.5, hexToRgb(PALETTE.shadow), T.shadowAlpha);
  out.blit(fig.img, 0, 0);
  if (!flip) return out.img;
  const m = new Paint(fig.w, fig.h, fig.w - 1 - fig.img.anchorX, fig.img.anchorY);
  m.blit(out.img, 0, 0, true);
  return m.img;
}
