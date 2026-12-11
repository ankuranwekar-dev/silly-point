/**
 * Input lab: open on a phone. Shows held/pressed actions with timestamps, the D-pad
 * direction, scale and gutters, all three fonts, and a transition demo.
 * Hold the D-pad with one thumb and tap A/B/C with the other: "MULTI" lights up.
 */
import { createGame } from '../src/engine';
import type { ActionEvent, GameContext, Renderer, Scene, TouchLayout, TransitionKind } from '../src/engine';
import { SCREEN_H, SCREEN_W } from '../src/core/constants';
import type { Action, Dir8 } from '../src/core/types';

const ACTIONS: Action[] = ['up', 'down', 'left', 'right', 'a', 'b', 'c', 'run', 'back', 'pause', 'replay'];

const LAYOUTS: Array<{ name: string; layout: TouchLayout }> = [
  { name: 'all', layout: { dpad: true, buttons: { a: 'A', b: 'B', c: 'C', run: 'RUN', back: 'BACK', pause: 'II' } } },
  { name: 'bowling', layout: { dpad: true, buttons: { a: 'BOWL', b: 'TYPE', c: 'SIDE', back: 'BACK', pause: 'II' } } },
  { name: 'batting', layout: { dpad: true, buttons: { a: 'GROUND', b: 'LOFT', c: 'DEFEND', run: 'RUN', back: 'BACK', pause: 'II' } } },
  { name: 'menu', layout: { dpad: true, buttons: { a: 'OK', back: 'BACK' } } },
  { name: 'buttons only', layout: { dpad: false, buttons: { a: 'TAP', pause: 'II' } } },
];

const ARROW: Record<NonNullable<Dir8>, string> = {
  N: '↑', NE: 'NE', E: '→', SE: 'SE', S: '↓', SW: 'SW', W: '←', NW: 'NW',
};

class CardScene implements Scene {
  name = 'card';
  private ctx!: GameContext;
  constructor(private colour: string, private title: string) {}
  enter(ctx: GameContext): void { this.ctx = ctx; }
  exit(): void {}
  update(_dt: number, input: GameContext['input']): void {
    if (input.pressed('a') || input.pressed('back')) this.ctx.scenes.pop(this.kind);
  }
  kind: TransitionKind = 'fade';
  render(r: Renderer): void {
    r.clear(this.colour);
    r.text(this.title, SCREEN_W / 2, 80, { font: 'big', align: 'center', shadow: true });
    r.text('press A / BACK to return', SCREEN_W / 2, 120, { align: 'center', shadow: true });
  }
}

class LabScene implements Scene {
  name = 'lab';
  touchLayout = LAYOUTS[0]!.layout;
  private ctx!: GameContext;
  private log: string[] = [];
  private lastPressed: Array<{ a: Action; t: number }> = [];
  private t = 0;
  private x = 0;
  private prevX = 0;
  private off: (() => void) | null = null;

  enter(ctx: GameContext): void {
    this.ctx = ctx;
    this.off = ctx.input.onEvent((e: ActionEvent) => {
      this.log.push(`${e.timeMs.toFixed(1)} ${e.down ? '+' : '-'}${e.action}`);
      if (this.log.length > 6) this.log.shift();
      if (e.down) {
        this.lastPressed.push({ a: e.action, t: e.timeMs });
        if (this.lastPressed.length > 4) this.lastPressed.shift();
      }
    });
  }
  exit(): void { this.off?.(); }
  setLayout(l: TouchLayout): void { this.touchLayout = l; this.ctx.setTouchLayout(l); }
  update(dt: number): void {
    this.t += dt;
    this.prevX = this.x;
    this.x = (this.x + 90 * dt) % (SCREEN_W - 8);
  }

  render(r: Renderer, alpha: number): void {
    const { input, layout } = this.ctx;
    r.clear('#101830');
    // Test pattern: bars, checker corners and a 1 px frame prove whole-pixel scaling.
    const bars = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];
    bars.forEach((c, i) => r.rect(Math.round((i * SCREEN_W) / 7), 0, Math.ceil(SCREEN_W / 7), 8, c));
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      if ((x + y) % 2 === 0) { r.rect(x, SCREEN_H - 8 + y, 1, 1, '#fff'); r.rect(SCREEN_W - 8 + x, SCREEN_H - 8 + y, 1, 1, '#fff'); }
    }
    r.rect(0, 0, SCREEN_W, SCREEN_H, null, '#ffffff');
    // Interpolated marker: smooth only if alpha is honoured.
    r.rect(Math.round(this.prevX + (this.x - this.prevX) * alpha), 10, 6, 6, '#f2c230');

    r.text('INPUT LAB', 8, 14, { font: 'big', shadow: true });

    const held = ACTIONS.filter((a) => input.held(a));
    r.text(`HELD: ${held.join(' ') || '-'}`, 8, 34, { colour: '#8f8', shadow: true });
    const n = held.length;
    r.text(n >= 2 ? `MULTI x${n}` : '        ', 8, 44, { colour: '#f2c230', shadow: true });
    r.text(`DEVICE: ${input.device}`, 100, 44, { shadow: true });
    const dir = input.dir();
    r.rect(300, 28, 40, 40, '#1c2650', '#8f9bd0');
    r.text(dir ? ARROW[dir] : '.', 320, 38, { font: 'big', align: 'center', shadow: true });
    r.text(`DIR ${dir ?? 'none'}`, 320, 70, { align: 'center', shadow: true });

    r.text('PRESSED (event ms):', 8, 60, { shadow: true });
    this.lastPressed.forEach((p, i) => r.text(`${p.a} @ ${p.t.toFixed(1)}`, 8, 70 + i * 9, { colour: '#ff8', shadow: true }));
    r.text('LOG:', 150, 60, { shadow: true });
    this.log.forEach((l, i) => r.text(l, 150, 70 + i * 9, { colour: '#ccc', shadow: true }));

    const g = layout;
    r.text(`scale ${g.scale.toFixed(2)}x  dpr ${g.dpr}  ${g.deviceWidth}x${g.deviceHeight}px`, 8, 126, { colour: '#8ff', shadow: true });
    const f = (n2: number): string => n2.toFixed(0);
    r.text(`gutters css L${f(g.gutters.left)} R${f(g.gutters.right)} T${f(g.gutters.top)} B${f(g.gutters.bottom)}  touch:${this.ctx.touchVisible ? 'on' : 'off'}`, 8, 136, { colour: '#8ff', shadow: true });

    r.text('small: The quick brown fox 0123456789 •×°←→', 8, 152, { shadow: true });
    r.text('BIG: SILLY POINT 4 6!', 8, 164, { font: 'big', shadow: true });
    r.text('152-3  12.4', 8, 182, { font: 'score', colour: '#f2c230', shadow: true });
    r.text(`t=${this.t.toFixed(1)}`, SCREEN_W - 8, 200, { align: 'right', colour: '#aaa' });
  }
}

const canvas = document.getElementById('screen') as HTMLCanvasElement;
const lab = new LabScene();
const game = createGame(canvas, { scene: lab });
game.start();

let layoutIdx = 0;
const byId = (id: string): HTMLElement => document.getElementById(id)!;
byId('toggle').addEventListener('click', () => { byId('bar').classList.toggle('open'); });
byId('layout').addEventListener('click', () => {
  layoutIdx = (layoutIdx + 1) % LAYOUTS.length;
  lab.setLayout(LAYOUTS[layoutIdx]!.layout);
});
const demo = (id: string, kind: TransitionKind, colour: string): void => {
  byId(id).addEventListener('click', () => {
    const card = new CardScene(colour, `${kind.toUpperCase()} DEMO`);
    card.kind = kind;
    game.scenes.push(card, kind);
  });
};
demo('fade', 'fade', '#802040');
demo('wipe', 'wipe', '#206040');
demo('slats', 'slats', '#204080');
byId('crt').addEventListener('click', () => { game.settings.update({ crt: !game.settings.get().crt }); });
