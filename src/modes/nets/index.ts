/** Nets: practice batting or bowling, ball after ball. Other code imports only from here. */
import type { AudioApi } from '../../core';
import type { GameContext, Scene } from '../../engine';
import { defaultConfig } from './config';
import type { NetsConfig } from './config';
import { NetsMenuScene } from './menu';
import type { BuildStamp } from './menu';
import { NetsScene } from './session';

export { defaultConfig, buildBallRequest } from './config';
export type { NetsConfig } from './config';
export { addBall, emptyTally } from './tally';
export type { Tally } from './tally';
export type { BuildStamp } from './menu';

/** The scene to boot into: the menu, which starts a session and gets back to itself when quitting. */
export function createNets(audio: AudioApi, stamp: BuildStamp): Scene {
  let ctx: GameContext | null = null;
  let last: NetsConfig = defaultConfig();
  const menu = (): NetsMenuScene => new NetsMenuScene(audio, stamp, start, last);
  const start = (config: NetsConfig): void => {
    last = config;
    ctx!.scenes.replace(new NetsScene(audio, config, () => ctx!.scenes.replace(menu(), 'wipe')), 'wipe');
  };
  const first = menu();
  const base = first as Scene;
  const enter = base.enter.bind(first);
  base.enter = (c: GameContext): void => { ctx = c; enter(c); };
  return base;
}
