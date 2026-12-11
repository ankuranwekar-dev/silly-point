/** The ball and its shadow as the overhead camera sees them. */
import type { PixelImage } from '../../core/types';
import { Paint } from '../draw';
import { PALETTE, hexToRgb } from '../palette';
import { FIELD_TUNING as T } from './tuning';

export interface FieldBallRequest {
  /** Height above the ground in metres. */
  height: number;
  /** Spin phase 0..3 (which way the seam points): step it each frame to make a spinning ball. */
  seam: number;
  ball?: 'red' | 'white';
}

export interface FieldBall {
  /** The ball, anchored at its centre. */
  ball: PixelImage;
  /** Its shadow, anchored at the point on the ground under the ball. */
  shadow: PixelImage;
  /** Draw `ball` this many px above the shadow point (the high-angle camera lifts it off the ground). */
  liftPx: number;
}

export function fieldBall(req: FieldBallRequest): FieldBall {
  const t = Math.min(Math.max(req.height / T.ball.fullHeightM, 0), 1);
  const d = req.height > 1.5 || t > 0.3 ? T.ball.maxPx : T.ball.minPx;
  const seam = ((Math.round(req.seam) % 4) + 4) % 4;
  const body = hexToRgb(req.ball === 'red' ? PALETTE.ballRed : PALETTE.ballWhite);
  const seamC = hexToRgb(req.ball === 'red' ? PALETTE.ballWhite : PALETTE.ballRed);
  const hi = hexToRgb('#ffffff');
  const p = new Paint(d + 2, d + 2, 1 + Math.floor(d / 2), 1 + Math.floor(d / 2));
  if (d === 2) {
    p.rect(1, 1, 2, 2, body);
    p.set(1 + (seam & 1), 1 + (seam >> 1 & 1), seamC);
    if (req.ball !== 'red') p.set(2 - (seam & 1), 2 - (seam >> 1 & 1), hi);
  } else {
    p.rect(1, 1, 3, 3, body);
    const sp: [number, number][] = [[1, 2], [2, 1], [3, 2], [2, 3]];
    p.set(sp[seam]![0], sp[seam]![1], seamC);
    p.set(sp[(seam + 2) % 4]![0], sp[(seam + 2) % 4]![1], seamC);
    p.set(1, 1, req.ball === 'red' ? hexToRgb('#e0505a') : hi);
  }
  p.outline(hexToRgb(PALETTE.ink));
  const sw = Math.max(2, Math.round(d + 1 - t));
  const sh = new Paint(sw + 2, 4, 1 + Math.floor(sw / 2), 1);
  const a = T.ball.shadowAlpha[0] + (T.ball.shadowAlpha[1] - T.ball.shadowAlpha[0]) * t;
  sh.ellipse(sh.img.anchorX + 0.5, 1.5, sw / 2 + 0.3, 1, hexToRgb(PALETTE.shadow), Math.round(a));
  return { ball: p.img, shadow: sh.img, liftPx: Math.round(req.height * T.ball.liftPxPerM * 10) / 10 };
}
