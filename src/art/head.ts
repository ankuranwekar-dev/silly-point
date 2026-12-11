/** Heads: skin, face, hair styles, facial hair and headwear, in front and back views. */
import { G, dirOf, rad } from './builder';
import type { V2 , Builder} from './builder';
import { M } from './look';
import type { CharacterLook } from './look';
import { PALETTE, hexToRgb } from './palette';
import { TUNING } from './tuning';

export interface HeadOpts {
  view: 'front' | 'back' | 'side';
  C: V2;
  tilt: number;
  look: CharacterLook;
  /** Face turn: sideways shift of the face features, rig units. */
  turn: number;
  shout: number;
  down: number;
  sizePx: number;
}

const STEEL = hexToRgb(PALETTE.steel);
const INK = hexToRgb(PALETTE.ink);

export function buildHead(b: Builder, o: HeadOpts): void {
  const { C, look } = o;
  const a = look.appearance;
  const rx = TUNING.body.headRx, ry = TUNING.body.headRy;
  const t = rad(o.tilt);
  const upx = Math.sin(t), upy = Math.cos(t), rtx = Math.cos(t), rty = -Math.sin(t);
  const P = (u: number, v: number): V2 => [C[0] + rtx * u + upx * v, C[1] + rty * u + upy * v];
  const rot = -o.tilt;
  const E = (u: number, v: number, erx: number, ery: number, mat: number, zl: number, flat = false): void => {
    const p = P(u, v);
    b.ell(p[0], p[1], erx, ery, rot, mat, G.HEAD, zl, { flat });
  };
  const Cap = (u0: number, v0: number, r0: number, u1: number, v1: number, r1: number, mat: number, zl: number, flat = false): void => {
    const p = P(u0, v0), q = P(u1, v1);
    b.cap(p[0], p[1], r0, q[0], q[1], r1, mat, G.HEAD, zl, { flat });
  };
  const front = o.view !== 'back';
  const tn = o.turn;
  const hairMat = a.hair === 'shaved' ? M.STUBBLE : M.HAIR;
  const hw = look.headwear;

  // skull
  E(0, 0, rx, ry, M.SKIN, 1);
  E(-rx + 0.2, -0.4, 1.4, 2.1, M.SKIN, 1.5);
  E(rx - 0.2, -0.4, 1.4, 2.1, M.SKIN, 1.5);

  if (front) {
    // hair mass sits behind a face ellipse, so the hairline is the face's top edge
    let faceTop = 5.4;
    switch (a.hair) {
      case 'bald': break;
      case 'shaved': E(0, 3.6, 7.9, 6.8, hairMat, 2); break;
      case 'short': E(0, 3.8, 8.0, 7.2, hairMat, 2); break;
      case 'crop': E(0, 3.0, 7.7, 6.3, hairMat, 2); break;
      case 'curly':
        E(0, 3.6, 8.2, 7.2, hairMat, 2);
        E(-5.6, 7.0, 3.5, 3.4, hairMat, 2); E(5.6, 7.0, 3.5, 3.4, hairMat, 2); E(0, 9.4, 4.4, 3.2, hairMat, 2);
        E(-7.6, 2.8, 2.4, 3.0, hairMat, 2); E(7.6, 2.8, 2.4, 3.0, hairMat, 2);
        break;
      case 'wavy':
        E(0, 3.0, 8.8, 8.2, hairMat, 2);
        Cap(-7.7, 2, 1.9, -8.2, -4, 2.1, hairMat, 1.8); Cap(7.7, 2, 1.9, 8.2, -4, 2.1, hairMat, 1.8);
        break;
      case 'long':
        E(0, 3.2, 8.7, 7.8, hairMat, 2);
        Cap(-7.5, 2, 2.4, -8.4, -13, 3.1, hairMat, 1.8); Cap(7.5, 2, 2.4, 8.4, -13, 3.1, hairMat, 1.8);
        break;
      case 'mullet':
        E(0, 3.6, 8.0, 7.0, hairMat, 2);
        Cap(-7.7, 0.5, 2.0, -8.2, -9, 2.5, hairMat, 1.8); Cap(7.7, 0.5, 2.0, 8.2, -9, 2.5, hairMat, 1.8);
        break;
      case 'receding':
        E(0, 3.6, 8.0, 7.0, hairMat, 2);
        faceTop = 7.4;
        break;
    }
    // the face
    const fcx = tn * 0.6;
    if (a.hair === 'bald') { /* skull skin already */ } else {
      E(fcx, -1.6 + (faceTop - 5.4) / 2, 6.4, 7.0 + (faceTop - 5.4) / 2, M.SKIN, 3);
    }
    // facial hair
    switch (a.facialHair) {
      case 'none': break;
      case 'stubble': E(fcx, -5.2, 5.8, 3.8, M.STUBBLE, 3.5, true); break;
      case 'moustache': Cap(fcx - 2.9, -3.5, 1.0, fcx + 2.9, -3.5, 1.0, M.HAIR, 4, true); break;
      case 'beard': E(fcx, -4.8, 6.0, 4.6, M.HAIR, 3.8); break;
      case 'goatee': E(fcx, -7.0, 2.6, 2.3, M.HAIR, 3.8); Cap(fcx - 2.4, -3.5, 0.9, fcx + 2.4, -3.5, 0.9, M.HAIR, 4, true); break;
    }
    // eyes, nose, mouth
    const s = b.scale;
    const ex = Math.max(1, Math.round(2.9 * s));
    const eyeV = o.down > 0.5 ? -0.6 : 0.4;
    const c0 = P(fcx, eyeV);
    const eyeH = s > 0.75 ? 2 : 1;
    b.stamp(c0[0], c0[1], INK, M.SKIN, 1, eyeH, -ex, 0);
    b.stamp(c0[0], c0[1], INK, M.SKIN, 1, eyeH, ex - (ex > 1 ? 0 : -0), 0);
    if (a.facialHair !== 'beard' && a.facialHair !== 'goatee') {
      const m = P(fcx, -5.0);
      const mw = o.shout > 0.3 ? Math.max(2, Math.round(2.6 * s)) : s > 0.55 ? 2 : 1;
      const mh = o.shout > 0.3 ? Math.max(2, Math.round(2.4 * s)) : 1;
      b.stamp(m[0], m[1], o.shout > 0.3 ? INK : hexToRgb(PALETTE.skin3), M.SKIN, mw, mh, -Math.floor(mw / 2), 0);
    }
  } else {
    // seen from behind: hair covers the skull
    switch (a.hair) {
      case 'bald': break;
      case 'shaved': E(0, 0.8, 7.9, 8.4, hairMat, 2); break;
      case 'short': E(0, 1.4, 7.9, 8.5, hairMat, 2); break;
      case 'crop': E(0, 1.8, 7.7, 7.6, hairMat, 2); break;
      case 'curly':
        E(0, 1.5, 8.3, 8.8, hairMat, 2);
        E(-5.6, 7.4, 3.5, 3.4, hairMat, 2); E(5.6, 7.4, 3.5, 3.4, hairMat, 2); E(0, 9.6, 4.4, 3.2, hairMat, 2);
        E(-7.9, 1.0, 2.4, 3.6, hairMat, 2); E(7.9, 1.0, 2.4, 3.6, hairMat, 2);
        break;
      case 'wavy': E(0, 0.2, 8.7, 9.2, hairMat, 2); break;
      case 'long':
        E(0, 0.6, 8.5, 9.2, hairMat, 2);
        Cap(0, -3, 7.4, 0, -17, 6.6, hairMat, 2.1);
        break;
      case 'mullet':
        E(0, 1.4, 8.0, 8.5, hairMat, 2);
        Cap(0, -3, 7.2, 0, -12.5, 6.4, hairMat, 2.1);
        break;
      case 'receding':
        // a crescent of hair round the back, with the nape and ears in skin so it reads as a head, not a mask
        E(0, 1.2, 7.9, 7.0, hairMat, 2);
        break;
    }
    if (a.hair === 'bald') { E(0, -4.0, 7.2, 3.6, M.HAIR, 2); }
    if (o.view === 'back') {
      E(-rx + 0.1, -2.4, 1.3, 2.0, M.SKIN, 2.4); E(rx - 0.1, -2.4, 1.3, 2.0, M.SKIN, 2.4);
      if (look.uniform === 'umpire') E(0, -7.6, 3.4, 2.2, M.SKIN, 2.2);
    }
  }

  // headwear
  const ink = INK;
  if (hw === 'helmet') {
    if (front) {
      E(0, 4.8, 8.9, 6.4, M.HELMET, 6);
      E(0, 2.9, 8.2, 1.2, M.HELMET_DARK, 6.5, true);
      E(-8.0 + tn * 0.3, -2.6, 1.6, 4.4, M.HELMET, 6.2); E(8.0 + tn * 0.3, -2.6, 1.6, 4.4, M.HELMET, 6.2);
      // grille: bars over the face (fewer bars at small sizes so the face still reads)
      const big = o.sizePx >= 80;
      const gx = big ? [-5.2, 0, 5.2] : o.sizePx >= 60 ? [-4.8, 4.8] : [];
      for (const u of gx) { const p = P(u + tn * 0.5, -2.0), q = P(u + tn * 0.5, -7.4); b.line(p[0], p[1], q[0], q[1], STEEL, M.SKIN); }
      for (const v of big ? [-3.4, -6.4] : [-6.2]) { const p = P(-6.2 + tn * 0.5, v), q = P(6.2 + tn * 0.5, v); b.line(p[0], p[1], q[0], q[1], STEEL, M.SKIN); }
    } else {
      E(0, 1.2, 8.9, 8.9, M.HELMET, 6);
      E(0, -4.4, 8.0, 2.0, M.HELMET_DARK, 6.5, true);
      const p = P(0, -6.5); b.stamp(p[0], p[1], STEEL, -1, 2, 1, -1, 0);
    }
  } else if (hw === 'cap') {
    if (front) {
      E(0, 4.2, 8.4, 6.6, M.CAP, 6);
      E(0, 0.9, 7.1, 1.8, M.CAP_DARK, 6.5, true);
    } else {
      E(0, 1.8, 8.5, 8.6, M.CAP, 6);
      const p = P(0, -4.0); b.line(P(-7.6, -3.6)[0], P(-7.6, -3.6)[1], P(7.6, -3.6)[0], P(7.6, -3.6)[1], hexToRgb(PALETTE.ink), M.CAP);
      void p;
      const btn = P(0, 10.2); b.stamp(btn[0], btn[1], hexToRgb(PALETTE.silver), -1);
    }
  } else if (hw === 'sunhat') {
    E(0, front ? 3.0 : 1.4, 13.2, 3.5, M.HAT, 6);
    E(0, front ? 6.6 : 5.2, 7.2, 5.4, M.HAT, 6.4);
    E(0, front ? 4.9 : 3.8, 7.4, 1.5, M.HATBAND, 6.6, true);
  } else if (hw === 'umpireHat') {
    E(0, front ? 3.4 : 2.2, 12.6, 3.0, M.HAT, 6);
    E(0, front ? 6.9 : 5.9, 7.9, 4.6, M.HAT, 6.4);
    E(0, front ? 4.7 : 3.9, 8.0, 1.9, M.HATBAND, 6.6, true);
  }
  void ink; void dirOf;
}
