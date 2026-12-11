/**
 * Placeholder boot screen until the engine (T4) and front end (T12) land.
 * Draws a 384×216 "test card" scaled by whole device pixels.
 */
import { SCREEN_H, SCREEN_W } from './core/constants';

const canvas = document.getElementById('screen') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

function fit(): void {
  const dpr = window.devicePixelRatio || 1;
  const scale = Math.max(1, Math.floor(Math.min((window.innerWidth * dpr) / SCREEN_W, (window.innerHeight * dpr) / SCREEN_H)));
  canvas.style.width = `${(SCREEN_W * scale) / dpr}px`;
  canvas.style.height = `${(SCREEN_H * scale) / dpr}px`;
}

function draw(t: number): void {
  // 90s test-card bars.
  const bars = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];
  const w = SCREEN_W / bars.length;
  bars.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(i * w), 0, Math.ceil(w), 120);
  });
  ctx.fillStyle = '#101018';
  ctx.fillRect(0, 120, SCREEN_W, SCREEN_H - 120);

  ctx.fillStyle = '#000';
  ctx.fillRect(72, 44, 240, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SILLY POINT', SCREEN_W / 2, 65);

  ctx.font = '10px monospace';
  ctx.fillStyle = '#f2c230';
  ctx.fillText('PLEASE STAND BY', SCREEN_W / 2, 146);
  ctx.fillStyle = Math.floor(t / 500) % 2 === 0 ? '#e04040' : '#101018';
  ctx.fillText('● LIVE SOON', SCREEN_W / 2, 166);
  ctx.fillStyle = '#707080';
  ctx.fillText(`v${__APP_VERSION__} · ${__BUILD_HASH__}`, SCREEN_W / 2, 200);
  requestAnimationFrame(draw);
}

window.addEventListener('resize', fit);
fit();
requestAnimationFrame(draw);
