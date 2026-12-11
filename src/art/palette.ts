/**
 * The master palette: every fixed colour the art uses, by name. Colours that
 * come from a team kit are arbitrary hex values, so they are turned into
 * three-tone ramps by `ramp()` below (hue-shifted: warm highlight, cool shade),
 * the same way the fixed colours are.
 */
import type { Hex } from '../core/types';

export const PALETTE = {
  // outline and neutrals
  ink: '#14121f', night: '#262238', charcoal: '#3b4050', slate: '#5d6676',
  steel: '#8d97a6', silver: '#bec6d0', mist: '#e0e5ea', white: '#f6f5ee',
  // skin, light to dark (SkinTone 0..5)
  skin0: '#f4cfae', skin1: '#e3a97c', skin2: '#c98b5e', skin3: '#a96a43', skin4: '#7e4a2e', skin5: '#55301f',
  // hair
  hairBlack: '#1b1820', hairDarkBrown: '#3a2418', hairBrown: '#6a4528',
  hairBlond: '#d8b45c', hairGinger: '#b5532a', hairGrey: '#a8a8b0',
  // gear
  willow: '#e6bf80', willowDark: '#b88848', grip: '#2a2530', padWhite: '#f2f0e4',
  gloveTan: '#e9dcb0', ballRed: '#b3222a', ballWhite: '#f6f5ee', stumpWood: '#e8d49a',
  // umpire invented uniform
  umpCoat: '#d6dadd', umpTrousers: '#2f3442', umpHat: '#2f3442',
  // ground and sky
  pitch: '#c8b27c', pitchDark: '#a8935e', crease: '#f6f5ee',
  grass: '#3f8f3a', grassDark: '#357d33', sky: '#7fb6e8', skyLow: '#bcdcf0',
  // crowd and boards
  red: '#c8323c', orange: '#e8872c', yellow: '#f2c230', green: '#3aa655',
  teal: '#2aa3a0', blue: '#2f64c8', navy: '#1d2f6b', purple: '#7a46b0', pink: '#e870a8',
  // broadcast / UI
  uiBg: '#101a38', uiBar: '#1e2f66', uiAccent: '#f2c230', uiText: '#f6f5ee',
  uiGood: '#3aa655', uiBad: '#c8323c', uiDim: '#6a7498', uiShadow: '#080c1c',
  // flat shadow colour used under things (drawn translucent by the scene)
  shadow: '#1a2a1c',
} as const satisfies Record<string, Hex>;

export type PaletteName = keyof typeof PALETTE;

export type Rgb = readonly [number, number, number];
/** [highlight, base, shade] */
export type Ramp = readonly [Rgb, Rgb, Rgb];

export function hexToRgb(hex: string): Rgb {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(c: Rgb): Hex {
  const p = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${p(c[0])}${p(c[1])}${p(c[2])}`;
}

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const WARM: Rgb = [255, 240, 200];
const COOL: Rgb = [48, 36, 96];

/** Three tones from one colour. Light colours shade less steeply than dark ones, so whites stay white. */
export function ramp(c: Rgb): Ramp {
  const lum = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
  const hi = mix(c, WARM, 0.2 + 0.18 * (1 - lum));
  const lo = mix(c, COOL, 0.26 + 0.1 * lum);
  return [hi, c, lo];
}

export function rampOf(hex: string): Ramp {
  return ramp(hexToRgb(hex));
}

export function darken(c: Rgb, t: number): Rgb {
  return mix(c, hexToRgb(PALETTE.ink), t);
}
