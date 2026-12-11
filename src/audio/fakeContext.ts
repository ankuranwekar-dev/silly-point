/**
 * A stand-in AudioContext for tests. It does no audio; it is strict where real browsers
 * throw (non-finite values, negative times, exponential ramps to zero) so that mistakes
 * in the synth code show up under Node.
 */
const PARAM_NAMES = new Set([
  'gain', 'frequency', 'detune', 'Q', 'pan', 'threshold', 'knee', 'ratio', 'attack', 'release', 'playbackRate', 'delayTime',
]);

export class FakeParam {
  value: number;
  events = 0;
  constructor(value = 0) {
    this.value = value;
  }
  private check(v: number, t: number): void {
    if (!Number.isFinite(v)) throw new TypeError(`non-finite param value ${v}`);
    if (!Number.isFinite(t)) throw new TypeError(`non-finite param time ${t}`);
    if (t < 0) throw new RangeError(`negative param time ${t}`);
    this.events++;
  }
  setValueAtTime(v: number, t: number): this {
    this.check(v, t);
    this.value = v;
    return this;
  }
  linearRampToValueAtTime(v: number, t: number): this {
    this.check(v, t);
    this.value = v;
    return this;
  }
  exponentialRampToValueAtTime(v: number, t: number): this {
    this.check(v, t);
    if (Math.abs(v) < 1e-30) throw new RangeError(`exponential ramp to ${v}`);
    this.value = v;
    return this;
  }
  setTargetAtTime(v: number, t: number, tc: number): this {
    this.check(v, t);
    if (!(tc >= 0)) throw new RangeError(`bad time constant ${tc}`);
    return this;
  }
  cancelScheduledValues(t: number): this {
    this.check(0, t);
    return this;
  }
}

export class FakeContext {
  static instances: FakeContext[] = [];
  currentTime = 0;
  sampleRate = 44100;
  state: 'suspended' | 'running' = 'suspended';
  onstatechange: (() => void) | null = null;
  nodesCreated = 0;
  sourcesStarted = 0;
  destination: object;

  constructor(_opts?: unknown) {
    FakeContext.instances.push(this);
    this.destination = this.node('destination');
  }

  resume(): Promise<void> {
    this.state = 'running';
    this.onstatechange?.();
    return Promise.resolve();
  }

  private node(kind: string, extra: Record<string, unknown> = {}): object {
    this.nodesCreated++;
    const params = new Map<string, FakeParam>();
    const target: Record<string | symbol, unknown> = {
      kind,
      connect(dest: unknown) {
        if (!dest) throw new TypeError('connect to nothing');
        return dest;
      },
      disconnect() {},
      start: (when?: number, offset?: number) => {
        if (when !== undefined && (!Number.isFinite(when) || when < 0)) throw new RangeError(`bad start ${when}`);
        if (offset !== undefined && (!Number.isFinite(offset) || offset < 0)) throw new RangeError(`bad offset ${offset}`);
        this.sourcesStarted++;
      },
      stop(when?: number) {
        if (when !== undefined && (!Number.isFinite(when) || when < 0)) throw new RangeError(`bad stop ${when}`);
      },
      setPeriodicWave() {},
      getFloatTimeDomainData(a: Float32Array) {
        a.fill(0);
      },
      ...extra,
    };
    return new Proxy(target, {
      get(t, p) {
        if (p in t) return t[p];
        if (typeof p === 'string' && PARAM_NAMES.has(p)) {
          let param = params.get(p);
          if (!param) {
            param = new FakeParam(p === 'gain' ? 1 : 0);
            params.set(p, param);
          }
          return param;
        }
        return undefined;
      },
    });
  }

  createGain() { return this.node('gain'); }
  createOscillator() { return this.node('osc'); }
  createBiquadFilter() { return this.node('filter'); }
  createBufferSource() { return this.node('bufsrc'); }
  createStereoPanner() { return this.node('panner'); }
  createDynamicsCompressor() { return this.node('comp'); }
  createAnalyser() { return this.node('analyser'); }
  createConvolver() { return this.node('convolver'); }
  createPeriodicWave(real: ArrayLike<number>, imag: ArrayLike<number>) {
    for (const v of [...Array.from(real), ...Array.from(imag)]) if (!Number.isFinite(v)) throw new TypeError('non-finite wave');
    return {};
  }
  createBuffer(channels: number, length: number, rate: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate: rate, duration: length / rate, getChannelData: (c: number) => data[c]! };
  }
}
