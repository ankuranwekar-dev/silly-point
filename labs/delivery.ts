/**
 * Delivery lab: plays one scripted ball and freezes at a chosen moment, so screenshots are
 * deterministic and do not depend on wall-clock timing. Query parameters:
 *   mode=bat|bowl   bowler=<index in the opposition squad's bowlers>   seed=<n>   diff=club|firstClass|international
 *   press=ground|loft|defend|none   dir=N|NE|E|SE|S|SW|W|NW   err=<ticks early(-) / late(+) against the ideal swing>
 *   freeze=<seconds from the start of the ball>      (bat: stops the clock there)
 *   bowlTap=<-1..1 meter position at the tap>   marker=<x>,<y>   variation=<name>   (bowl mode)
 *   delay=<s>   extra seconds to run after the stop phase begins
 *   stop=<phase>   freezes at the first moment this phase begins (setup|runUp|stride|flight|aftermath|card)
 */
import { createAudio } from '../src/audio';
import type { Action, Dir8, Difficulty } from '../src/core';
import { createGame } from '../src/engine';
import type { ActionEvent, GameContext, InputState, Renderer, Scene } from '../src/engine';
import { DeliveryScene } from '../src/game/delivery';
import { buildBallRequest, defaultConfig } from '../src/modes/nets';
import { candidates } from '../src/modes/nets/config';
import { TUNING } from '../src/sim/physics';
import { getTeam } from '../src/data';

const q = new URLSearchParams(location.search);
const mode = q.get('mode') === 'bowl' ? 'bowl' : 'bat';
const diff = (q.get('diff') ?? 'firstClass') as Difficulty;
const press = q.get('press') ?? 'none';
const dir = (q.get('dir') ?? '') as NonNullable<Dir8> | '';
const err = Number(q.get('err') ?? '0');
const freeze = q.get('freeze') === null ? null : Number(q.get('freeze'));
const stop = q.get('stop');
const stopDelay = Number(q.get('delay') ?? '0');
const bowlTap = q.get('bowlTap') === null ? null : Number(q.get('bowlTap'));
const seed = Number(q.get('seed') ?? '5');
const speed = Number(q.get('speed') ?? { club: 0.6, firstClass: 0.7, international: 0.8 }[diff]);

const audio = createAudio();

class Lab implements Scene {
  name = 'lab';
  private inner: DeliveryScene;
  private injected = new Set<string>();
  private frozen = false;
  /** Fake wall clock: advances exactly one frame per simulated step, so fast-forwarding keeps event timing exact. */
  private clock = 1000;
  private started = false;
  touchLayout = { dpad: true, buttons: {} };

  constructor() {
    this.inner = new DeliveryScene({ audio, onBallDone: () => {}, onPause: () => {}, prompt: () => null, now: () => this.clock });
  }

  enter(ctx: GameContext): void {
    this.inner.enter(ctx);
    const cfg = defaultConfig(mode, diff);
    const list = candidates(cfg.opp, mode === 'bat' ? 'bowl' : 'bat');
    const pick = q.get('bowler');
    if (pick !== null && mode === 'bat') cfg.oppPlayer = list[Number(pick) % list.length]!.id;
    void getTeam;
    this.inner.beginBall(buildBallRequest(cfg, 1, seed, speed));
  }

  exit(): void { this.inner.exit(); }

  update(_dt: number, input: InputState): void {
    // Fast-forward: run every step up to the freeze point inside the first frame.
    for (let i = 0; i < 3000 && !this.frozen; i++) this.step(1 / 60, input);
  }

  private stopAt = -1;
  private sinceStop(t: number): number {
    if (this.stopAt < 0) this.stopAt = t;
    return t - this.stopAt;
  }

  private step(dt: number, input: InputState): void {
    const d = this.inner.currentDirector;
    if (!d) return;
    this.clock += dt * 1000;
    const events: ActionEvent[] = [];
    const now = this.clock;
    const inject = (key: string, ev: ActionEvent): void => {
      if (this.injected.has(key)) return;
      this.injected.add(key);
      events.push(ev);
    };
    if (!this.started) {
      this.started = true;
      if (dir) for (const a of dirKeys(dir)) inject('dir' + a, { action: a, down: true, timeMs: now });
    }
    if (mode === 'bat' && press !== 'none' && d.run) {
      const idealTick = d.run.arrivalTick - TUNING.swingTicks + err;
      const at = d.tl.releaseT + idealTick / 240 / speed;
      if (d.T + dt >= at) {
        const action: Action = press === 'loft' ? 'b' : press === 'defend' ? 'c' : 'a';
        inject('press', { action, down: true, timeMs: now - (d.T + dt - at) * 1000 });
      }
    }
    if (mode === 'bowl') {
      if (d.phase === 'setup' && d.T > 0.3) inject('start', { action: 'a', down: true, timeMs: now });
      if (bowlTap !== null && (d.phase === 'runUp' || d.phase === 'stride')) {
        const at = d.tl.landT + bowlTap * 0.62;
        if (d.T + dt >= at) inject('tap', { action: 'a', down: true, timeMs: now - (d.T + dt - at) * 1000 });
      }
    }
    const wrapped: InputState = {
      held: (a) => input.held(a), pressed: (a) => input.pressed(a), released: (a) => input.released(a), dir: () => input.dir(),
      events: () => events, device: input.device,
    };
    this.inner.update(dt, wrapped);
    if ((freeze !== null && d.T >= freeze) || (stop !== null && d.phase === stop && this.sinceStop(d.T) >= stopDelay) || d.phase === 'done') this.frozen = true;
    (window as unknown as { __lab: unknown }).__lab = { T: d.T, phase: d.phase, frozen: this.frozen };
  }

  render(r: Renderer, alpha: number): void { this.inner.render(r, alpha); }
}

function dirKeys(d: NonNullable<Dir8>): Action[] {
  const out: Action[] = [];
  if (d.includes('N')) out.push('up');
  if (d.includes('S')) out.push('down');
  if (d.includes('E')) out.push('right');
  if (d.includes('W')) out.push('left');
  return out;
}

const canvas = document.getElementById('screen') as HTMLCanvasElement;
const game = createGame(canvas, { scene: undefined });
game.scenes.push(new Lab());
game.start();
