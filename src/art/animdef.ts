/** Shared animation definition types. */
import type { View } from './figure';
import type { Key, PartialPose } from './pose';

export interface AnimDef {
  view: View;
  frames: number;
  fps: number;
  loop: boolean;
  /** Merged over the role base for every key. */
  base: PartialPose;
  keys: Key[];
  /** Marker times 0..1 (converted to frame indices). */
  markers?: { contact?: number; land?: number; release?: number };
}

export const k = (t: number, p: PartialPose, ease?: Key['ease']): Key => ({ t, p, ease });

/** Mirror a partial pose left/right (for dive right from dive left, and so on). */
export function mirror(p: PartialPose): PartialPose {
  const o: Record<string, number> = {};
  const q = p as Record<string, number | undefined>;
  const set = (key: string, v: number | undefined) => { if (v !== undefined) o[key] = v; };
  set('hx', q.hx === undefined ? undefined : -q.hx);
  set('lean', q.lean === undefined ? undefined : -q.lean);
  set('neck', q.neck === undefined ? undefined : -q.neck);
  set('hox', q.hox === undefined ? undefined : -q.hox);
  set('fLx', q.fRx === undefined ? undefined : -q.fRx); set('fRx', q.fLx === undefined ? undefined : -q.fLx);
  set('fLy', q.fRy); set('fRy', q.fLy);
  set('faL', q.faR === undefined ? undefined : -q.faR); set('faR', q.faL === undefined ? undefined : -q.faL);
  set('kL', q.kR === undefined ? undefined : -q.kR); set('kR', q.kL === undefined ? undefined : -q.kL);
  set('eL', q.eR === undefined ? undefined : -q.eR); set('eR', q.eL === undefined ? undefined : -q.eL);
  set('hLx', q.hRx === undefined ? undefined : -q.hRx); set('hRx', q.hLx === undefined ? undefined : -q.hLx);
  set('hLy', q.hRy); set('hRy', q.hLy);
  for (const f of ['tw', 'hy', 'shout', 'down', 'flick'] as const) set(f, q[f]);
  return o as PartialPose;
}

export function mirrorAnim(a: AnimDef): AnimDef {
  return { ...a, base: mirror(a.base), keys: a.keys.map((kk) => ({ ...kk, p: mirror(kk.p) })) };
}
