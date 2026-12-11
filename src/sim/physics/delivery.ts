/**
 * One live delivery. The ball's natural path (release to keeper) is computed up
 * front from the seeded release and bounce streams; it does not depend on the
 * batter, so a replay with different inputs sees the same ball. step() walks that
 * path, and the batter's shot (if any) is resolved at its contact tick: a clean
 * hit or edge takes the ball off the path, a miss lets it run on to the pads,
 * stumps or keeper.
 */
import {
  HALF_PITCH, SIM_DT, STRIKER_CREASE_Y, STUMPS_HALF_WIDTH, STUMPS_HEIGHT, BALL_RADIUS, isPace,
} from '../../core/constants';
import { abs, clamp, hypot } from '../../core/dmath';
import { createRng, type Rng } from '../../core/rng';
import type {
  BallEvent, BallSetup, BallState, BatterAnim, BatterCue, DeliveryPlan, DeliveryResult, DeliveryRun, EdgeKind,
  KeeperAnim, NoBallReason, ShotId, ShotInput, TimingGrade, Vec2, Vec3, WicketFact,
} from '../../core/types';
import { makeBouncers, stockTurnDirection } from './bounce';
import { resolveContact, headingVector } from './contact';
import {
  buildPath, crossingY, stepFree, PBOUNCES, PROLL, PVX, PVY, PVZ, PX, PY, PZ, STRIDE, type Ball6, type Path,
} from './flight';
import {
  findImpact, flightNoBall, isWide, lbwVerdict, makeBatterGeometry, planeY, type BatterGeometry,
  type NaturalImpact, type PendingNoBall,
} from './geometry';
import { bowlingOf, planRelease, type ReleaseOptions, type ReleasePlan } from './release';
import { SHOT_ANIM, chooseShot } from './shots';
import { SHOT_PROFILE, TUNING } from './tuning';

type Mode = 'natural' | 'struck';

function approach(cur: number, target: number, maxStep: number): number {
  const d = target - cur;
  return abs(d) <= maxStep ? target : cur + (d < 0 ? -maxStep : maxStep);
}

/** The ball's path from release to the keeper if nobody touches it. Shared by the delivery, tools and tests. */
export function naturalPath(
  setup: BallSetup, plan: DeliveryPlan, opts: ReleaseOptions = {},
): { rel: ReleasePlan; path: Path; keeperY: number } {
  const bw = bowlingOf(setup.bowler);
  const rng = createRng(setup.seed);
  const rel = planRelease(setup, plan, rng, opts);
  const keeperY = setup.field.keeperUp ? TUNING.keeperUpY : TUNING.keeperBackY;
  const start: Ball6 = { x: rel.x0, y: rel.y0, z: rel.z0, vx: rel.launch.vx, vy: rel.launch.vy, vz: rel.launch.vz, rolling: false };
  const path = buildPath(start, rel.params, makeBouncers(bw, plan.variation, setup.conditions, rng.fork('bounce')),
    keeperY + 0.4, TUNING.maxTicks);
  return { rel, path, keeperY };
}

class Delivery implements DeliveryRun {
  readonly setup: BallSetup;
  readonly plan: DeliveryPlan;
  tick = 0;
  readonly ball: BallState;
  batter: BatterCue = { anim: 'stance', progress: 0, foot: 'front' };
  keeper: { anim: KeeperAnim; progress: number; pos: Vec2 };
  pitchedAt: Vec2 | null = null;
  readonly predictedPitch: Vec2;
  readonly arrivalTick: number;
  readonly speedKph: number;
  noBall: NoBallReason | null = null;
  readonly events: BallEvent[] = [];
  done = false;
  result: DeliveryResult | null = null;

  private readonly rel: ReleasePlan;
  private readonly path: Path;
  private readonly geo: BatterGeometry;
  private readonly contactRng: Rng;
  private readonly deflectRng: Rng;
  private readonly keeperRng: Rng;
  private readonly keeperY: number;
  private readonly spin: boolean;
  private readonly spinVec: Vec3;
  private impact: NaturalImpact;
  private mode: Mode = 'natural';
  private free: Ball6 = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rolling: false };

  // Shot state.
  private shotInput: ShotInput | null = null;
  private shotId: ShotId | null = null;
  private foot: 'front' | 'back' = 'front';
  private errS = 0;
  private grade: TimingGrade | null = null;
  /** Tick the bat meets the ball, or null if the ball is gone before the bat arrives. */
  private contactTick: number | null = null;
  private contactDone = false;
  /** Animation timeline: press tick and contact-frame tick. */
  private cueStart = 0;
  private cueContact = 0;

  // Outcome bookkeeping.
  private contact: 'bat' | 'pad' | 'body' | 'none' = 'none';
  private edge: EdgeKind | null = null;
  private wicket: WicketFact | null = null;
  private extra: 'none' | 'wide' | 'noBall' = 'none';
  private pendingNoBall: PendingNoBall | null = null;
  private wideCandidate: boolean;
  private widePassTick: number;
  private stumpedPlanned = false;
  private reactTick = -1;
  private reactAnim: BatterAnim | null = null;
  private keeperTakeTick: number;
  private keeperTargetX: number;
  private keeperStumping = false;
  private takeTick = -1;

  constructor(setup: BallSetup, plan: DeliveryPlan) {
    this.setup = setup;
    this.plan = plan;
    const bw = bowlingOf(setup.bowler);
    this.spin = !isPace(bw.style);
    const rng = createRng(setup.seed);
    const nat = naturalPath(setup, plan);
    this.rel = nat.rel;
    this.path = nat.path;
    this.keeperY = nat.keeperY;
    this.speedKph = this.rel.speedKph;
    this.contactRng = rng.fork('contact');
    this.deflectRng = rng.fork('deflect');
    this.keeperRng = rng.fork('keeper');
    this.geo = makeBatterGeometry(setup.striker.bats, rng.fork('pad'));
    const r = this.rel;
    this.predictedPitch = this.path.pitchAt ?? r.landing;

    this.spinVec = this.spin
      ? { x: 120, y: 0, z: 150 * stockTurnDirection(bw.style) }
      : { x: -90, y: 0, z: 0 };
    this.ball = {
      pos: { x: r.x0, y: r.y0, z: r.z0 },
      vel: { x: r.launch.vx, y: r.launch.vy, z: r.launch.vz },
      spin: this.spinVec,
      phase: 'flight',
      bounces: 0,
    };

    // The stance-position impact until a shot says where the feet go.
    this.impact = findImpact(this.path, this.geo, null, this.keeperY);

    // Arrival at the contact plane, for the foot the length asks for.
    const pitchY = this.predictedPitch.y;
    const defaultFoot: 'front' | 'back' = pitchY < TUNING.footBackBelow ? 'back' : 'front';
    const plane = crossingY(this.path, planeY(defaultFoot));
    this.arrivalTick = plane ? Math.round(plane.t) : this.impact.tick;

    // Wides and no-balls decided by the flight.
    const crease = crossingY(this.path, STRIKER_CREASE_Y);
    this.wideCandidate = crease !== null && isWide(crease.x, setup.striker.bats, setup.format);
    this.widePassTick = crease ? crease.tick : 0;
    const keeperCross = crossingY(this.path, this.keeperY) ?? crease;
    this.keeperTakeTick = keeperCross ? keeperCross.tick : this.path.n - 1;
    this.keeperTargetX = clamp(keeperCross ? keeperCross.x : 0, -TUNING.keeperReachSide, TUNING.keeperReachSide);
    this.keeper = { anim: 'crouch', progress: 0, pos: { x: 0, y: this.keeperY } };

    this.events.push({ t: 0, kind: 'release', speedKph: this.speedKph, variation: plan.variation });
    if (r.overstep) {
      this.noBall = 'overstep';
      this.extra = 'noBall';
      this.events.push({ t: 0, kind: 'noBall', reason: 'overstep' });
    } else {
      this.pendingNoBall = flightNoBall(this.path, this.spin);
    }
    this.loadPath(0);
  }

  // ─── Input ─────────────────────────────────────────────────────────────────

  shot(input: ShotInput): void {
    if (this.shotInput || this.done) return;
    this.shotInput = input;
    const bats = this.setup.striker.bats;
    const pitchY = this.path.pitchAt ? this.path.pitchAt.y : Infinity;
    const crease = crossingY(this.path, STRIKER_CREASE_Y);
    const chosen = chooseShot(input, {
      bats, pitchY, lineX: crease ? crease.x : 0, heightZ: crease ? crease.z : 0.5, spin: this.spin,
    });
    this.shotId = chosen.shot;
    this.foot = chosen.foot;

    const impact = findImpact(this.path, this.geo, chosen.foot, this.keeperY);
    if (impact.tick > this.tick) this.impact = impact;

    const plane = crossingY(this.path, planeY(chosen.foot));
    const planeT = plane ? plane.t : this.arrivalTick;
    const pressed = input.tick + TUNING.swingTicks;
    this.errS = (pressed - planeT) * SIM_DT;
    this.grade = null; // set when the contact resolves

    const planeTick = Math.round(planeT);
    let c = planeTick + clamp(pressed - planeTick, -TUNING.contactEarlyCapTicks, TUNING.contactLateCapTicks);
    c = Math.min(c, this.impact.tick - 1);
    c = Math.max(c, this.tick + 1);
    if (c >= this.impact.tick) {
      this.contactTick = null; // the ball is gone before the bat arrives
      this.cueContact = Math.max(pressed, this.tick + 1);
    } else {
      this.contactTick = c;
      this.cueContact = c;
    }
    this.cueStart = clamp(input.tick, 0, this.cueContact - 1);
  }

  // ─── Stepping ──────────────────────────────────────────────────────────────

  step(): void {
    if (this.done) return;
    this.tick++;
    if (this.mode === 'natural') this.stepNatural();
    else this.stepStruck();
    if (!this.done && this.tick >= TUNING.maxTicks) this.finish('dead');
    this.updateCues();
  }

  private loadPath(k: number): void {
    const d = this.path.data;
    const o = Math.min(k, this.path.n - 1) * STRIDE;
    const b = this.ball;
    b.pos.x = d[o + PX]!; b.pos.y = d[o + PY]!; b.pos.z = d[o + PZ]!;
    b.vel.x = d[o + PVX]!; b.vel.y = d[o + PVY]!; b.vel.z = d[o + PVZ]!;
    b.bounces = d[o + PBOUNCES]!;
    b.phase = d[o + PROLL]! > 0 ? 'rolling' : b.bounces > 0 ? 'bounced' : 'flight';
  }

  private stepNatural(): void {
    const k = this.tick;
    if (k >= this.path.n) { this.finish('dead'); return; }
    this.loadPath(k);

    if (k === this.path.pitchTick && this.path.pitchAt) {
      this.pitchedAt = { x: this.path.pitchAt.x, y: this.path.pitchAt.y };
      this.events.push({ t: k, kind: 'pitched', at: this.pitchedAt });
    }
    if (this.pendingNoBall && k >= this.pendingNoBall.tick) this.raiseNoBall(this.pendingNoBall.reason, k);

    if (this.contactTick === k) {
      this.resolveShot(k);
      if (this.done || this.mode !== 'natural') return;
    }

    if (this.wideCandidate && this.extra === 'none' && k >= this.widePassTick
      && (this.contactTick === null || this.contactDone)) {
      this.extra = 'wide';
      this.events.push({ t: k, kind: 'wide' });
      this.wideCandidate = false;
    }

    if (k >= this.impact.tick) this.resolveImpact(k);
  }

  private raiseNoBall(reason: NoBallReason, k: number): void {
    this.noBall = reason;
    this.extra = 'noBall';
    this.pendingNoBall = null;
    this.events.push({ t: k, kind: 'noBall', reason });
  }

  // ─── The shot meets the ball ───────────────────────────────────────────────

  private resolveShot(k: number): void {
    const shot = this.shotId;
    const input = this.shotInput;
    if (shot === null || input === null) return;
    this.contactDone = true;
    const setup = this.setup;
    const bw = bowlingOf(setup.bowler);
    const striker = setup.striker;
    const b = this.ball;

    // How far the ball moved off its line since the batter committed.
    const d = this.path.data;
    const kc = clamp(Math.round(input.tick), 0, k);
    const xc = d[kc * STRIDE + PX]!;
    const vxc = d[kc * STRIDE + PVX]!;
    const lateDev = abs(b.pos.x - (xc + vxc * (k - kc) * SIM_DT));

    const res = resolveContact({
      shot, button: input.button, foot: this.foot, errS: this.errS,
      perfectS: setup.timing.perfectS, goodS: setup.timing.goodS,
      pos: { ...b.pos }, vel: { ...b.vel },
      pitchY: this.path.pitchAt ? this.path.pitchAt.y : Infinity,
      lateDev, bats: striker.bats, power: striker.batting.power,
      batterRating: this.spin ? striker.batting.vsSpin : striker.batting.vsPace,
      bowlerSkill: bw.skill,
    }, this.contactRng);

    this.grade = res.grade;
    this.events.push({ t: k, kind: 'shot', shot, timing: res.grade });

    if (res.kind === 'miss') {
      this.events.push({ t: k, kind: 'beaten' });
      this.planMissConsequences(k, shot, res.grade);
      return;
    }

    this.contact = 'bat';
    this.free = {
      x: b.pos.x, y: b.pos.y, z: b.pos.z, vx: res.vel.x, vy: res.vel.y, vz: res.vel.z, rolling: false,
    };
    this.mode = 'struck';
    b.phase = 'struck';
    b.bounces = 0;
    this.syncFree();

    if (res.kind === 'clean') {
      if (res.middled) this.events.push({ t: k, kind: 'middled' });
      return;
    }
    this.edge = res.edge;
    this.events.push({ t: k, kind: 'edged', edge: res.edge });
    if (res.onPad) this.events.push({ t: k, kind: 'hitPad' });
    if (res.immediate) this.finish('inPlay');
  }

  /** After a miss: hit wicket and stumping chances, decided now so the stream stays in order. */
  private planMissConsequences(k: number, shot: ShotId, grade: TimingGrade): void {
    const prof = SHOT_PROFILE[shot];
    const rng = this.contactRng;
    const hitWicket = rng.next();
    const stumped = rng.next();
    if ((shot === 'pull' || shot === 'hook') && this.foot === 'back' && hitWicket < TUNING.hitWicketChance) {
      this.events.push({ t: k, kind: 'hitStumps', by: 'batter' });
      this.wicket = { kind: 'hitWicket', playerOutId: this.setup.striker.id, fielderId: null, brokenAt: 'battingEnd' };
      this.react(k, 'bowledReact');
      this.finish('dead');
      return;
    }
    if (this.setup.field.keeperUp && this.foot === 'front' && prof.footOut > 0) {
      const early = grade === 'early' || grade === 'veryEarly' ? 1 + TUNING.stumpedEarlyBoost : 1;
      const p = TUNING.stumpedBase * prof.footOut * (this.spin ? 1 : 0.15) * early;
      this.stumpedPlanned = stumped < p;
    }
  }

  // ─── The ball meets pad, body, stumps or keeper ────────────────────────────

  private resolveImpact(k: number): void {
    const imp = this.impact;
    const rng = this.deflectRng;
    switch (imp.kind) {
      case 'pad':
      case 'body': {
        const pad = imp.kind === 'pad';
        this.events.push({ t: k, kind: pad ? 'hitPad' : 'hitBody' });
        this.contact = pad ? 'pad' : 'body';
        this.react(k, 'hitOnPad');
        // The law covers any part of the person; thigh and hip are close enough to the pads.
        if (pad || imp.at.z <= TUNING.lbwBodyMaxZ) {
          const v = lbwVerdict(this.path, imp.at.x, this.setup.striker.bats, this.shotId !== null);
          if (v.appeal) {
            this.events.push({ t: k, kind: 'appeal', for: 'lbw' });
            this.events.push({ t: k, kind: 'decision', out: v.out, for: 'lbw', reviewed: false });
          }
          if (v.out) {
            this.wicket = { kind: 'lbw', playerOutId: this.setup.striker.id, fielderId: null, brokenAt: null };
            this.finish('dead');
            return;
          }
        }
        this.deflect(pad ? TUNING.padKeep : TUNING.bodyKeep, rng);
        return;
      }
      case 'stumps':
        this.events.push({ t: k, kind: 'hitStumps', by: 'ball' });
        this.wicket = { kind: 'bowled', playerOutId: this.setup.striker.id, fielderId: null, brokenAt: 'battingEnd' };
        this.react(k, 'bowledReact');
        this.finish('dead');
        return;
      case 'keeper':
        this.keeperTake(k);
        return;
    }
  }

  /** The ball loops off pad or body: slow and short, or dead. */
  private deflect(keep: number, rng: Rng): void {
    const b = this.ball;
    const speed = hypot(b.vel.x, b.vel.y) * keep * rng.float(0.6, 1.2);
    if (speed < TUNING.deflectDeadSpeed) {
      this.finish('dead');
      return;
    }
    const phi = rng.normal(35, 55);
    const dir = headingVector(this.setup.striker.bats, phi);
    b.vel.x = dir.x * speed; b.vel.y = dir.y * speed; b.vel.z = rng.float(0.5, 2.5);
    b.phase = 'bounced';
    this.finish('inPlay');
  }

  private keeperTake(k: number): void {
    const b = this.ball;
    const rng = this.keeperRng;
    const { x, z } = b.pos;
    const keeping = this.setup.keeper.fielding.keeping;
    const inReach = z >= TUNING.keeperReachLow && z <= TUNING.keeperReachHigh && abs(x) <= TUNING.keeperReachSide;
    const roll = rng.next();
    const bounceNoise = rng.float(-1, 1);
    if (!inReach) {
      // Through to the boundary or the fielder behind: hand it on, byes if nothing else.
      this.finish('inPlay');
      return;
    }
    this.takeTick = k;
    const difficulty = clamp(abs(x) / TUNING.keeperReachSide * 0.7 + (z > 1.5 ? 0.3 : 0) + (z < 0.3 ? 0.3 : 0), 0, 1.3);
    const pFumble = Math.max(0.003, (TUNING.fumbleBase - TUNING.fumbleKeepingGain * keeping / 99) * (1 + 3 * difficulty));
    const clean = roll >= pFumble;
    this.events.push({ t: k, kind: 'keeperTake', clean });
    if (!clean) {
      const sp = rng.float(1.5, 5);
      b.vel.x = bounceNoise * sp * 0.6; b.vel.y = rng.float(0.2, 1) * sp; b.vel.z = rng.float(0, 1.5);
      b.phase = 'bounced';
      this.finish('inPlay');
      return;
    }
    if (this.stumpedPlanned && this.contact === 'none') {
      this.events.push({ t: k, kind: 'hitStumps', by: 'batter' });
      this.wicket = {
        kind: 'stumped', playerOutId: this.setup.striker.id, fielderId: this.setup.keeper.id, brokenAt: 'battingEnd',
      };
      this.keeperStumping = true;
    }
    b.vel.x = 0; b.vel.y = 0; b.vel.z = 0;
    this.finish('dead');
  }

  // ─── The struck ball ───────────────────────────────────────────────────────

  private syncFree(): void {
    const f = this.free;
    const b = this.ball;
    b.pos.x = f.x; b.pos.y = f.y; b.pos.z = f.z;
    b.vel.x = f.vx; b.vel.y = f.vy; b.vel.z = f.vz;
  }

  private stepStruck(): void {
    const f = this.free;
    const prevY = f.y;
    const prevX = f.x;
    const prevZ = f.z;
    const ev = stepFree(f, SIM_DT);
    const b = this.ball;
    if (ev === 'bounce') b.bounces++;
    b.phase = f.rolling ? 'rolling' : b.bounces > 0 ? 'bounced' : 'struck';
    this.syncFree();

    // Played on, or run on to the stumps.
    if (f.vy > 0 && prevY < HALF_PITCH && f.y >= HALF_PITCH) {
      const t = (HALF_PITCH - prevY) / (f.y - prevY);
      const x = prevX + (f.x - prevX) * t;
      const z = prevZ + (f.z - prevZ) * t;
      if (abs(x) <= STUMPS_HALF_WIDTH + BALL_RADIUS && z <= STUMPS_HEIGHT + BALL_RADIUS && z > 0) {
        this.events.push({ t: this.tick, kind: 'hitStumps', by: 'ball' });
        this.wicket = { kind: 'bowled', playerOutId: this.setup.striker.id, fielderId: null, brokenAt: 'battingEnd' };
        this.react(this.tick, 'bowledReact');
        this.finish('dead');
        return;
      }
    }

    if (hypot(f.x, f.y - STRIKER_CREASE_Y) >= TUNING.handOverDistance) {
      this.finish('inPlay');
      return;
    }
    if (ev === 'stopped') this.finish('dead');
  }

  // ─── Finishing ─────────────────────────────────────────────────────────────

  private react(k: number, anim: BatterAnim): void {
    this.reactTick = k;
    this.reactAnim = anim;
  }

  private finish(state: 'dead' | 'inPlay'): void {
    if (this.done) return;
    this.done = true;
    const b = this.ball;
    if (state === 'dead') {
      b.phase = 'dead';
      this.events.push({ t: this.tick, kind: 'dead' });
    }
    // A ball handed to the field is a loose ball: its phase must be one the field sim understands.
    if (state === 'inPlay' && b.phase === 'flight') b.phase = 'struck';
    this.result = {
      state,
      tick: this.tick,
      ball: { pos: { ...b.pos }, vel: { ...b.vel }, spin: { ...b.spin }, phase: b.phase, bounces: b.bounces },
      extra: this.extra,
      noBallReason: this.noBall,
      contact: this.contact,
      edge: this.edge,
      shot: this.shotId,
      timing: this.grade,
      wicket: this.wicket,
      speedKph: this.speedKph,
      events: this.events.slice(),
    };
  }

  // ─── Cues for the renderer ─────────────────────────────────────────────────

  private updateCues(): void {
    this.updateBatterCue();
    this.updateKeeperCue();
  }

  private updateBatterCue(): void {
    const k = this.tick;
    const cue = this.batter;
    if (this.reactAnim !== null) {
      cue.anim = this.reactAnim;
      cue.progress = clamp((k - this.reactTick) / 40, 0, 1);
      return;
    }
    if (this.shotId !== null) {
      cue.anim = SHOT_ANIM[this.shotId];
      cue.foot = this.foot;
      const s = this.cueStart;
      const c = Math.max(this.cueContact, s + 1);
      const end = c + TUNING.followThroughTicks;
      let p: number;
      if (k <= s) p = 0;
      else if (k < c) p = TUNING.contactFrame * ((k - s) / (c - s));
      else p = TUNING.contactFrame + (1 - TUNING.contactFrame) * clamp((k - c) / (end - c), 0, 1);
      cue.progress = p;
      return;
    }
    // No shot: the batter watches the ball by and leaves it.
    const leaveStart = this.arrivalTick - 10;
    if (k >= leaveStart && this.mode === 'natural') {
      cue.anim = 'leave';
      cue.progress = clamp((k - leaveStart) / TUNING.leaveTicks, 0, 1);
    } else {
      cue.anim = 'stance';
      cue.progress = 0;
    }
  }

  private updateKeeperCue(): void {
    const k = this.tick;
    const kp = this.keeper;
    const lead = TUNING.keeperTakeLeadTicks;
    const start = Math.max(0, this.path.pitchTick);
    // Slide across towards the line the ball is coming on, over the time between the bounce and the take.
    const span = Math.max(1, this.keeperTakeTick - start);
    const maxStep = TUNING.keeperSpeed * SIM_DT;
    const want = this.mode === 'struck' || k < start ? 0 : this.keeperTargetX * clamp((k - start) / span, 0, 1);
    kp.pos.x = approach(kp.pos.x, want, maxStep);

    if (this.keeperStumping) { kp.anim = 'stumping'; kp.progress = clamp((k - this.takeTick) / 20, 0, 1); return; }
    if (this.mode === 'struck' || this.contact === 'pad' || this.contact === 'body') {
      kp.anim = 'stance'; kp.progress = 0;
      return;
    }
    if (this.takeTick >= 0) { kp.anim = 'take'; kp.progress = clamp((k - this.takeTick + lead) / (lead + 8), 0, 1); return; }
    if (k >= this.keeperTakeTick - lead) {
      const wide = abs(this.keeperTargetX);
      kp.anim = wide > 0.9 ? (this.keeperTargetX < 0 ? 'diveLeft' : 'diveRight') : 'take';
      kp.progress = clamp((k - (this.keeperTakeTick - lead)) / (lead + 8), 0, 1);
      return;
    }
    kp.anim = 'crouch';
    kp.progress = 0;
  }
}

export function createDelivery(setup: BallSetup, plan: DeliveryPlan): DeliveryRun {
  return new Delivery(setup, plan);
}
