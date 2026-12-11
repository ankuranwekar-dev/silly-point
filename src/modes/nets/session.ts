/** A Nets session: endless balls through the delivery view, with a running tally and a pause menu. */
import { PALETTE } from '../../art';
import { DIFFICULTY, SCREEN_W } from '../../core';
import type { AudioApi, Difficulty } from '../../core';
import type { GameContext, InputState, Renderer, Scene, TouchLayout } from '../../engine';
import { DeliveryScene } from '../../game/delivery';
import type { BallDone, BowlSetup } from '../../game/delivery';
import { buildBallRequest, fixPlayers, pairing } from './config';
import type { NetsConfig } from './config';
import { netsPrompt } from './prompts';
import { addBall, emptyTally, GRADE_SHORT, meanAbsTiming, meanTiming, oversText } from './tally';
import type { Tally } from './tally';
import { GRADE_BUCKETS } from '../../game/delivery';

const PAUSE_LAYOUT: TouchLayout = { dpad: true, buttons: { a: 'OK', pause: 'II' } };
const DIFFS: readonly Difficulty[] = ['club', 'firstClass', 'international'];

export class NetsScene implements Scene {
  name = 'nets';
  private ctx!: GameContext;
  private delivery: DeliveryScene;
  private tally: Tally = emptyTally();
  private ballNo = 0;
  private bowlSetup: BowlSetup | undefined;
  private awaitNext = true;
  private sessionSeed = (Math.random() * 0xffffffff) >>> 0;

  constructor(private audio: AudioApi, private config: NetsConfig, private onQuit: () => void) {
    this.delivery = new DeliveryScene({
      audio,
      onBallDone: (d) => this.ballDone(d),
      onPause: () => this.pause(),
      overlay: (r) => this.drawTally(r),
      prompt: (phase, human) => netsPrompt(phase, human, this.ctx.input.device, this.ctx.settings.get().keys),
    });
  }

  get touchLayout(): TouchLayout { return this.delivery.touchLayout; }

  enter(ctx: GameContext): void {
    this.ctx = ctx;
    this.delivery.enter(ctx);
  }

  exit(): void { this.delivery.exit(); }

  resume(): void {
    this.delivery.resume();
    this.ctx.setTouchLayout(this.delivery.touchLayout);
  }

  private pause(): void {
    this.audio.sfx('uiSelect');
    this.ctx.scenes.push(new PauseScene(this.audio, {
      config: () => this.config,
      tally: () => this.tally,
      gameSpeed: () => this.ctx.settings.get().gameSpeed,
      setSpeed: (v) => this.ctx.settings.update({ gameSpeed: v }),
      setDifficulty: (d) => {
        this.config = { ...this.config, difficulty: d };
        this.ctx.settings.update({ difficulty: d, gameSpeed: DIFFICULTY[d].defaultGameSpeed });
      },
      switchMode: () => this.switchMode(),
      quit: () => this.onQuit(),
    }), 'cut');
  }

  private switchMode(): void {
    const human = this.config.human === 'bat' ? 'bowl' : 'bat';
    this.config = fixPlayers({ ...this.config, human }, true);
    this.tally = emptyTally();
    this.bowlSetup = undefined;
    this.delivery.setLastBall('', '');
    this.awaitNext = true;
  }

  private ballDone(d: BallDone): void {
    this.tally = addBall(this.tally, d.report);
    this.bowlSetup = d.bowlSetup;
    this.awaitNext = true;
  }

  private nextBall(): void {
    this.awaitNext = false;
    this.ballNo++;
    const speed = this.ctx.settings.get().gameSpeed;
    this.delivery.beginBall(buildBallRequest(this.config, this.ballNo, this.sessionSeed, speed, this.bowlSetup));
  }

  update(dt: number, input: InputState): void {
    if (this.awaitNext) this.nextBall();
    this.delivery.update(dt, input);
  }

  render(r: Renderer, alpha: number): void {
    this.delivery.render(r, alpha);
  }

  private drawTally(r: Renderer): void {
    const t = this.tally;
    const bat = this.config.human === 'bat';
    const lines: string[] = [`OV ${oversText(t.balls)}  RUNS ${t.runs}  WKT ${t.wickets}`];
    if (bat) {
      const g = t.grades;
      lines.push(`PERFECT ${g.perfect} GOOD ${g.good}`);
      lines.push(`EARLY ${g.early + g.veryEarly} LATE ${g.late + g.veryLate} LEFT ${g.noShot}`);
    } else {
      lines.push(`FOURS ${t.fours}  SIXES ${t.sixes}`);
      lines.push(`EXTRAS ${t.extras}`);
    }
    const w = 134;
    const h = 7 + lines.length * 9;
    const y = 96;
    r.withAlpha(0.78, () => r.rect(4, y, w, h, PALETTE.uiBg));
    r.rect(4, y, 2, h, PALETTE.green);
    lines.forEach((l, i) => r.text(l, 10, y + 3 + i * 9, { colour: i === 0 ? PALETTE.uiText : PALETTE.uiDim }));
  }
}

export interface PauseActions {
  config(): NetsConfig;
  tally(): Tally;
  gameSpeed(): number;
  setSpeed(v: number): void;
  setDifficulty(d: Difficulty): void;
  switchMode(): void;
  quit(): void;
}

type PauseRow = 'resume' | 'mode' | 'difficulty' | 'speed' | 'quit';
const PAUSE_ROWS: readonly PauseRow[] = ['resume', 'mode', 'difficulty', 'speed', 'quit'];

export class PauseScene implements Scene {
  name = 'nets-pause';
  overlay = true;
  touchLayout = PAUSE_LAYOUT;
  private ctx!: GameContext;
  private row = 0;

  constructor(private audio: AudioApi, private a: PauseActions) {}

  enter(ctx: GameContext): void { this.ctx = ctx; }
  exit(): void {}

  private close(): void {
    this.ctx.scenes.pop('cut');
  }

  private activate(): void {
    const row = PAUSE_ROWS[this.row]!;
    if (row === 'resume') this.close();
    else if (row === 'mode') { this.a.switchMode(); this.close(); }
    else if (row === 'quit') { this.ctx.scenes.pop('cut'); this.a.quit(); }
    else this.adjust(1);
  }

  private adjust(step: 1 | -1): void {
    const row = PAUSE_ROWS[this.row]!;
    if (row === 'difficulty') {
      const cur = DIFFS.indexOf(this.a.config().difficulty);
      this.a.setDifficulty(DIFFS[(cur + step + DIFFS.length) % DIFFS.length]!);
      this.audio.sfx('uiMove');
    } else if (row === 'speed') {
      const v = Math.round((this.a.gameSpeed() + step * 0.1) * 10) / 10;
      this.a.setSpeed(Math.max(0.5, Math.min(1, v)));
      this.audio.sfx('uiMove');
    }
  }

  update(_dt: number, input: InputState): void {
    if (input.pressed('pause') || input.pressed('c')) { this.audio.sfx('uiBack'); this.close(); return; }
    if (input.pressed('up')) { this.row = (this.row + PAUSE_ROWS.length - 1) % PAUSE_ROWS.length; this.audio.sfx('uiMove'); }
    if (input.pressed('down')) { this.row = (this.row + 1) % PAUSE_ROWS.length; this.audio.sfx('uiMove'); }
    if (input.pressed('left')) this.adjust(-1);
    if (input.pressed('right')) this.adjust(1);
    if (input.pressed('a')) { this.audio.sfx('uiSelect'); this.activate(); }
  }

  render(r: Renderer): void {
    const c = this.a.config();
    r.withAlpha(0.72, () => r.rect(0, 0, SCREEN_W, 216, PALETTE.uiShadow));
    const x = 80, y = 22, w = 224, h = 172;
    r.rect(x, y, w, h, PALETTE.uiBg, PALETTE.uiDim);
    r.rect(x, y, w, 16, PALETTE.uiBar);
    r.text('PAUSED', x + w / 2, y + 4, { align: 'center', font: 'big', colour: PALETTE.uiAccent });
    const labels: Record<PauseRow, [string, string]> = {
      resume: ['RESUME', ''],
      mode: [c.human === 'bat' ? 'SWITCH TO BOWLING' : 'SWITCH TO BATTING', ''],
      difficulty: ['DIFFICULTY', DIFFICULTY[c.difficulty].label.toUpperCase()],
      speed: ['GAME SPEED', `${Math.round(this.a.gameSpeed() * 100)}%`],
      quit: ['BACK TO NETS MENU', ''],
    };
    PAUSE_ROWS.forEach((row, i) => {
      const yy = y + 22 + i * 17;
      const sel = i === this.row;
      r.rect(x + 6, yy, w - 12, 14, sel ? PALETTE.uiBar : PALETTE.uiBg);
      if (sel) r.rect(x + 6, yy, 3, 14, PALETTE.uiAccent);
      r.text(labels[row][0], x + 14, yy + 4, { colour: sel ? PALETTE.uiAccent : PALETTE.uiText });
      if (labels[row][1]) r.text(sel && (row === 'difficulty' || row === 'speed') ? `< ${labels[row][1]} >` : labels[row][1], x + w - 12, yy + 4, { align: 'right', colour: PALETTE.uiText });
    });
    const t = this.a.tally();
    const mt = meanTiming(t);
    const mat = meanAbsTiming(t);
    const sy = y + 112;
    r.text(`BALLS ${t.balls} RUNS ${t.runs} WKTS ${t.wickets} 4S ${t.fours} 6S ${t.sixes}`, x + 12, sy, { colour: PALETTE.uiText });
    r.text(`TIMING: ${mt === null ? 'no shots yet' : `${Math.abs(mt).toFixed(0)} ms ${mt < 0 ? 'early' : 'late'} on average, ${mat!.toFixed(0)} ms off`}`, x + 12, sy + 10, { colour: PALETTE.uiDim });
    const hist = GRADE_BUCKETS.map((g) => `${GRADE_SHORT[g]} ${t.grades[g]}`);
    r.text(hist.slice(0, 4).join('  '), x + 12, sy + 20, { colour: PALETTE.uiDim });
    r.text(hist.slice(4).join('  '), x + 12, sy + 30, { colour: PALETTE.uiDim });
    r.text('Changes apply from the next ball', x + w / 2, y + h - 11, { align: 'center', colour: PALETTE.uiDim });
  }
}

export function pairingText(c: NetsConfig): string {
  const p = pairing(c);
  return `${p.striker.shortName} v ${p.bowler.shortName}`;
}
