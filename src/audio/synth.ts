/**
 * The sound-making toolbox: noise buffers, tones, noise hits, instrument notes and
 * the drum kit. Everything is built from oscillators, gains and filters at call time.
 */
import type { DrumName, FmInstrument, InstrumentDef, OscInstrument, StepFx } from './format';
import { FLOOR, adsrBreakpoints, clamp, pulseCoefficients } from './dsp';
import type { EnvPoint } from './dsp';

export type Rand = () => number;

export interface FilterSpec {
  type: BiquadFilterType;
  f: number;
  /** Frequency the filter glides to over the sound's length. */
  f1?: number;
  q?: number;
}

export interface ToneOpts {
  out: AudioNode;
  t: number;
  dur: number;
  vol: number;
  /** An oscillator type, or a number for a pulse wave of that duty. */
  wave?: OscillatorType | number;
  f0: number;
  /** End pitch of an exponential glide. */
  f1?: number;
  /** Seconds the glide takes (defaults to the whole sound). */
  sweep?: number;
  attack?: number;
  /** 'exp' dies away like a struck object; 'gate' holds, then releases. */
  shape?: 'exp' | 'gate';
  filter?: FilterSpec;
  /** FM: a sine modulator at ratio * f0 with this index (decaying to `fmEnd`). */
  fm?: { ratio: number; index: number; end?: number };
}

export interface NoiseOpts {
  out: AudioNode;
  t: number;
  dur: number;
  vol: number;
  src?: 'white' | 'pink' | 'metal';
  filter?: FilterSpec;
  filter2?: FilterSpec;
  attack?: number;
  /** 'exp' hit, 'bell' swell then fade, 'gate' flat then release. */
  shape?: 'exp' | 'bell' | 'gate';
}

const METAL_FREQS = [205.3, 304.4, 369.6, 522.7, 540, 812.1];

export class Synth {
  readonly white: AudioBuffer;
  readonly pink: AudioBuffer;
  readonly metal: AudioBuffer;
  private readonly waves = new Map<number, PeriodicWave>();

  constructor(readonly ctx: AudioContext, readonly rand: Rand) {
    this.white = this.noiseBuffer(2, 'white');
    this.pink = this.noiseBuffer(4, 'pink');
    this.metal = this.metalBuffer(1);
  }

  get now(): number {
    return this.ctx.currentTime;
  }

  // ---- buffers --------------------------------------------------------------

  private noiseBuffer(seconds: number, kind: 'white' | 'pink'): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(rate * seconds), rate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = this.rand() * 2 - 1;
      if (kind === 'white') {
        d[i] = w;
      } else {
        // Paul Kellet's economy pink filter.
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }
    return buf;
  }

  /** Inharmonic square waves summed: the shimmer of a cymbal or a hat. */
  private metalBuffer(seconds: number): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(rate * seconds), rate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      let sum = 0;
      for (const f of METAL_FREQS) sum += Math.sin((2 * Math.PI * f * 4.1 * i) / rate) >= 0 ? 1 : -1;
      d[i] = sum / METAL_FREQS.length;
    }
    return buf;
  }

  pulseWave(duty: number): PeriodicWave {
    const key = Math.round(clamp(duty, 0.05, 0.5) * 100);
    let w = this.waves.get(key);
    if (!w) {
      const { real, imag } = pulseCoefficients(key / 100, 48);
      w = this.ctx.createPeriodicWave(real, imag);
      this.waves.set(key, w);
    }
    return w;
  }

  // ---- primitives -----------------------------------------------------------

  /** A looping noise source started at a random point so repeats do not sound the same. */
  noiseSource(kind: 'white' | 'pink' | 'metal', t: number, dur: number): AudioBufferSourceNode {
    const buf = kind === 'white' ? this.white : kind === 'pink' ? this.pink : this.metal;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.start(t, this.rand() * Math.max(0, buf.duration - 0.05));
    src.stop(t + dur + 0.05);
    return src;
  }

  private makeFilter(spec: FilterSpec, t: number, dur: number): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = spec.type;
    f.Q.value = spec.q ?? 0.8;
    f.frequency.setValueAtTime(clamp(spec.f, 20, 20000), t);
    if (spec.f1 !== undefined) f.frequency.exponentialRampToValueAtTime(clamp(spec.f1, 20, 20000), t + Math.max(dur, 0.01));
    return f;
  }

  /** Shapes a gain param: peak `vol`, then the chosen decay. */
  private shapeGain(p: AudioParam, t: number, dur: number, vol: number, attack: number, shape: 'exp' | 'bell' | 'gate'): void {
    const v = Math.max(vol, FLOOR);
    const a = Math.min(Math.max(attack, 0.0005), dur * 0.8);
    p.setValueAtTime(FLOOR, t);
    if (shape === 'bell') {
      const peak = t + Math.max(dur * 0.35, a);
      p.linearRampToValueAtTime(v, peak);
      p.exponentialRampToValueAtTime(FLOOR, t + dur);
    } else if (shape === 'gate') {
      p.linearRampToValueAtTime(v, t + a);
      const rel = Math.min(0.04, dur * 0.4);
      p.setValueAtTime(v, t + dur - rel);
      p.linearRampToValueAtTime(0, t + dur);
    } else {
      p.linearRampToValueAtTime(v, t + a);
      p.exponentialRampToValueAtTime(FLOOR, t + dur);
    }
  }

  tone(o: ToneOpts): void {
    const { ctx } = this;
    const dur = Math.max(o.dur, 0.01);
    const osc = ctx.createOscillator();
    this.setWave(osc, o.wave ?? 'sine');
    osc.frequency.setValueAtTime(o.f0, o.t);
    if (o.f1 !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(o.f1, 1), o.t + Math.max(o.sweep ?? dur, 0.005));
    const amp = ctx.createGain();
    this.shapeGain(amp.gain, o.t, dur, o.vol, o.attack ?? 0.002, o.shape ?? 'exp');
    let head: AudioNode = osc;
    if (o.fm) {
      const mod = ctx.createOscillator();
      mod.frequency.setValueAtTime(o.f0 * o.fm.ratio, o.t);
      if (o.f1 !== undefined) mod.frequency.exponentialRampToValueAtTime(Math.max(o.f1 * o.fm.ratio, 1), o.t + Math.max(o.sweep ?? dur, 0.005));
      const depth = ctx.createGain();
      const start = o.fm.index * o.f0 * o.fm.ratio;
      depth.gain.setValueAtTime(start, o.t);
      depth.gain.linearRampToValueAtTime(Math.max((o.fm.end ?? 0.1) * o.f0 * o.fm.ratio, 0), o.t + dur);
      mod.connect(depth);
      depth.connect(osc.frequency);
      mod.start(o.t);
      mod.stop(o.t + dur + 0.05);
    }
    if (o.filter) {
      const f = this.makeFilter(o.filter, o.t, dur);
      head.connect(f);
      head = f;
    }
    head.connect(amp);
    amp.connect(o.out);
    osc.start(o.t);
    osc.stop(o.t + dur + 0.05);
  }

  noiseHit(o: NoiseOpts): void {
    const { ctx } = this;
    const dur = Math.max(o.dur, 0.01);
    const src = this.noiseSource(o.src ?? 'white', o.t, dur);
    let head: AudioNode = src;
    for (const spec of [o.filter, o.filter2]) {
      if (!spec) continue;
      const f = this.makeFilter(spec, o.t, dur);
      head.connect(f);
      head = f;
    }
    const amp = ctx.createGain();
    this.shapeGain(amp.gain, o.t, dur, o.vol, o.attack ?? 0.001, o.shape ?? 'exp');
    head.connect(amp);
    amp.connect(o.out);
  }

  private setWave(osc: OscillatorNode, wave: OscillatorType | number): void {
    if (typeof wave === 'number') osc.setPeriodicWave(this.pulseWave(wave));
    else osc.type = wave;
  }

  // ---- music notes ----------------------------------------------------------

  /** Plays one note of an instrument patch. `freq` is the pitch in Hz. */
  playNote(def: InstrumentDef, out: AudioNode, o: { t: number; freq: number; dur: number; vol: number; fx?: StepFx; slideFrom?: number }): void {
    if (def.kind === 'kit') return;
    const { ctx } = this;
    const gate = Math.max(o.fx === 'staccato' ? o.dur * 0.5 : o.dur, 0.03);
    const pts = adsrBreakpoints(def.env, gate);
    const total = pts[pts.length - 1]!.t;
    const end = o.t + total + 0.03;
    const freq = o.freq * Math.pow(2, def.octave ?? 0);
    const amp = ctx.createGain();
    this.applyEnv(amp.gain, o.t, pts, def.gain * o.vol);
    amp.connect(out);

    let sink: AudioNode = amp;
    if (def.kind === 'osc' && def.filter) {
      const f = ctx.createBiquadFilter();
      f.type = def.filter.type;
      f.frequency.value = def.filter.freq;
      f.Q.value = def.filter.q ?? 0.7;
      f.connect(amp);
      sink = f;
    }

    // One shared vibrato LFO feeds every oscillator's detune (in cents).
    const vib = o.fx === 'vibrato' ? { rate: 6, depth: 28, delay: 0.02 } : def.kind === 'osc' ? def.vibrato : undefined;
    let lfoGain: GainNode | null = null;
    if (vib) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = vib.rate;
      lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(0, o.t);
      lfoGain.gain.setValueAtTime(0, o.t + vib.delay);
      lfoGain.gain.linearRampToValueAtTime(vib.depth, o.t + vib.delay + 0.15);
      lfo.connect(lfoGain);
      lfo.start(o.t);
      lfo.stop(end);
    }

    const pitch = (p: AudioParam, mult: number): void => this.pitchPath(p, o.t, freq * mult, gate, o.fx, o.slideFrom === undefined ? undefined : o.slideFrom * Math.pow(2, def.octave ?? 0) * mult);

    if (def.kind === 'osc') {
      this.playOsc(def, sink, o.t, end, lfoGain, pitch);
    } else {
      this.playFm(def, sink, o.t, end, freq, lfoGain, pitch);
    }
  }

  private playOsc(def: OscInstrument, sink: AudioNode, t: number, end: number, lfoGain: GainNode | null, pitch: (p: AudioParam, mult: number) => void): void {
    const { ctx } = this;
    const count = def.unison?.count ?? 1;
    const share = ctx.createGain();
    share.gain.value = 1 / Math.sqrt(count);
    share.connect(sink);
    for (let u = 0; u < count; u++) {
      const osc = ctx.createOscillator();
      if (def.wave === 'pulse') osc.setPeriodicWave(this.pulseWave(def.duty ?? 0.25));
      else osc.type = def.wave === 'saw' ? 'sawtooth' : def.wave;
      pitch(osc.frequency, 1);
      osc.detune.value = count > 1 ? (u - (count - 1) / 2) * (def.unison?.cents ?? 8) : 0;
      lfoGain?.connect(osc.detune);
      osc.connect(share);
      osc.start(t);
      osc.stop(end);
    }
  }

  private playFm(def: FmInstrument, sink: AudioNode, t: number, end: number, freq: number, lfoGain: GainNode | null, pitch: (p: AudioParam, mult: number) => void): void {
    const { ctx } = this;
    const carrier = ctx.createOscillator();
    pitch(carrier.frequency, 1);
    lfoGain?.connect(carrier.detune);
    const mod = ctx.createOscillator();
    pitch(mod.frequency, def.ratio);
    const dev = ctx.createGain();
    const peak = def.index * freq * def.ratio;
    const atk = def.indexAtk ?? 0;
    const settled = peak * def.indexSus;
    if (atk > 0) {
      dev.gain.setValueAtTime(peak * 0.3, t);
      dev.gain.linearRampToValueAtTime(peak, t + atk);
    } else {
      dev.gain.setValueAtTime(peak, t);
    }
    dev.gain.linearRampToValueAtTime(settled, t + atk + Math.max(def.indexDecay, 0.01));
    mod.connect(dev);
    dev.connect(carrier.frequency);
    carrier.connect(sink);
    if (def.sub) {
      const sub = ctx.createOscillator();
      pitch(sub.frequency, 0.5);
      const g = ctx.createGain();
      g.gain.value = def.sub;
      sub.connect(g);
      g.connect(sink);
      sub.start(t);
      sub.stop(end);
    }
    carrier.start(t);
    mod.start(t);
    carrier.stop(end);
    mod.stop(end);
  }

  /** Pitch automation: plain, slid in from the previous note, dived or risen. */
  private pitchPath(p: AudioParam, t: number, f: number, gate: number, fx: StepFx | undefined, slideFrom: number | undefined): void {
    if (fx === 'slide' && slideFrom !== undefined && slideFrom > 0) {
      p.setValueAtTime(slideFrom, t);
      p.exponentialRampToValueAtTime(f, t + Math.min(0.09, gate * 0.7));
    } else if (fx === 'dive') {
      p.setValueAtTime(f, t);
      p.exponentialRampToValueAtTime(Math.max(f * 0.5, 20), t + gate);
    } else if (fx === 'rise') {
      p.setValueAtTime(f * 0.6, t);
      p.exponentialRampToValueAtTime(f, t + Math.min(0.07, gate * 0.7));
    } else {
      p.setValueAtTime(f, t);
    }
  }

  applyEnv(p: AudioParam, t: number, pts: EnvPoint[], peak: number): void {
    p.setValueAtTime(pts[0]!.v * peak, t);
    for (let i = 1; i < pts.length; i++) p.linearRampToValueAtTime(pts[i]!.v * peak, t + pts[i]!.t);
  }

  // ---- drums ----------------------------------------------------------------

  playDrum(name: DrumName, out: AudioNode, t: number, vol: number): void {
    const v = vol;
    switch (name) {
      case 'kick':
        this.tone({ out, t, dur: 0.3, vol: 0.95 * v, f0: 165, f1: 46, sweep: 0.11, attack: 0.001 });
        this.noiseHit({ out, t, dur: 0.012, vol: 0.3 * v, filter: { type: 'highpass', f: 1800 } });
        break;
      case 'snare':
        this.noiseHit({ out, t, dur: 0.17, vol: 0.55 * v, filter: { type: 'bandpass', f: 2600, q: 0.6 }, filter2: { type: 'highpass', f: 1000 } });
        this.tone({ out, t, dur: 0.1, vol: 0.45 * v, wave: 'triangle', f0: 200, f1: 125, sweep: 0.08 });
        break;
      case 'hatC':
        this.noiseHit({ out, t, dur: 0.05, vol: 0.28 * v, src: 'metal', filter: { type: 'highpass', f: 7000 } });
        break;
      case 'hatO':
        this.noiseHit({ out, t, dur: 0.3, vol: 0.26 * v, src: 'metal', filter: { type: 'highpass', f: 6500 } });
        break;
      case 'tom1':
      case 'tom2':
      case 'tom3': {
        const f = name === 'tom1' ? 230 : name === 'tom2' ? 165 : 115;
        this.tone({ out, t, dur: 0.32, vol: 0.8 * v, f0: f, f1: f * 0.6, sweep: 0.18, attack: 0.001 });
        this.noiseHit({ out, t, dur: 0.015, vol: 0.2 * v, filter: { type: 'highpass', f: 1500 } });
        break;
      }
      case 'crash':
        this.noiseHit({ out, t, dur: 1.4, vol: 0.3 * v, filter: { type: 'highpass', f: 4500 }, attack: 0.002 });
        this.noiseHit({ out, t, dur: 1.1, vol: 0.2 * v, src: 'metal', filter: { type: 'highpass', f: 5500 } });
        break;
      case 'clap':
        for (let i = 0; i < 3; i++) this.noiseHit({ out, t: t + i * 0.011, dur: 0.02, vol: 0.45 * v, filter: { type: 'bandpass', f: 1400, q: 1.2 } });
        this.noiseHit({ out, t: t + 0.033, dur: 0.14, vol: 0.4 * v, filter: { type: 'bandpass', f: 1300, q: 1 } });
        break;
    }
  }

  // ---- misc -----------------------------------------------------------------

  /** A generated room: decaying stereo noise, for a stadium-sized tail. */
  impulse(seconds: number, decay: number): AudioBuffer {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (this.rand() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
}
