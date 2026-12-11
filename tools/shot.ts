/**
 * Screenshot a page in headless Chromium (works without a visible browser).
 *
 *   npx tsx tools/shot.ts <url> <out.png> [--size 852x393] [--dpr 3] [--touch] [--wait 800]
 *       [--keys "ArrowLeft,KeyZ"] [--touches "x,y;x,y"]
 *
 * --touches holds several fingers down at once (CSS px) before the screenshot, to check multi-touch.
 * Console errors are printed, and make the process exit non-zero.
 */
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const url = args[0];
const out = args[1];
if (!url || !out) {
  console.error('usage: tsx tools/shot.ts <url> <out.png> [--size WxH] [--dpr N] [--touch] [--wait ms] [--keys a,b] [--touches "x,y;x,y"]');
  process.exit(2);
}
function opt(name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
const [w, h] = (opt('--size') ?? '1280x720').split('x').map(Number) as [number, number];
const dpr = Number(opt('--dpr') ?? '1');
const touch = args.includes('--touch');
const wait = Number(opt('--wait') ?? '800');

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch });
const page = await context.newPage();
const errors: string[] = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(wait);

const keys = opt('--keys');
if (keys) {
  for (const k of keys.split(',')) await page.keyboard.down(k);
  await page.waitForTimeout(150);
}
const touches = opt('--touches');
if (touches) {
  const points = touches.split(';').map((p, i) => {
    const [x, y] = p.split(',').map(Number) as [number, number];
    return { x, y, id: i + 1 };
  });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
  await page.waitForTimeout(200);
}
await page.screenshot({ path: out });
if (errors.length) {
  console.error('Console errors:\n' + errors.join('\n'));
}
await browser.close();
process.exit(errors.length ? 1 : 0);
