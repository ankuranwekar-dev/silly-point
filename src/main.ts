/** Boots straight into Nets until the title screen (T12) exists. */
import { createAudio } from './audio';
import { createGame } from './engine';
import { createNets } from './modes/nets';

const canvas = document.getElementById('screen') as HTMLCanvasElement;
const audio = createAudio();
const game = createGame(canvas, { scene: undefined });
game.onFirstGesture(() => { void audio.unlock(); });
game.scenes.push(createNets(audio, { version: __APP_VERSION__, hash: __BUILD_HASH__ }));
game.start();
