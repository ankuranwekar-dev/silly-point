/** Transition looks. `cover` runs 0..1 on the way out and 1..0 mirrored on the way in. */
import type { Renderer } from './renderer';

export type TransitionKind = 'cut' | 'fade' | 'wipe' | 'slats';
export interface TransitionSpec { kind: TransitionKind; ms?: number; colour?: string }
export type TransitionArg = TransitionKind | TransitionSpec | undefined;

export const DEFAULT_TRANSITION_MS = 400;

export function normaliseTransition(t: TransitionArg): Required<TransitionSpec> {
  const spec: TransitionSpec = typeof t === 'string' ? { kind: t } : t ?? { kind: 'cut' };
  return { kind: spec.kind, ms: spec.kind === 'cut' ? 0 : spec.ms ?? DEFAULT_TRANSITION_MS, colour: spec.colour ?? '#0a0e2a' };
}

const SLATS = 12;
const SKEW = 0.6; // how far the diagonal leans, in rows per column

/**
 * Wipe: a slanted edge sweeps left to right. Out phase covers from the left; in phase
 * uncovers from the left, so the edge keeps travelling the same way.
 */
export function wipeEdgeX(y: number, height: number, progress: number, width: number): number {
  const span = width + height * SKEW;
  return progress * span - y * SKEW;
}

export function drawTransition(
  r: Renderer, kind: TransitionKind, phase: 'out' | 'in', t: number, colour: string,
): void {
  const w = r.width, h = r.height;
  const p = Math.min(1, Math.max(0, t));
  if (kind === 'fade') {
    const a = phase === 'out' ? p : 1 - p;
    r.withAlpha(a, () => r.rect(0, 0, w, h, colour));
  } else if (kind === 'wipe') {
    for (let y = 0; y < h; y++) {
      const edge = Math.round(wipeEdgeX(y, h, p, w));
      if (phase === 'out') {
        const cx = Math.min(w, Math.max(0, edge));
        r.rect(0, y, cx, 1, colour);
        if (edge > 0 && edge < w + 6) r.rect(Math.max(0, edge), y, 3, 1, '#f2c230'); // bright leading edge
      } else {
        const cx = Math.min(w, Math.max(0, edge));
        r.rect(cx, y, w - cx, 1, colour);
        if (edge > -6 && edge < w) r.rect(Math.max(0, edge - 3), y, 3, 1, '#f2c230');
      }
    }
  } else if (kind === 'slats') {
    const sh = Math.ceil(h / SLATS);
    for (let i = 0; i < SLATS; i++) {
      // Stagger so the blinds ripple down the screen.
      const local = Math.min(1, Math.max(0, p * 1.6 - (i / SLATS) * 0.6));
      const cover = phase === 'out' ? local : 1 - local;
      const ch = Math.round(sh * cover);
      if (ch > 0) r.rect(0, i * sh + Math.round((sh - ch) / 2), w, ch, colour);
    }
  }
}
