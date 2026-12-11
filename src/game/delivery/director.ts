/**
 * Runs one ball from the bowler's first stride to the umpire's signal. No drawing and no DOM: it
 * reads input events, owns the deterministic delivery run, and exposes the state a renderer
 * needs. The scene draws it; tests drive it directly with fake clocks.
 *
 * Clocks. `T` is scene time, advanced by the engine's fixed 60 Hz step. Everything before the
 * ball is bowled runs on real time; from release on, match time = real time x game speed, and the
 * sim is stepped to `floor((T - releaseT) * speed * 240)` ticks. A button press is turned into a
 * tick from its own event timestamp (see timing.ts), never from the frame it happened to land in.
 */
import { animInfo } from '../../art';
import type { BowlerType } from '../../art';
import {
  BOWLER_CREASE_Y, DIFFICULTY, RUNUP_SECONDS, SIM_DT, STRIKER_CREASE_Y, createRng, hashSeed, isPace, offSign, variationLabel,
} from '../../core';
import type {
  BallSetup, BatterAnim, BowlerAnim, BowlingRatings, CommentaryKey, DeliveryPlan, DeliveryRun, Dir8, ShotButton, ShotInput, Vec2, Vec3, Variation,
} from '../../core';
import { COMMENTARY, COMMENTATORS, fillLine, pickLine } from '../../data';
import { arrowsToDir } from '../../engine';
import type { ActionEvent, InputState } from '../../engine';
import { TUNING, bowlingOf, physics, releaseX } from '../../sim/physics';
import { traceBall } from './ballflight';
import type { FlightTrace } from './ballflight';
import { pickCpuDelivery, pickCpuShot } from './cpu';
import { buildReport } from './outcome';
import type { BallReport } from './outcome';
import type { CrowdEvent, SoundCue } from './sounds';
import { soundsFor } from './sounds';
import { createClockSync, eventTick, ticksDue } from './timing';
import type { ClockSync } from './timing';
import { BALL_VIS, BOWL, FLOW } from './tuning';
import type { BallDone, BallRequest, BowlSetup } from './types';

export type Phase = 'setup' | 'ready' | 'runUp' | 'stride' | 'flight' | 'aftermath' | 'card' | 'done';

export interface DirectorHooks {
  sfx(cue: SoundCue): void;
  crowd(e: CrowdEvent): void;
  haptic(ms: number | number[]): void;
  onPause(): void;
  onDone(done: BallDone): void;
  /** Recent commentary lines, newest last; the director appends. */
  recentLines: string[];
  now(): number;
}

export interface CommentaryShown { who: string; text: string }

export interface Timeline {
  runStart: number;
  strideStart: number;
  landT: number;
  releaseT: number;
  runUpDur: number;
}

/** Maps the physics' batter-cue progress to a position in the art's animation so contact lands on the contact frame. */
export function batterAnimPosition(anim: BatterAnim, progress: number): number {
  const info = animInfo('batter', anim);
  const c = info.markers.contact;
  if (c === undefined) return progress;
  const cf = TUNING.contactFrame;
  const ct = c / (info.frames - 1);
  return progress <= cf ? ct * (progress / cf) : ct + (1 - ct) * ((progress - cf) / (1 - cf));
}

export function bowlerTypeOf(bw: BowlingRatings): BowlerType {
  return isPace(bw.style) ? 'pace' : 'spin';
}

const VOICE_NAME: Record<string, string> = Object.fromEntries(
  COMMENTATORS.map((c) => [c.id, `${c.name.split(' ')[0]!.charAt(0)}. ${c.name.split(' ').slice(1).join(' ')}`.toUpperCase()]),
);

const BUTTON_OF: Partial<Record<string, ShotButton>> = { a: 'ground', b: 'loft', c: 'defend' };

export class BallDirector {
  phase: Phase;
  T = 0;
  readonly req: BallRequest;
  readonly bw: BowlingRatings;
  readonly bowlerType: BowlerType;
  readonly sync: ClockSync = createClockSync();

  // The ball.
  setup: BallSetup | null = null;
  plan: DeliveryPlan | null = null;
  run: DeliveryRun | null = null;
  press: ShotInput | null = null;
  trace: FlightTrace | null = null;
  report: BallReport | null = null;
  commentary: CommentaryShown | null = null;

  // Bowling setup the human edits.
  bowl: BowlSetup;
  /** Meter reading at the tap (-1..1), once tapped. */
  tapped: number | null = null;
  sweet = 0.15;

  tl: Timeline = { runStart: 0, strideStart: 0, landT: 0, releaseT: 0, runUpDur: 0 };
  /** Scene time of each milestone, for the renderer. */
  beganT = 0;
  afterStart = 0;
  cardStart = 0;
  doneT = 0;
  stumpHit: { t: number; kind: 'hit' | 'cartwheel' } | null = null;
  signalT = -1;
  /** The batter's cue progress when the sim stopped, to carry the follow-through on. */
  private lastCueProgress = 0;
  private lastCueAnim: BatterAnim = 'stance';
  private evIdx = 0;
  private arrows = { up: false, down: false, left: false, right: false };
  private ended = false;
  private rng;
  private info;

  constructor(req: BallRequest, private hooks: DirectorHooks) {
    this.req = req;
    this.bw = bowlingOf(req.bowler);
    this.bowlerType = bowlerTypeOf(this.bw);
    this.rng = createRng(hashSeed(req.seed, 'director'));
    this.info = animInfo('bowler', 'delivery', { bowlerType: this.bowlerType });
    const prev = req.bowlSetup;
    const variations = this.bw.variations;
    this.bowl = {
      variation: prev && variations.includes(prev.variation) ? prev.variation : 'stock',
      side: prev?.side ?? 'over',
      marker: prev ? { ...prev.marker } : { x: offSign(req.striker.bats) * 0.25, y: BOWL.defaultMarker.y },
    };
    this.sweet = physics.sweetZone(req.bowler, req.bowlerFatigue ?? 0, this.bowl.variation);
    this.phase = req.human === 'bowl' ? 'setup' : 'ready';
    if (req.human === 'bat') {
      const cpu = pickCpuDelivery(createRng(hashSeed(req.seed, 'plan')), req.bowler, req.striker, req.difficulty);
      this.makeRun(cpu.plan);
      this.startRunUp(this.T + FLOW.readySeconds);
    }
  }

  // ─── Setup of the run ──────────────────────────────────────────────────────

  private buildSetup(): BallSetup {
    const r = this.req;
    const d = DIFFICULTY[r.difficulty];
    return {
      seed: hashSeed(r.seed, 'ball'),
      format: r.format ?? 'oneDay',
      difficulty: r.difficulty,
      bowler: r.bowler, striker: r.striker, nonStriker: r.nonStriker, keeper: r.keeper,
      field: { preset: 'balanced', keeperUp: !isPace(this.bw.style), spots: [] },
      ground: r.ground,
      fromEnd: 'A',
      conditions: r.conditions,
      bowlerFatigue: r.bowlerFatigue ?? 0,
      freeHit: r.freeHit ?? false,
      // Windows are real milliseconds; the sim runs in match time, which is slower by the game speed.
      timing: { perfectS: (d.timingPerfectMs / 1000) * r.gameSpeed, goodS: (d.timingGoodMs / 1000) * r.gameSpeed },
    };
  }

  private makeRun(plan: DeliveryPlan): void {
    this.plan = plan;
    this.setup = this.buildSetup();
    this.run = physics.createDelivery(this.setup, plan);
    if (this.req.human === 'bowl') {
      const cpu = pickCpuShot({
        predictedPitch: this.run.predictedPitch, arrivalTick: this.run.arrivalTick, striker: this.req.striker,
        spin: !isPace(this.bw.style), difficulty: this.req.difficulty, gameSpeed: this.req.gameSpeed,
      }, createRng(hashSeed(this.req.seed, 'cpuBat')));
      if (cpu.input) { this.run.shot(cpu.input); this.press = cpu.input; }
    }
  }

  private startRunUp(runStart: number): void {
    const pre = FLOW.animSpeed * FLOW.preReleaseSpeed;
    const fps = this.info.fps;
    const rel = this.info.markers.release ?? Math.round((this.info.frames - 1) * 0.6);
    const land = this.info.markers.land ?? rel - 2;
    const runUpDur = (RUNUP_SECONDS[this.bw.style] * FLOW.runupScale) / FLOW.preReleaseSpeed;
    const strideStart = runStart + runUpDur;
    this.tl = {
      runStart, strideStart, runUpDur,
      landT: strideStart + land / fps / pre,
      releaseT: strideStart + rel / fps / pre,
    };
    this.phase = this.req.human === 'bat' && runStart > this.T ? 'ready' : 'runUp';
  }

  // ─── Update ────────────────────────────────────────────────────────────────

  update(dt: number, input: InputState): void {
    this.T += dt;
    this.sync.sample(this.T, this.hooks.now());
    if (this.phase === 'done') return;
    for (const ev of input.events()) this.onEvent(ev);
    if (this.req.human === 'bowl' && this.phase === 'setup') this.moveMarker(dt, input);
    this.advance();
  }

  /** Call after returning from pause: the wall clock jumped, so forget the alignment. */
  resumed(input: InputState): void {
    this.sync.reset();
    this.arrows = { up: input.held('up'), down: input.held('down'), left: input.held('left'), right: input.held('right') };
  }

  private moveMarker(dt: number, input: InputState): void {
    const m = this.bowl.marker;
    m.x += ((input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0)) * BOWL.markerSpeedLine * dt;
    m.y += ((input.held('up') ? 1 : 0) - (input.held('down') ? 1 : 0)) * BOWL.markerSpeedLength * dt;
    m.x = Math.max(-BOWL.markerX, Math.min(BOWL.markerX, m.x));
    m.y = Math.max(BOWL.markerYMin, Math.min(BOWL.markerYMax, m.y));
  }

  private currentDir(): Dir8 {
    const a = this.arrows;
    return arrowsToDir(a.up, a.down, a.left, a.right);
  }

  private onEvent(ev: ActionEvent): void {
    if (ev.action === 'up' || ev.action === 'down' || ev.action === 'left' || ev.action === 'right') {
      this.arrows[ev.action] = ev.down;
      return;
    }
    if (!ev.down) return;
    if (ev.action === 'pause') { this.hooks.onPause(); return; }
    const human = this.req.human;

    if (this.phase === 'aftermath' || this.phase === 'card') {
      if (ev.action === 'a' && this.T - this.afterStart > FLOW.skipLockSeconds) this.finish();
      return;
    }
    if (human === 'bat') this.onBatPress(ev);
    else this.onBowlPress(ev);
  }

  private onBatPress(ev: ActionEvent): void {
    const button = BUTTON_OF[ev.action];
    if (!button || !this.run || this.press || this.run.done) return;
    if (this.phase !== 'stride' && this.phase !== 'flight') return;
    const tick = Math.max(0, eventTick(ev.timeMs, this.sync, this.tl.releaseT, this.req.gameSpeed, this.T));
    const input: ShotInput = { tick, dir: this.currentDir(), button };
    this.run.shot(input);
    this.press = input;
  }

  private onBowlPress(ev: ActionEvent): void {
    if (this.phase === 'setup') {
      if (ev.action === 'b') this.cycleVariation();
      else if (ev.action === 'c') { this.bowl.side = this.bowl.side === 'over' ? 'round' : 'over'; this.hooks.sfx({ sfx: 'uiMove' }); }
      else if (ev.action === 'a') { this.hooks.sfx({ sfx: 'uiSelect' }); this.startRunUp(this.T + 0.05); }
      return;
    }
    if (ev.action === 'a' && (this.phase === 'runUp' || this.phase === 'stride') && this.tapped === null) {
      const scene = this.sync.wallToScene(ev.timeMs) ?? this.T;
      const span = BOWL.meterSpanSeconds;
      this.tapped = Math.max(-1, Math.min(1, (scene - this.tl.landT) / span));
      this.hooks.sfx({ sfx: Math.abs(this.tapped) <= this.sweet ? 'meterHit' : 'meterMiss' });
      this.makeRun(this.bowlPlan(this.tapped));
    }
  }

  private cycleVariation(): void {
    const list = this.bw.variations;
    const i = list.indexOf(this.bowl.variation);
    this.bowl.variation = list[(i + 1) % list.length]!;
    this.sweet = physics.sweetZone(this.req.bowler, this.req.bowlerFatigue ?? 0, this.bowl.variation);
    this.hooks.sfx({ sfx: 'uiMove' });
  }

  private bowlPlan(releaseError: number): DeliveryPlan {
    return {
      bowlerId: this.req.bowler.id, variation: this.bowl.variation, side: this.bowl.side,
      target: { x: this.bowl.marker.x, y: this.bowl.marker.y }, releaseError,
    };
  }

  variationName(): string {
    return variationLabel(this.bw.style, this.bowl.variation);
  }

  // ─── Phases ────────────────────────────────────────────────────────────────

  private advance(): void {
    const { T, tl } = this;
    if (this.phase === 'ready' && T >= tl.runStart) this.phase = 'runUp';
    if (this.phase === 'runUp' && T >= tl.strideStart) this.phase = 'stride';
    if (this.phase === 'stride' && T >= tl.releaseT) {
      if (this.req.human === 'bowl' && !this.run) {
        // Never tapped: a rushed, very late release.
        this.tapped = 1;
        this.makeRun(this.bowlPlan(1));
      }
      this.phase = 'flight';
    }
    if (this.phase === 'flight') this.stepSim();
    else if (this.phase === 'aftermath') this.stepAftermath();
    else if (this.phase === 'card' && T - this.cardStart >= FLOW.cardSeconds) this.finish();
  }

  private stepSim(): void {
    const run = this.run!;
    const due = ticksDue(this.T, this.tl.releaseT, this.req.gameSpeed);
    let guard = 0;
    while (run.tick < due && !run.done && guard++ < 400) {
      run.step();
      this.drainEvents();
    }
    if (run.done) this.onRunDone();
  }

  private drainEvents(): void {
    const run = this.run!;
    const { sfx, crowd } = soundsFor(run.events, this.evIdx);
    for (const c of sfx) this.hooks.sfx(c);
    for (const c of crowd) this.hooks.crowd(c);
    for (let i = this.evIdx; i < run.events.length; i++) {
      const e = run.events[i]!;
      if (e.kind === 'hitStumps' && !this.stumpHit) {
        this.stumpHit = { t: this.T, kind: this.run!.speedKph >= 128 && this.rng.chance(0.5) ? 'cartwheel' : 'hit' };
      }
      if (e.kind === 'noBall' && this.signalT < 0) this.signalT = this.T;
    }
    this.evIdx = run.events.length;
  }

  private onRunDone(): void {
    const run = this.run!;
    const result = run.result!;
    this.lastCueProgress = run.batter.progress;
    this.lastCueAnim = run.batter.anim;
    this.trace = result.state === 'inPlay' ? traceBall(result.ball, this.req.ground, BALL_VIS.flightCap) : null;
    this.report = buildReport({
      result, press: this.press, arrivalTick: run.arrivalTick, setup: this.setup!, gameSpeed: this.req.gameSpeed,
      trace: this.trace, ballSeed: this.req.seed,
    });
    this.afterStart = this.T;
    this.phase = 'aftermath';
    if (this.signalT < 0 || this.report.signal !== 'noBall') this.signalT = this.T + (this.report.wicket ? 0.45 : 0.1);
    this.sayCommentary(this.report.commentary);
    if (this.report.crowd) this.hooks.crowd({ cue: this.report.crowd, intensity: this.report.wicket || this.report.boundary ? 1 : 0.6 });
    if (this.report.wicket) { this.hooks.sfx({ sfx: 'sting' }); this.hooks.haptic([40, 30, 40]); }
    else if (this.report.boundary) this.hooks.haptic(25);
  }

  private sayCommentary(key: CommentaryKey): void {
    const r = this.req;
    const vars: Record<string, string | number> = {
      batter: r.striker.shortName, bowler: r.bowler.shortName, fielder: r.keeper.shortName,
      speed: Math.round(this.report?.speedKph ?? 0), ground: r.ground.name, ...(r.commentaryVars ?? {}),
    };
    const rng = createRng(hashSeed(r.seed, 'line'));
    // A few tries to find a line whose placeholders we can all fill (Nets has no scoreboard to quote).
    for (let tries = 0; tries < 10; tries++) {
      const picked = pickLine(key, rng, this.hooks.recentLines);
      const names = [...picked.text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);
      if (names.every((n) => n in vars)) {
        this.commentary = { who: VOICE_NAME[picked.by] ?? '', text: fillLine(picked.text, vars) };
        this.hooks.recentLines.push(picked.text);
        if (this.hooks.recentLines.length > 14) this.hooks.recentLines.shift();
        return;
      }
    }
    const fallback = COMMENTARY[key].find((l) => !/\{/.test(l.text));
    if (fallback) this.commentary = { who: '', text: fallback.text };
  }

  private stepAftermath(): void {
    const rep = this.report!;
    const a = this.T - this.afterStart;
    if (rep.hitIntoField) {
      const flight = this.trace ? Math.min(FLOW.hitFlightSeconds, this.trace.samples.length * this.trace.dt) : 0.3;
      if (a >= flight) { this.phase = 'card'; this.cardStart = this.T; }
      return;
    }
    if (a >= FLOW.signalSeconds + (rep.wicket ? FLOW.wicketHoldSeconds : 0)) this.finish();
  }

  private finish(): void {
    if (this.ended) return;
    this.ended = true;
    this.phase = 'done';
    this.doneT = this.T;
    this.hooks.onDone({
      report: this.report!, plan: this.plan!, seed: this.req.seed, press: this.press,
      bowlSetup: { variation: this.bowl.variation, side: this.bowl.side, marker: { ...this.bowl.marker } },
      commentary: this.commentary?.text ?? null,
    });
  }

  // ─── What the renderer asks ────────────────────────────────────────────────

  /** Meter needle -1..+1: zero when the front foot lands. */
  needle(): number {
    return Math.max(-1, Math.min(1, (this.T - this.tl.landT) / BOWL.meterSpanSeconds));
  }

  /** Seconds since release in match time (0 before). */
  matchSinceRelease(): number {
    return Math.max(0, (this.T - this.tl.releaseT) * this.req.gameSpeed);
  }

  /** True while the landing marker should show on the pitch for the CPU's delivery. */
  markerVisible(): boolean {
    if (this.req.human !== 'bat' || !this.run) return false;
    const mode = DIFFICULTY[this.req.difficulty].landingMarker;
    if (mode === 'hidden') return false;
    if (this.phase === 'aftermath' || this.phase === 'card' || this.phase === 'done') return false;
    if (this.run.pitchedAt) return false;
    if (mode === 'shown') return true;
    return this.T - this.beganT < FLOW.readySeconds + FLOW.markerFlashSeconds;
  }

  /** Where to draw the bowler: anim, frame and ground position in metres. */
  bowlerPose(): { anim: BowlerAnim; frame: number; x: number; y: number } {
    const pre = FLOW.animSpeed * FLOW.preReleaseSpeed;
    const fps = this.info.fps;
    const frames = this.info.frames;
    const relX = releaseX(this.bw.arm, this.bowl.side) * 0.55;
    // After the ball is gone he peels away from the pitch, as a real bowler does, so he stops standing in front of the stumps.
    const drift = (relX >= 0 ? 1 : -1) * 1.1;
    const metres = FLOW.runupMetres[this.bw.style];
    const yStart = BOWLER_CREASE_Y - metres;
    const yStride = BOWLER_CREASE_Y - 1.8;
    const yEnd = BOWLER_CREASE_Y + 1.5;
    const { T, tl } = this;
    if (this.phase === 'setup' || this.phase === 'ready' || T < tl.runStart) {
      return { anim: 'idle', frame: Math.floor(T * 5) % 6, x: 0, y: yStart };
    }
    if (T < tl.strideStart) {
      const s = (T - tl.runStart) / Math.max(0.01, tl.runUpDur);
      const runFps = animInfo('bowler', 'runUp', { bowlerType: this.bowlerType }).fps;
      return { anim: 'runUp', frame: Math.floor((T - tl.runStart) * runFps * pre), x: relX * s, y: yStart + (yStride - yStart) * s };
    }
    // Delivery stride: pre-release in real time, after release in match time.
    const sinceStride = T < tl.releaseT
      ? (T - tl.strideStart) * pre
      : (tl.releaseT - tl.strideStart) * pre + (T - tl.releaseT) * this.req.gameSpeed * FLOW.animSpeed;
    const f = sinceStride * fps;
    if (f < frames - 1) {
      const u = f / (frames - 1);
      return { anim: 'delivery', frame: Math.floor(f), x: relX, y: yStride + (yEnd - yStride) * u };
    }
    const after = (f - (frames - 1)) / fps;
    const rep = this.report;
    if (rep && (this.phase === 'aftermath' || this.phase === 'card') && rep.wicket && rep.wicket !== 'runOut') {
      return { anim: 'celebrate', frame: Math.floor((this.T - this.afterStart) * 10), x: relX, y: yEnd + 0.8 };
    }
    const ft = animInfo('bowler', 'followThrough', { bowlerType: this.bowlerType });
    if (after < ft.frames / ft.fps) {
      return { anim: 'followThrough', frame: Math.floor(after * ft.fps), x: relX + drift * Math.min(1, after * 1.2), y: yEnd + Math.min(1.3, after * 2.2) };
    }
    return { anim: 'idle', frame: Math.floor(T * 5) % 6, x: relX + drift, y: yEnd + 1.3 };
  }

  /** The batter's animation and frame. */
  batterPose(): { anim: BatterAnim; frame: number } {
    const run = this.run;
    if (!run || this.phase === 'setup' || this.phase === 'ready' || this.phase === 'runUp') {
      return { anim: 'stance', frame: Math.floor(this.T * 5) % 6 };
    }
    const { anim } = run.batter;
    let { progress } = run.batter;
    if (run.done && anim !== 'stance') {
      // The sim stops at hand-over, but the swing keeps going: carry it on in match time.
      const more = ((this.T - this.afterStart) * this.req.gameSpeed * 240) / TUNING.followThroughTicks * (1 - TUNING.contactFrame);
      if (anim === this.lastCueAnim) progress = Math.min(1, this.lastCueProgress + more);
    }
    if (anim === 'stance') return { anim, frame: Math.floor(this.T * 5) % 6 };
    const info = animInfo('batter', anim);
    return { anim, frame: Math.round(batterAnimPosition(anim, progress) * (info.frames - 1)) };
  }

  /** The ball in world metres, or null when it is not to be drawn (still in the bowler's hand, or gone). */
  ballPosition(): Vec3 | null {
    const run = this.run;
    if (!run || this.phase === 'setup' || this.phase === 'ready' || this.phase === 'runUp' || this.phase === 'stride') return null;
    if (this.phase === 'flight') return run.ball.pos;
    const a = this.T - this.afterStart;
    if (this.trace) {
      const i = Math.floor((a * 1.0) / this.trace.dt);
      if (i >= this.trace.samples.length) return null;
      return this.trace.samples[i]!.pos;
    }
    // A ball that ended at the stumps or in the keeper's gloves is shown there briefly.
    return a < 0.2 ? run.ball.pos : null;
  }

  /** Time since the result, 0 before it. */
  sinceResult(): number {
    return this.phase === 'aftermath' || this.phase === 'card' || this.phase === 'done' ? this.T - this.afterStart : 0;
  }

  /** Seconds the speed-gun box has been up, or -1 before release. */
  speedGunAge(): number {
    return this.T >= this.tl.releaseT && this.run ? this.T - this.tl.releaseT : -1;
  }

  markStart(): void {
    this.beganT = this.T;
  }

  get ballMarker(): Vec2 | null {
    if (this.req.human === 'bat') return this.run?.predictedPitch ?? null;
    return this.bowl.marker;
  }

  /** Match ticks per scene second, for debugging overlays. */
  get tickRate(): number {
    return this.req.gameSpeed / SIM_DT;
  }

  get strikerCreaseY(): number {
    return STRIKER_CREASE_Y;
  }

  get variationList(): readonly Variation[] {
    return this.bw.variations;
  }
}
