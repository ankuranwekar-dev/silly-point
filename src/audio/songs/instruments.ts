import type { InstrumentDef } from '../format';

/** The shared patch bank every song draws from (a mid-90s console mix: FM, pulse, a bit of saw). */
export const INSTRUMENTS: Record<string, InstrumentDef> = {
  lead: { kind: 'osc', wave: 'pulse', duty: 0.25, gain: 0.3, env: { a: 0.006, d: 0.12, s: 0.65, r: 0.09 }, vibrato: { rate: 5.5, depth: 14, delay: 0.2 } },
  leadBright: { kind: 'osc', wave: 'pulse', duty: 0.125, gain: 0.26, env: { a: 0.004, d: 0.08, s: 0.55, r: 0.07 }, vibrato: { rate: 6, depth: 10, delay: 0.25 } },
  leadSoft: { kind: 'osc', wave: 'triangle', gain: 0.4, env: { a: 0.012, d: 0.1, s: 0.8, r: 0.16 }, vibrato: { rate: 5, depth: 12, delay: 0.3 } },
  harm: { kind: 'osc', wave: 'pulse', duty: 0.5, gain: 0.14, env: { a: 0.01, d: 0.1, s: 0.6, r: 0.1 } },
  brass: { kind: 'fm', ratio: 1, index: 3.4, indexSus: 0.42, indexDecay: 0.2, indexAtk: 0.035, gain: 0.3, env: { a: 0.03, d: 0.15, s: 0.8, r: 0.12 } },
  stab: { kind: 'fm', ratio: 1, index: 3, indexSus: 0.3, indexDecay: 0.12, indexAtk: 0.01, gain: 0.2, env: { a: 0.008, d: 0.12, s: 0.4, r: 0.08 } },
  bass: { kind: 'fm', ratio: 1, index: 2.6, indexSus: 0.35, indexDecay: 0.09, gain: 0.5, sub: 0.35, env: { a: 0.003, d: 0.12, s: 0.7, r: 0.05 } },
  bassSoft: { kind: 'osc', wave: 'triangle', gain: 0.55, env: { a: 0.01, d: 0.2, s: 0.8, r: 0.12 } },
  pad: { kind: 'osc', wave: 'saw', gain: 0.1, unison: { count: 2, cents: 9 }, filter: { type: 'lowpass', freq: 1500, q: 0.6 }, env: { a: 0.25, d: 0.3, s: 0.8, r: 0.5 } },
  epiano: { kind: 'fm', ratio: 1, index: 1.8, indexSus: 0.3, indexDecay: 0.35, gain: 0.24, env: { a: 0.004, d: 0.5, s: 0.35, r: 0.25 } },
  vibes: { kind: 'fm', ratio: 4, index: 0.9, indexSus: 0.15, indexDecay: 0.6, gain: 0.3, env: { a: 0.002, d: 0.9, s: 0, r: 0.4 } },
  bell: { kind: 'fm', ratio: 3.5, index: 3, indexSus: 0.2, indexDecay: 0.7, gain: 0.2, env: { a: 0.001, d: 1.2, s: 0, r: 0.6 } },
  arp: { kind: 'osc', wave: 'pulse', duty: 0.125, gain: 0.12, env: { a: 0.002, d: 0.08, s: 0.2, r: 0.05 } },
  kit: { kind: 'kit', gain: 1 },
};
