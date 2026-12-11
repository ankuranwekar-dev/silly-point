/** `?debug` overlay: fps, frame time, scene, last input events, and a tuning-slider panel. */
import type { ActionEvent } from './input';

export interface TunableRange { min: number; max: number; step: number }
export interface Tunable { group: string; name: string; get(): number; set(v: number): void; range: TunableRange }

export interface Debug {
  readonly enabled: boolean;
  /** Always records (so modules can register unconditionally); only drawn when enabled. */
  registerTunable(group: string, name: string, get: () => number, set: (v: number) => void, range: TunableRange): void;
  tunables(): readonly Tunable[];
  frame(frameMs: number): void;
  setScene(name: string): void;
  logInput(e: ActionEvent): void;
  destroy(): void;
}

const MAX_LOG = 10;

export function createDebug(enabled: boolean, host: HTMLElement | null = typeof document !== 'undefined' ? document.body : null): Debug {
  const tunables: Tunable[] = [];
  const log: string[] = [];
  let scene = '-';
  let fps = 0;
  let frameMs = 0;
  let frames = 0;
  let acc = 0;
  let lastPaint = 0;
  let root: HTMLElement | null = null;
  let stats: HTMLElement | null = null;
  let panel: HTMLElement | null = null;

  const buildPanel = (): void => {
    if (!panel) return;
    panel.textContent = '';
    const groups = new Map<string, Tunable[]>();
    for (const t of tunables) {
      const l = groups.get(t.group) ?? [];
      l.push(t);
      groups.set(t.group, l);
    }
    for (const [g, list] of groups) {
      const det = document.createElement('details');
      const sum = document.createElement('summary');
      sum.textContent = g;
      det.appendChild(sum);
      for (const t of list) {
        const row = document.createElement('label');
        row.style.cssText = 'display:flex;gap:6px;align-items:center;margin:2px 0';
        const name = document.createElement('span');
        name.textContent = t.name;
        name.style.cssText = 'flex:0 0 90px';
        const input = document.createElement('input');
        input.type = 'range';
        input.min = String(t.range.min);
        input.max = String(t.range.max);
        input.step = String(t.range.step);
        input.value = String(t.get());
        const val = document.createElement('span');
        val.textContent = String(t.get());
        input.addEventListener('input', () => { t.set(Number(input.value)); val.textContent = input.value; });
        row.append(name, input, val);
        det.appendChild(row);
      }
      panel.appendChild(det);
    }
  };

  if (enabled && host) {
    root = document.createElement('div');
    root.style.cssText = 'position:fixed;left:4px;top:4px;z-index:50;font:11px monospace;color:#9f9;background:rgba(0,0,0,.6);padding:4px;max-width:260px;max-height:90vh;overflow:auto;touch-action:auto;user-select:none';
    stats = document.createElement('pre');
    stats.style.cssText = 'margin:0;pointer-events:none;white-space:pre';
    panel = document.createElement('div');
    panel.style.cssText = 'color:#fff;margin-top:4px';
    root.append(stats, panel);
    host.appendChild(root);
  }

  const paint = (): void => {
    if (!stats) return;
    stats.textContent = `${fps.toFixed(0)} fps  ${frameMs.toFixed(1)} ms\nscene: ${scene}\n${log.join('\n')}`;
  };

  return {
    enabled,
    registerTunable(group, name, get, set, range) {
      tunables.push({ group, name, get, set, range });
      buildPanel();
    },
    tunables: () => tunables,
    frame(ms) {
      frameMs = frameMs * 0.9 + ms * 0.1;
      frames++;
      acc += ms;
      lastPaint += ms;
      if (acc >= 500) { fps = (frames * 1000) / acc; frames = 0; acc = 0; }
      if (lastPaint >= 250) { lastPaint = 0; paint(); }
    },
    setScene(n) { scene = n; },
    logInput(e) {
      log.push(`${e.timeMs.toFixed(1).padStart(9)} ${e.down ? '+' : '-'}${e.action}`);
      if (log.length > MAX_LOG) log.shift();
    },
    destroy() { root?.remove(); },
  };
}
