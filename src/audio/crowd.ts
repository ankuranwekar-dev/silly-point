/**
 * The crowd: a continuous bed (murmur, chatter, sparse claps) whose density follows
 * `setCrowd`, plus one-off cues built from vowel-like formant filters on noise.
 */
import type { CrowdCue } from '../core';
import type { Rand, Synth } from './synth';
import { bedParams, clamp, clapTimes, poisson } from './dsp';

/** First two formants (Hz) of some vowels: how a crowd's "ooh" and "aah" get their colour. */
const VOWELS = {
  oo: [300, 870], oh: [570, 840], ah: [730, 1090], eh: [530, 1840], ee: [270, 2290],
} as const;
type Vowel = keyof typeof VOWELS;
const CHATTER_VOWELS: Vowel[] = ['oh', 'ah', 'eh', 'oo'];

/** Exhaustive by type: adding a CrowdCue without listing it here fails to compile. */
export const CROWD_CUE_SET: Record<CrowdCue, true> = {
  appeal: true, boundary: true, six: true, wicket: true, groan: true, cheer: true, applause: true, gasp: true,
};

interface Swell {
  t: number;
  dur: number;
  vol: number;
  from: Vowel;
  to: Vowel;
  /** Pitch change of the voiced layer over the swell, as a ratio (1.3 rises, 0.6 falls). */
  bend?: number;
  /** 0..1 amount of pitched voices mixed under the noise. */
  tonal?: number;
  shape: 'swell' | 'burst' | 'fall' | 'gasp';
  q?: number;
}

const TICK_MS = 100;
const AHEAD = 0.25;

export class Crowd {
  private level = -1;
  private bed: { gain: GainNode; lfoDepth: GainNode; nodes: AudioScheduledSourceNode[] } | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private scheduledTo = 0;

  constructor(private readonly s: Synth, private readonly bus: AudioNode, private readonly rand: Rand) {}

  get running(): boolean {
    return this.bed !== null;
  }

  /** Level 0..1; anything negative turns the bed off. */
  setLevel(level: number): void {
    if (!(level >= 0)) {
      this.stop();
      this.level = -1;
      return;
    }
    this.level = clamp(level, 0, 1);
    if (!this.bed) this.start();
    this.applyLevel();
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    const bed = this.bed;
    this.bed = null;
    if (!bed) return;
    const { ctx } = this.s;
    const now = ctx.currentTime;
    bed.gain.gain.cancelScheduledValues(now);
    bed.gain.gain.setTargetAtTime(0, now, 0.25);
    for (const n of bed.nodes) {
      try { n.stop(now + 1.5); } catch { /* already stopped */ }
    }
  }

  private start(): void {
    const { s } = this;
    const { ctx } = s;
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.bus);
    const nodes: AudioScheduledSourceNode[] = [];
    // Two bands of slow pink noise: a low rumble of bodies and an upper murmur of voices.
    for (const [type, f, q, level] of [['bandpass', 380, 0.7, 1], ['bandpass', 950, 0.9, 0.7], ['lowpass', 180, 0.5, 0.6]] as const) {
      const src = ctx.createBufferSource();
      src.buffer = s.pink;
      src.loop = true;
      src.start(now, this.rand() * (s.pink.duration - 0.1));
      const filt = ctx.createBiquadFilter();
      filt.type = type;
      filt.frequency.value = f;
      filt.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = level;
      src.connect(filt);
      filt.connect(g);
      g.connect(gain);
      nodes.push(src);
    }
    // A slow swaying of the whole bed, so it breathes.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.17;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0;
    lfo.connect(lfoDepth);
    lfoDepth.connect(gain.gain);
    lfo.start(now);
    nodes.push(lfo);
    this.bed = { gain, lfoDepth, nodes };
    this.scheduledTo = now;
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  private applyLevel(): void {
    if (!this.bed) return;
    const now = this.s.ctx.currentTime;
    const p = bedParams(this.level);
    this.bed.gain.gain.setTargetAtTime(p.murmur, now, 0.6);
    this.bed.lfoDepth.gain.setTargetAtTime(p.murmur * 0.22, now, 0.6);
  }

  private tick(): void {
    if (!this.bed) return;
    const now = this.s.ctx.currentTime;
    const until = now + AHEAD;
    const from = Math.max(this.scheduledTo, now);
    const dt = until - from;
    if (dt <= 0) return;
    this.scheduledTo = until;
    const p = bedParams(this.level);
    for (let i = poisson(p.chatterPerSec * dt, this.rand); i > 0; i--) {
      this.chatter(from + this.rand() * dt, p.chatterVol);
    }
    for (let i = poisson(p.clapPerSec * dt, this.rand); i > 0; i--) {
      this.clap(from + this.rand() * dt, p.clapVol * (0.5 + this.rand() * 0.8));
    }
  }

  /** A short voiced burst somewhere in the stand. */
  private chatter(t: number, vol: number): void {
    const v = CHATTER_VOWELS[Math.floor(this.rand() * CHATTER_VOWELS.length)]!;
    const w = CHATTER_VOWELS[Math.floor(this.rand() * CHATTER_VOWELS.length)]!;
    this.swell({ t, dur: 0.15 + this.rand() * 0.3, vol, from: v, to: w, shape: 'burst', q: 5, tonal: 0.3 + this.rand() * 0.3, bend: 0.9 + this.rand() * 0.25 }, this.rand() * 2 - 1);
  }

  clap(t: number, vol: number): void {
    const { s } = this;
    s.noiseHit({
      out: this.bus, t, dur: 0.03, vol,
      filter: { type: 'bandpass', f: 1400 + this.rand() * 2200, q: 1.1 },
    });
  }

  // ---- one-off cues ---------------------------------------------------------

  cue(name: CrowdCue, intensity = 1): void {
    const k = clamp(intensity, 0, 1.5);
    if (k <= 0) return;
    const now = this.s.ctx.currentTime + 0.02;
    const loud = 0.35 + 0.65 * k;
    const long = 0.75 + 0.25 * k;
    switch (name) {
      case 'appeal':
        this.swell({ t: now, dur: 1.3 * long, vol: 0.55 * loud, from: 'oo', to: 'oh', bend: 1.4, tonal: 0.7, shape: 'swell', q: 6 });
        break;
      case 'boundary':
        this.swell({ t: now, dur: 2.2 * long, vol: 0.9 * loud, from: 'ah', to: 'oh', tonal: 0.15, shape: 'burst', q: 3 });
        this.claps(now + 0.1, Math.round(18 * k), 1.6 * long, false, 0.18 * loud);
        break;
      case 'six':
        this.swell({ t: now, dur: 3.6 * long, vol: 1 * loud, from: 'ah', to: 'oh', tonal: 0.2, shape: 'burst', q: 3 });
        this.swell({ t: now + 0.25, dur: 1.4 * long, vol: 0.5 * loud, from: 'oh', to: 'ah', bend: 1.35, tonal: 0.7, shape: 'swell', q: 5 });
        this.claps(now + 0.1, Math.round(32 * k), 2.6 * long, false, 0.2 * loud);
        break;
      case 'wicket':
        this.swell({ t: now, dur: 4.2 * long, vol: 1.1 * loud, from: 'ah', to: 'oh', tonal: 0.2, shape: 'burst', q: 2.5 });
        this.swell({ t: now + 0.2, dur: 3 * long, vol: 0.6 * loud, from: 'eh', to: 'ah', bend: 1.2, tonal: 0.5, shape: 'burst', q: 4 });
        this.s.noiseHit({ out: this.bus, t: now, dur: 2.6 * long, vol: 0.5 * loud, src: 'pink', shape: 'bell', filter: { type: 'lowpass', f: 320 } });
        this.claps(now + 0.1, Math.round(36 * k), 3 * long, false, 0.2 * loud);
        break;
      case 'groan':
        this.swell({ t: now, dur: 1.6 * long, vol: 0.55 * loud, from: 'oh', to: 'oo', bend: 0.62, tonal: 0.7, shape: 'fall', q: 5 });
        break;
      case 'cheer':
        this.swell({ t: now, dur: 1.6 * long, vol: 0.65 * loud, from: 'ah', to: 'eh', tonal: 0.3, shape: 'burst', q: 3 });
        this.claps(now + 0.1, Math.round(8 * k), 1.2 * long, false, 0.15 * loud);
        break;
      case 'applause':
        this.claps(now, Math.round(70 * k), 2.8 * long, true, 0.2 * loud);
        break;
      case 'gasp':
        this.swell({ t: now, dur: 0.35, vol: 0.5 * loud, from: 'eh', to: 'ee', bend: 1.25, tonal: 0.2, shape: 'gasp', q: 4 });
        break;
    }
  }

  private claps(t: number, n: number, dur: number, swell: boolean, vol: number): void {
    for (const dt of clapTimes(n, dur, swell, this.rand)) this.clap(t + dt, vol * (0.5 + this.rand() * 0.7));
  }

  /** Noise (and optional pitched voices) through two vowel formants that glide from one vowel to another. */
  private swell(o: Swell, pan = 0): void {
    const { s, bus } = this;
    const { ctx } = s;
    const [a1, a2] = VOWELS[o.from];
    const [b1, b2] = VOWELS[o.to];
    const dur = Math.max(o.dur, 0.1);
    const out = ctx.createGain();
    const peak = Math.max(o.vol, 0.0002);
    const rise = o.shape === 'swell' ? dur * 0.75 : o.shape === 'gasp' ? 0.04 : Math.min(0.12, dur * 0.3);
    out.gain.setValueAtTime(0.0001, o.t);
    out.gain.linearRampToValueAtTime(peak, o.t + rise);
    if (o.shape === 'swell') {
      out.gain.linearRampToValueAtTime(peak * 0.8, o.t + dur * 0.9);
      out.gain.linearRampToValueAtTime(0.0001, o.t + dur);
    } else {
      out.gain.exponentialRampToValueAtTime(0.0001, o.t + dur);
    }
    let dest: AudioNode = out;
    if (ctx.createStereoPanner && pan !== 0) {
      const pn = ctx.createStereoPanner();
      pn.pan.value = clamp(pan, -1, 1);
      out.connect(pn);
      dest = pn;
    }
    dest.connect(bus);

    const input = ctx.createGain();
    const q = o.q ?? 4;
    [[a1, b1, 1], [a2, b2, 0.55]].forEach(([f0, f1, g]) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = q;
      bp.frequency.setValueAtTime(f0!, o.t);
      bp.frequency.exponentialRampToValueAtTime(f1!, o.t + dur);
      const gg = ctx.createGain();
      gg.gain.value = g!;
      input.connect(bp);
      bp.connect(gg);
      gg.connect(out);
    });
    const white = s.noiseSource('white', o.t, dur);
    const ng = ctx.createGain();
    ng.gain.value = 1;
    white.connect(ng);
    ng.connect(input);

    const tonal = o.tonal ?? 0;
    if (tonal > 0) {
      // A handful of detuned voices: the crowd as many throats, not one.
      for (let i = 0; i < 4; i++) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        const base = (130 + i * 17 + this.rand() * 25) * (o.shape === 'gasp' ? 1.6 : 1);
        osc.frequency.setValueAtTime(base, o.t);
        osc.frequency.exponentialRampToValueAtTime(base * (o.bend ?? 1), o.t + dur);
        const g = ctx.createGain();
        g.gain.value = tonal * 0.22;
        osc.connect(g);
        g.connect(input);
        osc.start(o.t);
        osc.stop(o.t + dur + 0.05);
      }
    }
  }
}
