/**
 * Poses are end-effector targets, not joint angles: feet on the ground, hands
 * and the bat relative to the shoulders. Two-bone IK turns them into joint
 * positions, which is far easier to author (a foot plants where you say) and
 * keeps limbs attached. Angles are screen-space degrees: 0 = pointing down,
 * +90 = pointing screen-right, 180 = up, -90 = screen-left.
 */

export interface Pose {
  /** Pelvis centre, rig units from the ground point between the feet. */
  hx: number; hy: number;
  /** Torso lean from vertical, degrees, + = towards screen-right. */
  lean: number;
  /** Head tilt relative to the torso, degrees. */
  neck: number;
  /** Head shift sideways (units) and how far the face turns that way. */
  hox: number;
  /** How frontal the torso is: 1 = facing the camera or away, 0 = pure profile. */
  tw: number;
  /** Sole positions of the screen-left (L) and screen-right (R) feet. y = 0 is the ground. */
  fLx: number; fLy: number; fRx: number; fRy: number;
  /** Toe direction of each foot, degrees. */
  faL: number; faR: number;
  /** Knee and elbow pole directions (the way the joint points), degrees. */
  kL: number; kR: number; eL: number; eR: number;
  /** Hands relative to the shoulder centre. Ignored for a hand that holds the bat in bo=1. */
  hLx: number; hLy: number; hRx: number; hRy: number;
  /** 0 no bat, 1 two-handed grip, 2 held in L hand only, 3 held in R hand only. */
  bo: number;
  /** Bat grip centre relative to the shoulders (bo=1), bat angle (blade direction) and blade width 0.4..1. */
  bx: number; by: number; ba: number; bw: number;
  /** +1: R hand is the top hand on the handle, -1: L hand. */
  bt: number;
  /** 0 none, 1 ball in L hand, 2 ball in R hand. */
  ball: number;
  /** Which side is nearer the camera in a profile view: +1 L, -1 R. */
  near: number;
  /** Mouth open (shouts, appeals), 0..1. */
  shout: number;
  /** 1: the R hand has an extended index finger (umpire's out). */
  point: number;
  /** Eyes closed / looking down (0..1): used when walking off dejected. */
  down: number;
  /** 0..1: the right wrist is cocked and the fingers spread (a spinner's release flick). */
  flick: number;
}

export type PoseKey = keyof Pose;

/** Fields that step instead of blending. */
const STEP: ReadonlySet<PoseKey> = new Set<PoseKey>(['bo', 'bt', 'ball', 'near', 'point']);

export const BASE_POSE: Pose = {
  hx: 0, hy: 47, lean: 0, neck: 0, hox: 0, tw: 1,
  fLx: -5.5, fLy: 0, fRx: 5.5, fRy: 0, faL: -75, faR: 75,
  kL: -90, kR: 90, eL: -70, eR: 70,
  hLx: -14, hLy: -33, hRx: 14, hRy: -33,
  bo: 0, bx: 0, by: -20, ba: 0, bw: 0.8, bt: 1,
  ball: 0, near: 1, shout: 0, down: 0, point: 0, flick: 0,
};

export type PartialPose = Partial<Pose>;

export interface Key {
  /** 0..1 along the animation. */
  t: number;
  p: PartialPose;
  /** Easing into this key: 'lin' (default), 'in' (accelerate), 'out' (decelerate), 'smooth'. */
  ease?: 'lin' | 'in' | 'out' | 'smooth';
}

const EASE = {
  lin: (x: number) => x,
  in: (x: number) => x * x,
  out: (x: number) => 1 - (1 - x) * (1 - x),
  smooth: (x: number) => x * x * (3 - 2 * x),
};

/** Merge key poses over a base. Keys must be sorted by t and start at 0. */
export function samplePose(base: Pose, keys: readonly Key[], t: number): Pose {
  if (keys.length === 0) return base;
  if (t <= keys[0]!.t) return { ...base, ...keys[0]!.p };
  const last = keys[keys.length - 1]!;
  if (t >= last.t) return { ...base, ...last.p };
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1]!.t <= t) i++;
  const k0 = keys[i]!, k1 = keys[i + 1]!;
  const span = k1.t - k0.t;
  const f = EASE[k1.ease ?? 'lin']((t - k0.t) / (span > 0 ? span : 1));
  const a = { ...base, ...k0.p }, b = { ...base, ...k1.p };
  const out = { ...a } as Record<PoseKey, number>;
  for (const k of Object.keys(a) as PoseKey[]) {
    out[k] = STEP.has(k) ? (f < 0.5 ? a[k] : b[k]) : a[k] + (b[k] - a[k]) * f;
  }
  return out as unknown as Pose;
}
