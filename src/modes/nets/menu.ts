/** The Nets menu: Bat or Bowl, team and player, opponent, and difficulty. */
import { PALETTE, characterFrame } from '../../art';
import { DIFFICULTY, STYLE_LABEL } from '../../core';
import type { AudioApi, Difficulty } from '../../core';
import { getTeam, kitsForMatch } from '../../data';
import type { GameContext, InputState, Renderer, Scene, TouchLayout } from '../../engine';
import { SCREEN_H, SCREEN_W } from '../../core';
import { cachedLook, frameAt } from '../../game/delivery/figures';
import { TEAM_IDS, candidates, cycle, defaultConfig, fixPlayers, playerOf } from './config';
import type { NetsConfig } from './config';

const LAYOUT: TouchLayout = { dpad: true, buttons: { a: 'START' } };
const DIFFS: readonly Difficulty[] = ['club', 'firstClass', 'international'];

type Row = 'mode' | 'team' | 'player' | 'opp' | 'oppPlayer' | 'difficulty';
const ROWS: readonly Row[] = ['mode', 'team', 'player', 'opp', 'oppPlayer', 'difficulty'];

export interface BuildStamp { version: string; hash: string }

export class NetsMenuScene implements Scene {
  name = 'nets-menu';
  touchLayout = LAYOUT;
  private ctx!: GameContext;
  private row = 0;
  private time = 0;
  private config: NetsConfig;

  constructor(
    private audio: AudioApi,
    private stamp: BuildStamp,
    private onStart: (config: NetsConfig) => void,
    initial: NetsConfig = defaultConfig(),
  ) {
    this.config = initial;
  }

  enter(ctx: GameContext): void { this.ctx = ctx; }
  exit(): void {}

  private change(step: 1 | -1): void {
    const c = this.config;
    const row = ROWS[this.row]!;
    let next: NetsConfig = c;
    if (row === 'mode') next = fixPlayers({ ...c, human: c.human === 'bat' ? 'bowl' : 'bat' }, true);
    else if (row === 'team') next = fixPlayers({ ...c, team: cycle(TEAM_IDS, c.team, step) }, true);
    else if (row === 'opp') next = fixPlayers({ ...c, opp: cycle(TEAM_IDS, c.opp, step) }, true);
    else if (row === 'player') {
      const list = candidates(c.team, c.human === 'bat' ? 'bat' : 'bowl');
      next = { ...c, player: cycle(list.map((p) => p.id), c.player, step) };
    } else if (row === 'oppPlayer') {
      const list = candidates(c.opp, c.human === 'bat' ? 'bowl' : 'bat');
      next = { ...c, oppPlayer: cycle(list.map((p) => p.id), c.oppPlayer, step) };
    } else if (row === 'difficulty') {
      next = { ...c, difficulty: cycle(DIFFS, c.difficulty, step) };
      // Each difficulty brings its own default ball speed; the pause menu can still change it.
      this.ctx.settings.update({ difficulty: next.difficulty, gameSpeed: DIFFICULTY[next.difficulty].defaultGameSpeed });
    }
    this.config = next;
    this.audio.sfx('uiMove');
  }

  update(dt: number, input: InputState): void {
    this.time += dt;
    if (input.pressed('up')) { this.row = (this.row + ROWS.length - 1) % ROWS.length; this.audio.sfx('uiMove'); }
    if (input.pressed('down')) { this.row = (this.row + 1) % ROWS.length; this.audio.sfx('uiMove'); }
    if (input.pressed('left')) this.change(-1);
    if (input.pressed('right')) this.change(1);
    if (input.pressed('b')) { this.row = 0; this.change(1); }
    if (input.pressed('a')) { this.audio.sfx('uiSelect'); this.onStart(this.config); }
  }

  render(r: Renderer): void {
    const c = this.config;
    r.clear(PALETTE.uiBg);
    // Slow diagonal stripes behind the panels: the old TV menu look.
    r.withAlpha(0.35, () => {
      for (let i = -6; i < 16; i++) {
        const x = Math.round(i * 36 + ((this.time * 14) % 36));
        for (let k = 0; k < 22; k++) r.rect(x + k * 2, k * 10, 12, 10, PALETTE.uiBar);
      }
    });
    r.rect(0, 0, SCREEN_W, 30, PALETTE.uiBar);
    r.rect(0, 30, SCREEN_W, 2, PALETTE.uiAccent);
    r.text('NETS', 12, 7, { font: 'big', colour: PALETTE.uiAccent, shadow: true });
    r.text('PRACTICE ON THE BIG SCREEN', 84, 10, { colour: PALETTE.uiText, shadow: true });
    r.text('Bat or bowl, ball after ball. Nothing counts.', 84, 20, { colour: PALETTE.uiDim });

    const mine = playerOf(c.player, c.team);
    const theirs = playerOf(c.oppPlayer, c.opp);
    const kits = kitsForMatch(getTeam(c.team), getTeam(c.opp), 'oneDay');
    const bowlMode = c.human === 'bowl';
    const myStyle = mine.bowling ? `${STYLE_LABEL[mine.bowling.style]} ${Math.round(mine.bowling.speedKph)} km/h` : `Bats ${mine.bats === 'R' ? 'right' : 'left'}`;
    const theirStyle = theirs.bowling ? `${STYLE_LABEL[theirs.bowling.style]} ${Math.round(theirs.bowling.speedKph)} km/h` : `Bats ${theirs.bats === 'R' ? 'right' : 'left'}`;
    const spec = DIFFICULTY[c.difficulty];
    const values: Record<Row, [string, string]> = {
      mode: ['YOU', bowlMode ? 'BOWL' : 'BAT'],
      team: ['YOUR TEAM', getTeam(c.team).name.toUpperCase()],
      player: [bowlMode ? 'YOUR BOWLER' : 'YOUR BATTER', mine.shortName.toUpperCase()],
      opp: ['AGAINST', getTeam(c.opp).name.toUpperCase()],
      oppPlayer: [bowlMode ? 'THEIR BATTER' : 'THEIR BOWLER', theirs.shortName.toUpperCase()],
      difficulty: ['DIFFICULTY', `${spec.label.toUpperCase()}  ${Math.round(spec.defaultGameSpeed * 100)}%`],
    };
    ROWS.forEach((row, i) => {
      const y = 42 + i * 20;
      const sel = i === this.row;
      r.withAlpha(sel ? 0.95 : 0.6, () => r.rect(10, y, 214, 17, sel ? PALETTE.uiBar : PALETTE.uiShadow));
      r.rect(10, y, 3, 17, sel ? PALETTE.uiAccent : PALETTE.uiDim);
      r.text(values[row][0], 20, y + 5, { colour: sel ? PALETTE.uiAccent : PALETTE.uiDim });
      r.text(values[row][1], 214, y + 5, { align: 'right', colour: PALETTE.uiText, shadow: true });
      if (sel) {
        r.text('<', 112, y + 5, { colour: PALETTE.uiAccent });
        r.text('>', 218, y + 5, { colour: PALETTE.uiAccent });
      }
    });
    r.rect(10, 164, 214, 24, PALETTE.uiBar);
    r.rect(10, 164, 3, 24, PALETTE.green);
    r.text(`${mine.shortName.toUpperCase()}: ${myStyle}`, 20, 168, { colour: PALETTE.uiText });
    r.text(`${theirs.shortName.toUpperCase()}: ${theirStyle}`, 20, 177, { colour: PALETTE.uiDim });

    // Player cards: you on the left, them on the right.
    this.card(r, 238, 42, 66, bowlMode ? 'bowler' : 'batter', mine, bowlMode ? kits.home : kits.home, 'YOU');
    this.card(r, 310, 42, 66, bowlMode ? 'batter' : 'bowler', theirs, kits.away, 'THEM');

    r.text(`UP/DOWN pick   LEFT/RIGHT change   ${this.ctx?.input.device === 'touch' ? 'START' : 'A'} to go`, SCREEN_W / 2, SCREEN_H - 20, { align: 'center', colour: PALETTE.uiText, shadow: true });
    r.text(`v${this.stamp.version}  ${this.stamp.hash}`, SCREEN_W - 4, SCREEN_H - 9, { align: 'right', colour: PALETTE.uiDim });
  }

  private card(r: Renderer, x: number, y: number, w: number, role: 'batter' | 'bowler', p: ReturnType<typeof playerOf>, kit: ReturnType<typeof getTeam>['kits']['oneDay'], tag: string): void {
    r.rect(x, y, w, 110, PALETTE.uiBar, PALETTE.uiDim);
    r.rect(x, y, w, 11, PALETTE.uiShadow);
    r.text(tag, x + w / 2, y + 2, { align: 'center', colour: PALETTE.uiAccent });
    r.rect(x + 1, y + 11, w - 2, 98, PALETTE.grass);
    const look = cachedLook(p, kit, role);
    const bowlerType = p.bowling && !['fast', 'fastMedium', 'medium'].includes(p.bowling.style) ? 'spin' : 'pace';
    const anim = role === 'batter' ? 'stance' : 'idle';
    const frame = frameAt(role, anim, this.time);
    const img = characterFrame({ role, anim, frame, heightPx: 80, look, bowlerType });
    r.image(img, x + w / 2, y + 100, { flipX: role === 'batter' ? p.bats === 'L' : p.bowling?.arm === 'L' });
  }
}
