/** Turns a pose and a look into rig-space parts: the whole character, one view. */
import { Builder, G, dirOf, rad } from './builder';
import type { V2 } from './builder';
import { buildHead } from './head';
import { M } from './look';
import type { CharacterLook } from './look';
import { PALETTE, hexToRgb } from './palette';
import type { Pose } from './pose';
import type { BodyFrame } from './raster';
import { TUNING } from './tuning';

export type View = 'front' | 'back' | 'side';

const B = TUNING.body;

interface Ik { mid: V2; end: V2 }

/** Two-bone IK. The joint takes the side the pole angle points at. */
function ik(s: V2, t: V2, l1: number, l2: number, poleDeg: number): Ik {
  let dx = t[0] - s[0], dy = t[1] - s[1];
  let d = Math.hypot(dx, dy);
  if (d < 1e-6) { dx = 0; dy = -1; d = 1e-6; }
  const ux = dx / d, uy = dy / d;
  const dd = Math.min(Math.max(d, Math.abs(l1 - l2) + 0.05), (l1 + l2) * 0.999);
  const a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const bx = s[0] + ux * a, by = s[1] + uy * a;
  const px = -uy, py = ux;
  const pole = dirOf(poleDeg);
  const s1 = px * pole[0] + py * pole[1] >= 0 ? 1 : -1;
  return { mid: [bx + px * h * s1, by + py * h * s1], end: [s[0] + ux * dd, s[1] + uy * dd] };
}

export interface FigureOut {
  builder: Builder;
  frame: BodyFrame;
  /** Head centre and hands, for props. */
  hands: [V2, V2];
}

export function buildFigure(view: View, pose: Pose, look: CharacterLook, scale: number, sizePx: number): FigureOut {
  const b = new Builder(scale);
  const app = look.appearance;
  const g = TUNING.build[app.build].girth;
  const k = look.kit;
  const umpire = look.uniform === 'umpire';
  const tw = pose.tw;
  const side = view === 'side';

  const sw = 1.2 + 9.0 * tw;
  const hw = 1.2 + 3.9 * tw;
  const rc = (7.4 + 4.6 * tw) * g;
  const rh = (6.4 + 3.4 * tw) * g;
  const lr = rad(pose.lean);
  const ax = Math.sin(lr), ay = Math.cos(lr), rx = Math.cos(lr), ry = -Math.sin(lr);
  const H: V2 = [pose.hx, pose.hy];
  const S: V2 = [H[0] + ax * B.torso, H[1] + ay * B.torso];
  const shL: V2 = [S[0] - rx * sw, S[1] - ry * sw], shR: V2 = [S[0] + rx * sw, S[1] + ry * sw];
  const hipL: V2 = [H[0] - rx * hw, H[1] - ry * hw], hipR: V2 = [H[0] + rx * hw, H[1] + ry * hw];

  // ── legs ──
  const ankL: V2 = [pose.fLx, pose.fLy + B.ankle], ankR: V2 = [pose.fRx, pose.fRy + B.ankle];
  const legL = ik(hipL, ankL, B.thigh, B.shin, pose.kL), legR = ik(hipR, ankR, B.thigh, B.shin, pose.kR);
  const nearL = pose.near > 0;
  const gLegL = view === 'side' ? (nearL ? G.LEG_NEAR : G.LEG_FAR) : G.LEG_FAR;
  const gLegR = view === 'side' ? (nearL ? G.LEG_FAR : G.LEG_NEAR) : G.LEG_NEAR;

  const trouser = M.TROUSER;
  const shoeLen = side ? 8.5 : view === 'back' ? 4.4 : 6.0;
  const drawLeg = (hip: V2, l: Ik, sole: V2, fa: number, grp: number): void => {
    const knee = l.mid, ank = l.end;
    b.cap(hip[0], hip[1], 6.5 * g, knee[0], knee[1], 5.3 * g, trouser, grp, 1);
    b.cap(knee[0], knee[1], 5.0 * g, ank[0], ank[1], 3.6 * g, trouser, grp, 2);
    if (look.pads) {
      const kd: V2 = [hip[0] - knee[0], hip[1] - knee[1]];
      const kl = Math.hypot(kd[0], kd[1]) || 1;
      const top: V2 = [knee[0] + (kd[0] / kl) * 5.5, knee[1] + (kd[1] / kl) * 5.5];
      b.cap(top[0], top[1], 5.9 * g, ank[0], ank[1] + 0.8, 4.7 * g, M.PAD, grp, 4);
      b.ell(knee[0], knee[1], 6.0 * g, 3.4, 0, M.PAD, grp, 5);
      // ridges and straps
      const dx = ank[0] - top[0], dy = ank[1] - top[1];
      const L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L;
      const rg = hexToRgb(PALETTE.silver);
      for (const off of side ? [0] : [-1.7, 1.7]) {
        b.line(top[0] + nx * off * g + dx * 0.12, top[1] + ny * off * g + dy * 0.12, ank[0] + nx * off * 0.8 - dx * 0.06, ank[1] + ny * off * 0.8 + 1.2 - dy * 0.06, rg, M.PAD);
      }
      for (const f of [0.38, 0.72]) {
        const cx = top[0] + dx * f, cy = top[1] + dy * f;
        const wv = (5.0 - 1.2 * f) * g;
        b.line(cx - nx * wv, cy - ny * wv, cx + nx * wv, cy + ny * wv, hexToRgb(PALETTE.steel), M.PAD);
      }
    }
    // shoe
    const td = dirOf(fa);
    const heel: V2 = [ank[0] - td[0] * 2.0, sole[1] + 2.9 - Math.min(0, td[1]) * 0];
    const toe: V2 = [ank[0] + td[0] * (shoeLen - 2.0), sole[1] + 2.5];
    const footY = Math.min(ank[1] - B.ankle, sole[1]);
    b.cap(heel[0], Math.max(heel[1], footY + 2.9), 3.0, toe[0], Math.max(toe[1], footY + 2.5), 2.5, M.SHOE, grp, 6);
    b.cap(heel[0], footY + 0.7, 2.2, toe[0], footY + 0.7, 1.7, M.SOLE, grp, 5.5, { flat: true });
  };
  drawLeg(hipL, legL, [pose.fLx, pose.fLy], pose.faL, gLegL);
  drawLeg(hipR, legR, [pose.fRx, pose.fRy], pose.faR, gLegR);

  // ── torso ──
  const p0: V2 = [H[0] + ax * 3, H[1] + ay * 3];
  const p1: V2 = [S[0] - ax * 6.2, S[1] - ay * 6.2];
  b.cap(hipL[0], hipL[1] + 0.5, 5.6 * g * (0.6 + 0.4 * tw) + 1.5, hipR[0], hipR[1] + 0.5, 5.6 * g * (0.6 + 0.4 * tw) + 1.5, trouser, G.TORSO, 1);
  if (umpire) {
    const tail: V2 = [H[0] - ax * 15, H[1] - ay * 15];
    b.cap(p0[0], p0[1], rh, tail[0], tail[1], rh * 0.92 + 1.2, M.SHIRT, G.TORSO, 1.5, { tag: 1 });
  }
  b.cap(p0[0], p0[1], rh, p1[0], p1[1], rc, M.SHIRT, G.TORSO, 2, { tag: 1 });
  // collar
  const ncx = S[0] + ax * 2.6, ncy = S[1] + ay * 2.6;
  if (view !== 'back') b.ell(ncx, ncy, 3.8 + 2.6 * tw, 2.2, -pose.lean, M.TRIM, G.TORSO, 3, { flat: true });
  else b.ell(ncx, ncy - 0.3, 3.8 + 2.6 * tw, 2.0, -pose.lean, M.TRIM, G.TORSO, 3, { flat: true });

  // ── head ──
  const neckAng = rad(pose.lean + pose.neck);
  const C: V2 = [S[0] + Math.sin(neckAng) * B.neckToHead + pose.hox, S[1] + Math.cos(neckAng) * B.neckToHead];
  b.cap(S[0] + ax * 2, S[1] + ay * 2, 3.5 * g, C[0] - Math.sin(neckAng) * 5.5, C[1] - Math.cos(neckAng) * 5.5, 3.3 * g, M.SKIN, G.TORSO, 4);
  buildHead(b, {
    view, C, tilt: pose.lean + pose.neck, look, turn: side ? -1.6 * (pose.near > 0 ? 1 : -1) + pose.hox * 0.2 : pose.hox * 0.3,
    shout: pose.shout, down: pose.down, sizePx,
  });

  // ── arms ──
  const hL: V2 = [S[0] + pose.hLx, S[1] + pose.hLy], hR: V2 = [S[0] + pose.hRx, S[1] + pose.hRy];
  let tL = hL, tR = hR;
  let gripDir: V2 = [0, -1];
  const bat = pose.bo > 0;
  const bd = dirOf(pose.ba);
  if (pose.bo === 1) {
    const grip: V2 = [S[0] + pose.bx, S[1] + pose.by];
    gripDir = bd;
    const top: V2 = [grip[0] - bd[0] * 3, grip[1] - bd[1] * 3], low: V2 = [grip[0] + bd[0] * 3, grip[1] + bd[1] * 3];
    if (pose.bt > 0) { tR = top; tL = low; } else { tL = top; tR = low; }
  }
  const armL = ik(shL, tL, B.upperArm, B.foreArm, pose.eL), armR = ik(shR, tR, B.upperArm, B.foreArm, pose.eR);
  const gArmL = side ? (nearL ? G.ARM_NEAR : G.ARM_BACK) : G.ARM_FAR;
  const gArmR = side ? (nearL ? G.ARM_BACK : G.ARM_NEAR) : G.ARM_NEAR;
  const longSleeve = umpire;
  const glove = look.gloves === 'keeping' ? M.KEEPGLOVE : look.gloves === 'batting' ? M.GLOVE : -1;
  const handR = look.gloves === 'keeping' ? 5.4 : 3.5;
  const drawArm = (sh: V2, a: Ik, grp: number): void => {
    const el = a.mid, wr = a.end;
    b.cap(sh[0], sh[1], 4.7 * g, el[0], el[1], 4.1 * g, M.SHIRT, grp, 3, { tag: 1 });
    // cuff
    const cx = el[0] + (sh[0] - el[0]) * 0.16, cy = el[1] + (sh[1] - el[1]) * 0.16;
    if (!umpire) b.cap(cx, cy, 4.2 * g, el[0], el[1], 4.2 * g, M.TRIM, grp, 4, { flat: true });
    if (longSleeve) b.cap(el[0], el[1], 3.9 * g, wr[0], wr[1], 3.3 * g, M.SHIRT, grp, 2.5, { tag: 1 });
    else b.cap(el[0], el[1], 3.4 * g, wr[0], wr[1], 2.9 * g, M.SKIN, grp, 1);
    const fd: V2 = [wr[0] - el[0], wr[1] - el[1]];
    const fl = Math.hypot(fd[0], fd[1]) || 1;
    const hc: V2 = [wr[0] + (fd[0] / fl) * 1.6, wr[1] + (fd[1] / fl) * 1.6];
    if (glove >= 0) {
      b.ell(hc[0], hc[1], handR, handR * (look.gloves === 'keeping' ? 1.0 : 1), 0, glove, grp, 5);
      if (look.gloves === 'batting') b.cap(wr[0] - (fd[0] / fl) * 2.2, wr[1] - (fd[1] / fl) * 2.2, 3.3 * g, wr[0], wr[1], 3.4 * g, glove, grp, 4.5);
    } else {
      b.ell(hc[0], hc[1], 3.1, 3.1, 0, M.SKIN, grp, 5);
    }
    if (pose.flick > 0 && sh === shR) {
      // wrist cocked sideways, fingers fanned out: a visible snap of the wrist at release
      const nx = -fd[1] / fl, ny = fd[0] / fl, f = pose.flick;
      const wc: [number, number] = [hc[0] + nx * 3.4 * f, hc[1] + ny * 3.4 * f];
      b.cap(wr[0], wr[1], 2.6, wc[0], wc[1], 2.4, M.SKIN, grp, 5.2);
      for (const a of [-0.6, 0, 0.6]) {
        const dx = (fd[0] / fl) * Math.cos(a) - (fd[1] / fl) * Math.sin(a), dy = (fd[0] / fl) * Math.sin(a) + (fd[1] / fl) * Math.cos(a);
        b.cap(wc[0], wc[1], 1.1, wc[0] + dx * 6.5 * f + nx * 1.5 * f, wc[1] + dy * 6.5 * f + ny * 1.5 * f, 0.9, M.SKIN, grp, 5.6, { flat: true });
      }
    }
    if (pose.point > 0 && sh === shR) b.cap(hc[0], hc[1], 1.5, hc[0] + (fd[0] / fl) * 7, hc[1] + (fd[1] / fl) * 7, 1.3, M.SKIN, grp, 5.5);
  };
  drawArm(shL, armL, gArmL);
  drawArm(shR, armR, gArmR);

  // ── bat ──
  if (bat) {
    let grip: V2;
    if (pose.bo === 1) grip = [(armL.end[0] + armR.end[0]) / 2, (armL.end[1] + armR.end[1]) / 2];
    else grip = pose.bo === 2 ? armL.end : armR.end;
    const d = pose.bo === 1 ? gripDir : bd;
    const topP: V2 = [grip[0] - d[0] * 8.5, grip[1] - d[1] * 8.5];
    const at = (s: number): V2 => [topP[0] + d[0] * s, topP[1] + d[1] * s];
    const L = B.batLen;
    const h0 = at(0), h1 = at(B.batHandle + 3);
    b.cap(h0[0], h0[1], 1.7, h1[0], h1[1], 1.5, M.GRIP, G.BAT, 1);
    const bw = pose.bw;
    const s0 = at(B.batHandle - 1), s1 = at(L - B.batBladeR * bw - 0.5);
    b.cap(s0[0], s0[1], 2.2 + 0.6 * bw, s1[0], s1[1], B.batBladeR * bw + 0.3, M.WILLOW, G.BAT, 2);
    const e0 = at(B.batHandle + 6), e1 = at(L - 5);
    b.line(e0[0], e0[1], e1[0], e1[1], hexToRgb(PALETTE.willowDark), M.WILLOW);
  }

  // ── ball in hand ──
  if (pose.ball > 0) {
    const a = pose.ball === 1 ? armL : armR;
    const bp: V2 = [a.end[0], a.end[1] + 2.6];
    b.ell(bp[0], bp[1], 2.4, 2.4, 0, M.BALL, G.PROP, 1);
    b.stamp(bp[0], bp[1], hexToRgb(PALETTE.ballWhite), M.BALL);
  }

  // ── shirt trim and back print ──
  if (!umpire) {
    const trimRgb = hexToRgb(k.trim);
    if (view !== 'back') {
      // collar V
      const c = [S[0] + ax * 0.6, S[1] + ay * 0.6] as V2;
      b.stamp(c[0], c[1], trimRgb, M.SKIN, 1, 1, 0, 1);
    } else if (sizePx >= 52) {
      const t = hexToRgb(k.text);
      const bn: V2 = [S[0] - ax * 5, S[1] - ay * 5];
      b.stamp(bn[0], bn[1], t, M.SHIRT, Math.max(2, Math.round(7 * scale)), 1, -Math.round(3.5 * scale), 0);
      const nn: V2 = [S[0] - ax * 10, S[1] - ay * 10];
      b.stamp(nn[0], nn[1], t, M.SHIRT, Math.max(1, Math.round(3.4 * scale)), Math.max(2, Math.round(7 * scale)), -Math.round(1.7 * scale), 0);
    }
  }

  return { builder: b, frame: { hx: H[0], hy: H[1], ax, ay, rx, ry }, hands: [armL.end, armR.end] };
}
