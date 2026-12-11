/**
 * Deterministic maths for simulation code.
 *
 * JavaScript engines may return different last bits for Math.sin, Math.exp,
 * Math.pow and friends (the spec leaves them "implementation-approximated").
 * An iPhone (JavaScriptCore) and a laptop (V8) would then simulate the same
 * ball slightly differently, which breaks replays and multiplayer. Everything
 * here uses only + - * / and Math.sqrt/floor/round/abs (which IEEE 754 and the
 * spec pin down exactly), so results are bit-identical everywhere.
 *
 * Accuracy is ~1e-15 relative over the ranges a cricket sim uses.
 */

export const PI = 3.141592653589793;
export const TAU = 6.283185307179586;
export const HALF_PI = 1.5707963267948966;
export const LN2 = 0.6931471805599453;

// Cody–Waite split constants for argument reduction.
const PIO2_HI = 1.5707963267341256;   // first 33 bits of pi/2
const PIO2_LO = 6.077100506506192e-11; // pi/2 - PIO2_HI
const LN2_HI = 0.6931471803691238;
const LN2_LO = 1.9082149292705877e-10;

export const sqrt = Math.sqrt; // correctly rounded per IEEE 754: deterministic
export const abs = Math.abs;
export const floor = Math.floor;
export const round = Math.round;
export const min = Math.min;
export const max = Math.max;
export const sign = Math.sign;

export function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** sin on |r| <= pi/4 by Taylor series (error < 1e-16). */
function sinKernel(r: number): number {
  const r2 = r * r;
  return r * (1 + r2 * (-1 / 6 + r2 * (1 / 120 + r2 * (-1 / 5040 + r2 * (1 / 362880 + r2 * (-1 / 39916800 + r2 * (1 / 6227020800 + r2 * (-1 / 1307674368000))))))));
}
/** cos on |r| <= pi/4 by Taylor series. */
function cosKernel(r: number): number {
  const r2 = r * r;
  return 1 + r2 * (-1 / 2 + r2 * (1 / 24 + r2 * (-1 / 720 + r2 * (1 / 40320 + r2 * (-1 / 3628800 + r2 * (1 / 479001600 + r2 * (-1 / 87178291200 + r2 * (1 / 20922789888000))))))));
}

function reduce(x: number): { r: number; q: number } {
  const q = Math.round(x / HALF_PI);
  const r = (x - q * PIO2_HI) - q * PIO2_LO;
  return { r, q: ((q % 4) + 4) % 4 };
}

export function sin(x: number): number {
  if (!Number.isFinite(x)) return NaN;
  const { r, q } = reduce(x);
  switch (q) {
    case 0: return sinKernel(r);
    case 1: return cosKernel(r);
    case 2: return -sinKernel(r);
    default: return -cosKernel(r);
  }
}

export function cos(x: number): number {
  if (!Number.isFinite(x)) return NaN;
  const { r, q } = reduce(x);
  switch (q) {
    case 0: return cosKernel(r);
    case 1: return -sinKernel(r);
    case 2: return -cosKernel(r);
    default: return sinKernel(r);
  }
}

export function tan(x: number): number {
  return sin(x) / cos(x);
}

// Bit access for exact powers of two and exponent extraction.
const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);
const littleEndian = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
const HI = littleEndian ? 1 : 0;
const LO = littleEndian ? 0 : 1;

/** 2^k exactly, for integer k in [-1022, 1023]. */
function pow2(k: number): number {
  u32[HI] = ((k + 1023) << 20) >>> 0;
  u32[LO] = 0;
  return f64[0]!;
}

export function exp(x: number): number {
  if (Number.isNaN(x)) return NaN;
  if (x > 709.78) return Infinity;
  if (x < -745.13) return 0;
  const k = Math.round(x / LN2);
  const r = (x - k * LN2_HI) - k * LN2_LO; // |r| <= ~0.347
  // Taylor series for e^r.
  let term = 1;
  let sum = 1;
  for (let n = 1; n <= 18; n++) {
    term = (term * r) / n;
    sum += term;
  }
  if (k > 1023) return sum * pow2(1023) * pow2(k - 1023);
  if (k < -1022) return sum * pow2(-1022) * pow2(k + 1022);
  return sum * pow2(k);
}

export function log(x: number): number {
  if (Number.isNaN(x) || x < 0) return NaN;
  if (x === 0) return -Infinity;
  if (x === Infinity) return Infinity;
  let e = 0;
  let m = x;
  if (m < 2.2250738585072014e-308) { // subnormal: scale up first
    m *= 18014398509481984; // 2^54
    e -= 54;
  }
  f64[0] = m;
  const hi = u32[HI]!;
  e += ((hi >>> 20) & 0x7ff) - 1023;
  u32[HI] = (hi & 0x000fffff) | 0x3ff00000; // mantissa in [1, 2)
  m = f64[0]!;
  if (m > 1.4142135623730951) {
    m /= 2;
    e += 1;
  }
  // log(m) = 2 atanh(s), s = (m-1)/(m+1), |s| <= 0.1716
  const s = (m - 1) / (m + 1);
  const s2 = s * s;
  let term = s;
  let sum = 0;
  for (let n = 1; n <= 41; n += 2) {
    sum += term / n;
    term *= s2;
  }
  return 2 * sum + e * LN2_HI + e * LN2_LO;
}

/** a^b. Integer exponents are computed by repeated squaring (exact where possible). */
export function pow(a: number, b: number): number {
  if (b === 0) return 1;
  if (Number.isNaN(a) || Number.isNaN(b)) return NaN;
  if (Number.isInteger(b) && Math.abs(b) <= 1024) {
    let result = 1;
    let base = a;
    let n = Math.abs(b);
    while (n > 0) {
      if (n & 1) result *= base;
      base *= base;
      n = Math.floor(n / 2);
    }
    return b < 0 ? 1 / result : result;
  }
  if (a < 0) return NaN;
  if (a === 0) return b > 0 ? 0 : Infinity;
  return exp(b * log(a));
}

const TAN_PI_8 = 0.41421356237309503;
const PI_4 = 0.7853981633974483;

/** atan on |t| <= tan(pi/8) by Taylor series. */
function atanKernel(t: number): number {
  const t2 = t * t;
  let term = t;
  let sum = 0;
  for (let n = 1; n <= 45; n += 2) {
    sum += term / n;
    term *= -t2;
  }
  return sum;
}

export function atan(x: number): number {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity) return HALF_PI;
  if (x === -Infinity) return -HALF_PI;
  const neg = x < 0;
  let t = neg ? -x : x;
  let base = 0;
  let invert = false;
  if (t > 1) {
    t = 1 / t;
    invert = true;
  }
  if (t > TAN_PI_8) {
    base = PI_4;
    t = (t - 1) / (t + 1);
  }
  let r = base + atanKernel(t);
  if (invert) r = HALF_PI - r;
  return neg ? -r : r;
}

export function atan2(y: number, x: number): number {
  if (Number.isNaN(x) || Number.isNaN(y)) return NaN;
  if (x > 0) return atan(y / x);
  if (x < 0) return y >= 0 ? atan(y / x) + PI : atan(y / x) - PI;
  if (y > 0) return HALF_PI;
  if (y < 0) return -HALF_PI;
  return 0;
}

export function asin(x: number): number {
  if (x > 1 || x < -1) return NaN;
  return atan2(x, Math.sqrt(1 - x * x));
}

export function acos(x: number): number {
  if (x > 1 || x < -1) return NaN;
  return atan2(Math.sqrt(1 - x * x), x);
}

export function hypot(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

export function hypot3(x: number, y: number, z: number): number {
  return Math.sqrt(x * x + y * y + z * z);
}

export function degToRad(d: number): number {
  return (d * PI) / 180;
}

export function radToDeg(r: number): number {
  return (r * 180) / PI;
}

export function kphToMps(kph: number): number {
  return kph / 3.6;
}

export function mpsToKph(mps: number): number {
  return mps * 3.6;
}
