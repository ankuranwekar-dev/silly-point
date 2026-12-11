/**
 * The delivery view as a scene: the shared core that Nets (and later the match flow) plays balls
 * through. Give it a BallRequest with `beginBall`; it plays that ball, then calls `onBallDone`.
 * All decisions live in BallDirector; this file only draws and wires sound.
 */
import { PALETTE, prop } from '../../art';
import type { AudioApi, Dir8 } from '../../core';
import { DIFFICULTY, HALF_PITCH, SCREEN_H, SCREEN_W, legSign, offSign } from '../../core';
import type { GameContext, InputState, Renderer, Scene, TouchLayout } from '../../engine';
import { project } from './camera';
import { BallDirector } from './director';
import type { DirectorHooks } from './director';
import { drawBall, drawFigure, drawStumps, frameAt, frameFromProgress, cachedLook } from './figures';
import {
  drawCommentary, drawLastBall, drawMeter, drawPrompt, drawResultCard, drawSpeedGun, bar,
} from './hud';
import { timingText } from './outcome';
import { drawScenery } from './scenery';
import { keeperPose, slipsOf } from './stage';
import { FLOW, SPRITES, STAGE, registerDeliveryTunables } from './tuning';
import type { BallDone, BallRequest } from './types';

export interface DeliveryHost {
  audio: AudioApi;
  onBallDone(done: BallDone): void;
  onPause(): void;
  /** Drawn last, over everything (the Nets tally, for example). */
  overlay?(r: Renderer): void;
  /** Wall clock for event timestamps; defaults to performance.now. Labs replace it to fast-forward deterministically. */
  now?(): number;
  /** Hint line shown at the foot of the picture; null hides it. */
  prompt?(phase: BallDirector['phase'], human: 'bat' | 'bowl'): string | null;
}

export const BAT_TOUCH: TouchLayout = { dpad: true, buttons: { a: 'GROUND', b: 'LOFT', c: 'DEFEND', pause: 'II' } };
export const BOWL_TOUCH: TouchLayout = { dpad: true, buttons: { a: 'BOWL', b: 'TYPE', c: 'SIDE', pause: 'II' } };

export class DeliveryScene implements Scene {
  name = 'delivery';
  touchLayout: TouchLayout = BAT_TOUCH;
  private ctx!: GameContext;
  private director: BallDirector | null = null;
  private lastCaption = '';
  private lastTiming = '';
  private excitement = 0;
  private time = 0;
  private recentLines: string[] = [];
  private seed = 1;

  constructor(private host: DeliveryHost) {}

  enter(ctx: GameContext): void {
    this.ctx = ctx;
    registerDeliveryTunables(ctx.debug);
    ctx.setTouchLayout(this.touchLayout);
  }

  exit(): void {
    this.host.audio.setCrowd(-1);
  }

  resume(): void {
    this.director?.resumed(this.ctx.input);
    this.ctx.setTouchLayout(this.touchLayout);
  }

  /** Start the next ball. The previous one's caption stays up until this ball has its own. */
  beginBall(req: BallRequest): void {
    this.touchLayout = req.human === 'bat' ? BAT_TOUCH : BOWL_TOUCH;
    this.ctx?.setTouchLayout(this.touchLayout);
    this.seed = req.seed;
    const d = new BallDirector(req, this.hooks());
    d.markStart();
    d.resumed(this.ctx.input);
    this.director = d;
    this.host.audio.setCrowd(0.3 + 0.2 * this.excitement);
  }

  /** The caption and timing text to show as "last ball" until the next result replaces them. */
  setLastBall(caption: string, timing: string): void {
    this.lastCaption = caption;
    this.lastTiming = timing;
  }

  /** For labs and tests that need to look at (or script) the ball in progress. */
  get currentDirector(): BallDirector | null {
    return this.director;
  }

  get phase(): BallDirector['phase'] | 'idle' {
    return this.director?.phase ?? 'idle';
  }

  private hooks(): DirectorHooks {
    return {
      sfx: (c) => this.host.audio.sfx(c.sfx, c.pitch === undefined ? undefined : { pitch: c.pitch }),
      crowd: (e) => { this.host.audio.crowd(e.cue, e.intensity); this.excitement = Math.min(1, this.excitement + e.intensity * 0.4); },
      haptic: (ms) => this.ctx.haptics.pulse(ms),
      onPause: () => this.host.onPause(),
      onDone: (done) => {
        this.lastCaption = done.report.caption;
        this.lastTiming = timingText(done.report.timingMs);
        this.host.onBallDone(done);
      },
      recentLines: this.recentLines,
      now: () => (this.host.now ? this.host.now() : performance.now()),
    };
  }

  update(dt: number, input: InputState): void {
    this.time += dt;
    this.excitement = Math.max(0, this.excitement - dt * 0.12);
    this.director?.update(dt, input);
    if (!this.director && input.pressed('pause')) this.host.onPause();
  }

  // ─── Drawing ───────────────────────────────────────────────────────────────

  render(r: Renderer, _alpha?: number): void {
    const d = this.director;
    const ground = d?.req.ground;
    drawScenery(r, {
      grass: ground?.grass ?? '#3f8f3a',
      crowdColours: ground?.crowd.colours ?? [],
      time: this.time,
      excitement: this.excitement,
      floodlit: d?.req.conditions.light === 'floodlights',
      seed: this.seed,
    });
    if (!d) { this.host.overlay?.(r); return; }

    if (d.phase === 'card') {
      drawResultCard(
        r, d.report!, d.T - d.cardStart,
        DIFFICULTY[d.req.difficulty].timingGoodMs, DIFFICULTY[d.req.difficulty].timingPerfectMs,
      );
      this.drawCommentaryBar(r, d);
      this.host.overlay?.(r);
      return;
    }

    this.drawMarker(r, d);
    this.drawWorld(r, d);
    this.drawHud(r, d);
    this.host.overlay?.(r);
  }

  private drawMarker(r: Renderer, d: BallDirector): void {
    const m = d.ballMarker;
    if (!m) return;
    const show = d.req.human === 'bowl' ? d.phase === 'setup' || d.phase === 'runUp' || d.phase === 'stride' || d.phase === 'flight' : d.markerVisible();
    if (!show) return;
    const p = project(m.x, m.y, 0);
    const s = Math.max(5, Math.round(p.scale * 0.34));
    const pulse = Math.floor(this.time * 6) % 2 === 0;
    const col = d.req.human === 'bowl' ? PALETTE.yellow : PALETTE.pink;
    const x = Math.round(p.sx);
    const y = Math.round(p.sy);
    const h = Math.max(2, Math.round(s * 0.45));
    // A flat ring on the ground (squashed by the perspective) with a cross in it.
    for (let a = 0; a < 16; a++) {
      const th = (a / 16) * Math.PI * 2;
      r.rect(Math.round(x + Math.cos(th) * s), Math.round(y + Math.sin(th) * h), 1, 1, a % 2 === 0 || pulse ? col : PALETTE.ink);
    }
    r.rect(x - 1, y, 3, 1, col);
    r.rect(x, y - 1, 1, 3, col);
  }

  private drawWorld(r: Renderer, d: BallDirector): void {
    const req = d.req;
    const run = d.run;
    const ents: Array<{ y: number; draw: () => void }> = [];
    const batLook = cachedLook(req.striker, req.batKit, 'batter');
    const nsLook = cachedLook(req.nonStriker, req.batKit, 'batter');
    const keepLook = cachedLook(req.keeper, req.fieldKit, 'keeper');
    const umpLook = cachedLook(req.keeper, req.fieldKit, 'umpire');
    const bowlLook = cachedLook(req.bowler, req.fieldKit, 'bowler');
    const sinceRes = d.sinceResult();
    const legs = legSign(req.striker.bats);

    // Stumps: the batter's end may be broken.
    const hit = d.stumpHit;
    ents.push({ y: HALF_PITCH, draw: () => {
      if (hit) {
        const f = Math.min(hit.kind === 'cartwheel' ? 7 : 5, Math.floor((d.T - hit.t) * 12));
        drawStumps(r, HALF_PITCH, hit.kind, f);
      } else drawStumps(r, HALF_PITCH);
    } });
    ents.push({ y: -HALF_PITCH, draw: () => drawStumps(r, -HALF_PITCH) });

    // Batter.
    const bp = d.batterPose();
    ents.push({ y: STAGE.batterY, draw: () => drawFigure(r, {
      role: 'batter', anim: bp.anim, frame: bp.frame, look: batLook, x: legs * STAGE.batterX, y: STAGE.batterY,
      heightM: SPRITES.batterM, flip: req.striker.bats === 'L',
    }) });

    // Keeper and slips.
    const kp = keeperPose(run, req);
    ents.push({ y: kp.y, draw: () => drawFigure(r, {
      role: 'keeper', anim: kp.anim, frame: kp.progress < 0 ? frameAt('keeper', kp.anim, d.T) : frameFromProgress('keeper', kp.anim, kp.progress),
      look: keepLook, x: kp.x, y: kp.y, heightM: SPRITES.keeperM,
    }) });
    slipsOf(req, kp).forEach((s, i) => ents.push({ y: s.y, draw: () => drawFigure(r, {
      role: 'fielder', anim: 'idle', frame: frameAt('fielder', 'idle', d.T + i * 0.37), look: cachedLook(s.player, req.fieldKit, 'fielder'),
      x: s.x, y: s.y, heightM: SPRITES.slipM,
    }) }));

    // Umpire and non-striker at the bowler's end.
    const sig = d.report?.signal;
    const umpAnim = sig && d.T >= d.signalT ? sig : d.signalT >= 0 && d.T >= d.signalT && d.run?.noBall ? 'noBall' : 'idle';
    const umpFrame = umpAnim === 'idle' ? frameAt('umpire', 'idle', d.T) : frameAt('umpire', umpAnim, d.T - d.signalT);
    ents.push({ y: STAGE.umpireY, draw: () => drawFigure(r, {
      role: 'umpire', anim: umpAnim, frame: umpFrame, look: umpLook, x: STAGE.umpireX, y: STAGE.umpireY, heightM: SPRITES.umpireM,
    }) });
    ents.push({ y: STAGE.nonStrikerY, draw: () => drawFigure(r, {
      role: 'batter', anim: 'nonStriker', frame: 0, look: nsLook, x: -legs * STAGE.nonStrikerX * -1, y: STAGE.nonStrikerY,
      heightM: SPRITES.batterM, flip: req.nonStriker.bats === 'L',
    }) });

    // Bowler.
    const bw = d.bowlerPose();
    ents.push({ y: bw.y, draw: () => drawFigure(r, {
      role: 'bowler', anim: bw.anim, frame: bw.frame, look: bowlLook, x: bw.x, y: bw.y,
      heightM: d.bowlerType === 'pace' ? SPRITES.paceBowlerM : SPRITES.spinBowlerM, flip: d.bw.arm === 'L', bowlerType: d.bowlerType,
    }) });

    // Ball.
    const bpos = d.ballPosition();
    if (bpos) ents.push({ y: bpos.y, draw: () => { drawBall(r, bpos.x, bpos.y, bpos.z, req.conditions.ball === 'white'); } });

    ents.sort((a, b) => b.y - a.y);
    for (const e of ents) e.draw();
    void sinceRes;
    void prop;
  }

  private drawCommentaryBar(r: Renderer, d: BallDirector): void {
    if (!d.commentary || this.ctx.settings.get().commentary !== 'captions') return;
    const a = d.sinceResult();
    if (a < 0.2) return;
    drawCommentary(r, d.commentary.who, d.commentary.text);
  }

  private drawHud(r: Renderer, d: BallDirector): void {
    drawLastBall(r, this.lastCaption, this.lastTiming);

    const age = d.speedGunAge();
    if (age >= 0 && age < FLOW.speedGunSeconds && d.run) drawSpeedGun(r, d.run.speedKph, age);

    if (d.req.human === 'bowl') this.drawBowlPanel(r, d);
    if (d.phase === 'aftermath') this.drawCommentaryBar(r, d);
    if (d.phase === 'aftermath' && d.req.human === 'bat' && d.report && d.report.timingMs !== null) {
      const t = timingText(d.report.timingMs);
      const w = r.measure(t).width + 16;
      bar(r, Math.round((SCREEN_W - w) / 2), 56, w, 13, PALETTE.yellow);
      r.text(t.toUpperCase(), SCREEN_W / 2, 59, { align: 'center', colour: PALETTE.uiText });
    }
    if (d.phase === 'aftermath' && d.report && d.report.wicket && d.T - d.afterStart > 0.2) {
      this.banner(r, 'OUT!', PALETTE.red);
    } else if (d.phase === 'aftermath' && d.report && (d.report.boundary || d.report.extra !== 'none')) {
      this.banner(r, d.report.headline, d.report.boundary ? PALETTE.yellow : PALETTE.uiText);
    }

    const prompt = this.host.prompt?.(d.phase, d.req.human);
    if (prompt && d.phase !== 'aftermath') drawPrompt(r, prompt);
  }

  /** Big caption on a dark plate: the sightscreen behind it is white, so bare text would vanish. */
  private banner(r: Renderer, text: string, colour: string): void {
    const w = r.measure(text, 'big').width + 18;
    r.withAlpha(0.85, () => r.rect(Math.round((SCREEN_W - w) / 2), 28, w, 22, PALETTE.uiBg));
    r.text(text, SCREEN_W / 2, 32, { font: 'big', align: 'center', colour, shadow: true });
  }

  private drawBowlPanel(r: Renderer, d: BallDirector): void {
    if (d.phase === 'setup') {
      bar(r, 4, 30, 150, 33, PALETTE.yellow);
      r.text(`B  ${d.variationName().toUpperCase()}`, 10, 34, { colour: PALETTE.uiAccent });
      r.text(`C  ${d.bowl.side === 'over' ? 'OVER THE WICKET' : 'ROUND THE WICKET'}`, 10, 44, { colour: PALETTE.uiText });
      r.text('D-PAD  MOVE MARKER', 10, 54, { colour: PALETTE.uiDim });
    }
    if (d.phase === 'runUp' || d.phase === 'stride' || d.phase === 'flight') {
      const live = d.phase !== 'flight';
      drawMeter(r, { needle: d.needle(), sweet: d.sweet, tapped: d.tapped, active: live });
    }
  }
}

/** Left/right-hand helper kept for hosts that need it. */
export function offDirection(bats: 'R' | 'L'): Dir8 {
  return offSign(bats) < 0 ? 'W' : 'E';
}

export { SCREEN_H };
