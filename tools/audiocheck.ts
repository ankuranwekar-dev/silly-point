/**
 * Records the game's synthesized audio in headless Chromium and measures it, because
 * nobody can hear it here. Writes a WAV and a spectrogram PNG per clip to tools/out/audio/
 * and prints a level table (peak, RMS, clipping, share of energy below 150 Hz).
 *
 *   npx tsx tools/audiocheck.ts [baseUrl] [--only title,win] [--seconds 20]
 *
 * Needs the Vite dev server running (it imports /src/audio/index.ts in the page).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { encodePng } from './png';

const args = process.argv.slice(2);
const base = args.find((a) => a.startsWith('http')) ?? 'http://localhost:5173';
const only = args.includes('--only') ? args[args.indexOf('--only') + 1]!.split(',') : null;
const loopSeconds = args.includes('--seconds') ? Number(args[args.indexOf('--seconds') + 1]) : 20;
const OUT = 'tools/out/audio';
mkdirSync(OUT, { recursive: true });

interface Clip { name: string; ms: number; run: string }
const clips: Clip[] = [];
for (const [track, ms] of [['title', loopSeconds * 1000], ['menu', loopSeconds * 1000], ['prematch', 7500], ['inningsBreak', loopSeconds * 1000], ['worldCup', loopSeconds * 1000], ['win', 8000], ['loss', 8000], ['trophy', 12500]] as const) {
  clips.push({ name: `track-${track}`, ms, run: `a.playMusic('${track}')` });
}
clips.push({ name: 'sfx-all', ms: 0, run: 'SFX' });
clips.push({ name: 'crowd-cues', ms: 0, run: 'CROWD' });
clips.push({ name: 'crowd-bed-0', ms: 5000, run: 'a.setCrowd(0)' });
clips.push({ name: 'crowd-bed-1', ms: 5000, run: 'a.setCrowd(1)' });
const todo = clips.filter((c) => !only || only.some((o) => c.name.includes(o)));

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') console.error('page:', m.text()); });
page.on('pageerror', (e) => console.error('page error:', String(e)));
// tsx wraps functions with a __name helper that doesn't exist in the page.
await page.addInitScript('globalThis.__name = globalThis.__name || ((f) => f);');
await page.addInitScript(() => {
  const rec = { on: false, l: [] as Float32Array[], r: [] as Float32Array[], sr: 0 };
  (window as unknown as { __rec: typeof rec }).__rec = rec;
  const orig = AudioNode.prototype.connect as (this: AudioNode, d: AudioNode, ...rest: number[]) => AudioNode;
  // Rest args matter: connect(param, undefined, undefined) picks the wrong overload and throws.
  AudioNode.prototype.connect = function (this: AudioNode, dest: AudioNode, ...rest: number[]): AudioNode {
    const out = orig.call(this, dest, ...rest);
    const ctx = this.context as AudioContext & { __tap?: ScriptProcessorNode };
    if (dest instanceof AudioDestinationNode && !ctx.__tap) {
      const tap = ctx.createScriptProcessor(4096, 2, 2);
      tap.onaudioprocess = (e) => {
        if (!rec.on) return;
        rec.sr = ctx.sampleRate;
        rec.l.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        rec.r.push(new Float32Array(e.inputBuffer.getChannelData(1)));
      };
      ctx.__tap = tap;
      orig.call(tap, ctx.destination);
    }
    if (dest instanceof AudioDestinationNode) orig.call(this, ctx.__tap!);
    return out;
  } as typeof AudioNode.prototype.connect;
});
await page.goto(`${base}/labs/audio.html`, { waitUntil: 'networkidle' });
await page.evaluate(async () => {
  const m = await import(/* @vite-ignore */ '/src/audio/index.ts' as string);
  const a = m.createAudio();
  (window as unknown as { __a: unknown }).__a = a;
  await a.unlock();
});

interface Stats { name: string; peak: number; rmsDb: number; clipped: number; lowShare: number; seconds: number }
const rows: Stats[] = [];

for (const c of todo) {
  const b64 = await page.evaluate(async ({ run, ms }) => {
    const w = window as unknown as { __a: Record<string, (...x: unknown[]) => unknown>; __rec: { on: boolean; l: Float32Array[]; r: Float32Array[]; sr: number } };
    const a = w.__a;
    const wait = (t: number) => new Promise((r) => setTimeout(r, t));
    w.__rec.l = []; w.__rec.r = []; w.__rec.on = true;
    if (run === 'SFX') {
      const m = await import(/* @vite-ignore */ '/src/audio/index.ts' as string);
      for (const id of m.SFX_IDS) { a.sfx!(id); await wait(700); }
    } else if (run === 'CROWD') {
      const m = await import(/* @vite-ignore */ '/src/audio/index.ts' as string);
      for (const id of m.CROWD_CUES) { a.crowd!(id, 0.8); await wait(1800); }
    } else {
      new Function('a', run)(a);
      await wait(ms);
    }
    w.__rec.on = false;
    a.stopMusic!(50); a.setCrowd!(-1);
    await wait(400);
    const n = w.__rec.l.reduce((s, x) => s + x.length, 0);
    const pcm = new Int16Array(n * 2);
    let o = 0;
    for (let k = 0; k < w.__rec.l.length; k++) {
      const l = w.__rec.l[k]!, r = w.__rec.r[k]!;
      for (let i = 0; i < l.length; i++) { pcm[o++] = Math.max(-1, Math.min(1, l[i]!)) * 32767; pcm[o++] = Math.max(-1, Math.min(1, r[i]!)) * 32767; }
    }
    const peakRaw = Math.max(...w.__rec.l.map((x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)), 0);
    const bytes = new Uint8Array(pcm.buffer);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { data: btoa(s), sr: w.__rec.sr, peakRaw };
  }, { run: c.run, ms: c.ms });

  const pcm = new Int16Array(Buffer.from(b64.data, 'base64').buffer.slice(0));
  writeWav(`${OUT}/${c.name}.wav`, pcm, b64.sr);
  const mono = new Float32Array(pcm.length / 2);
  for (let i = 0; i < mono.length; i++) mono[i] = (pcm[2 * i]! + pcm[2 * i + 1]!) / 65534;
  let sum = 0, clipped = 0;
  for (const v of mono) { sum += v * v; if (Math.abs(v) >= 0.99) clipped++; }
  const spec = spectrogram(mono, b64.sr);
  writeFileSync(`${OUT}/${c.name}.png`, spec.png);
  rows.push({ name: c.name, peak: b64.peakRaw, rmsDb: 10 * Math.log10(sum / Math.max(1, mono.length) + 1e-12), clipped: clipped / Math.max(1, mono.length), lowShare: spec.lowShare, seconds: mono.length / b64.sr });
  console.info(`${c.name.padEnd(20)} peak ${b64.peakRaw.toFixed(2)}  rms ${rows.at(-1)!.rmsDb.toFixed(1)} dBFS  clipped ${(rows.at(-1)!.clipped * 100).toFixed(2)}%  <150Hz ${(spec.lowShare * 100).toFixed(0)}%  ${rows.at(-1)!.seconds.toFixed(1)}s`);
}
writeFileSync(`${OUT}/levels.json`, JSON.stringify(rows, null, 1));
await browser.close();

function writeWav(path: string, pcm: Int16Array, sr: number): void {
  const head = Buffer.alloc(44);
  const bytes = pcm.byteLength;
  head.write('RIFF', 0); head.writeUInt32LE(36 + bytes, 4); head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(sr, 24); head.writeUInt32LE(sr * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(bytes, 40);
  writeFileSync(path, Buffer.concat([head, Buffer.from(pcm.buffer, pcm.byteOffset, bytes)]));
}

function spectrogram(x: Float32Array, sr: number): { png: Buffer; lowShare: number } {
  const N = 4096;
  const cols = Math.min(900, Math.floor((x.length - N) / 512));
  const hop = Math.max(512, Math.floor((x.length - N) / Math.max(1, cols)));
  const rows = 200;
  const fLo = 40, fHi = 12000;
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  const data = new Uint8ClampedArray(Math.max(1, cols) * rows * 4);
  let low = 0, total = 0;
  const re = new Float32Array(N), im = new Float32Array(N);
  for (let c = 0; c < cols; c++) {
    for (let i = 0; i < N; i++) { re[i] = x[c * hop + i]! * win[i]!; im[i] = 0; }
    fft(re, im);
    const mag = new Float32Array(N / 2);
    for (let k = 1; k < N / 2; k++) {
      const p = re[k]! * re[k]! + im[k]! * im[k]!;
      mag[k] = p;
      const f = (k * sr) / N;
      total += p; if (f < 150) low += p;
    }
    for (let r = 0; r < rows; r++) {
      const f = fLo * Math.pow(fHi / fLo, 1 - r / (rows - 1));
      const k = (f * N) / sr;
      const k0 = Math.max(1, Math.floor(k)), k1 = Math.min(N / 2 - 1, Math.ceil(k * 1.03));
      let p = 0;
      for (let q = k0; q <= k1; q++) p = Math.max(p, mag[q]!);
      const db = 10 * Math.log10(p / (N * N / 16) + 1e-12);
      const t = Math.max(0, Math.min(1, (db + 90) / 80));
      const o = (r * cols + c) * 4;
      data[o] = 255 * Math.min(1, t * 1.6); data[o + 1] = 255 * Math.max(0, t * 1.6 - 0.6); data[o + 2] = 255 * (t < 0.4 ? t * 1.5 : Math.max(0, 1 - t)); data[o + 3] = 255;
    }
  }
  return { png: encodePng({ width: Math.max(1, cols), height: rows, data }), lowShare: total > 0 ? low / total : 0 };
}

function fft(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j]!, re[i]!]; [im[i], im[j]] = [im[j]!, im[i]!]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b]! * cr - im[b]! * ci, ti = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - tr; im[b] = im[a]! - ti;
        re[a] = re[a]! + tr; im[a] = im[a]! + ti;
        const ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
}
