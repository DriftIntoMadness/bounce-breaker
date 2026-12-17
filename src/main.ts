import { parseDebugOptions } from './core/debug';
import { fitCellSize } from './core/layout';
import { Rng } from './core/rng';

declare const __BUILD_TIME__: string;

// Phase 1 placeholder: proves the canvas, touch input, pixel scaling and the
// deploy pipeline work on a phone. Replaced by the real game in phase 2.

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: false })!;

const BG = '#14101f';
const FRAME = '#3b3156';

// A small original pixel picture (a heart) to check that cells stay crisp.
const PALETTE: Record<string, string> = {
  r: '#e8344a',
  d: '#a01c34',
  w: '#ffd6dc',
};
const PICTURE = [
  '..rr...rr..',
  '.rwrr.rrrr.',
  'rwrrrrrrrrd',
  'rrrrrrrrrrd',
  'rrrrrrrrrdd',
  '.rrrrrrrdd.',
  '..rrrrrdd..',
  '...rrrdd...',
  '....rdd....',
  '.....d.....',
];

const debug = parseDebugOptions(window.location.search, (Math.random() * 2 ** 32) >>> 0);
const rng = new Rng(debug.seed);

// Exposed for automated tests (Playwright reads fps and taps).
const stats = { fps: 0, frames: 0, taps: 0, seed: debug.seed };
(window as unknown as { __game: typeof stats }).__game = stats;

let dpr = 1;
let width = 0;
let height = 0;

// Ball in device pixels.
const ball = { x: 0, y: 0, vx: 0, vy: 0, r: 0 };
let autoplayTimer = 0;

function resize(): void {
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  width = Math.floor(window.innerWidth * dpr);
  height = Math.floor(window.innerHeight * dpr);
  canvas.width = width;
  canvas.height = height;
  ctx.imageSmoothingEnabled = false;
  ball.r = Math.round(8 * dpr);
  if (ball.x === 0 && ball.y === 0) {
    ball.x = width / 2;
    ball.y = height * 0.72;
  }
  ball.x = Math.min(Math.max(ball.x, ball.r), width - ball.r);
  ball.y = Math.min(Math.max(ball.y, ball.r), height - ball.r);
}

function launchToward(clientX: number, clientY: number): void {
  const tx = clientX * dpr;
  const ty = clientY * dpr;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = 900 * dpr; // device px per second
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  stats.taps++;
}

canvas.addEventListener(
  'touchstart',
  (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    if (t) launchToward(t.clientX, t.clientY);
  },
  { passive: false },
);
canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
canvas.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
canvas.addEventListener('mousedown', (e) => launchToward(e.clientX, e.clientY));
document.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('resize', resize);

function update(dt: number): void {
  if (debug.autoplay) {
    autoplayTimer -= dt;
    if (autoplayTimer <= 0) {
      autoplayTimer = 1.5;
      launchToward(rng.range(0, width / dpr), rng.range(0, height / dpr));
    }
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.x < ball.r) {
    ball.x = ball.r;
    ball.vx = Math.abs(ball.vx);
  } else if (ball.x > width - ball.r) {
    ball.x = width - ball.r;
    ball.vx = -Math.abs(ball.vx);
  }
  if (ball.y < ball.r) {
    ball.y = ball.r;
    ball.vy = Math.abs(ball.vy);
  } else if (ball.y > height - ball.r) {
    ball.y = height - ball.r;
    ball.vy = -Math.abs(ball.vy);
  }
  // Gentle slowdown so the placeholder ball comes to rest.
  const drag = Math.pow(0.6, dt);
  ball.vx *= drag;
  ball.vy *= drag;
}

function drawText(text: string, x: number, y: number, sizeCss: number, color: string): void {
  ctx.fillStyle = color;
  ctx.font = `bold ${Math.round(sizeCss * dpr)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, Math.round(x), Math.round(y));
}

function render(): void {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);

  // Pixel picture, scaled to whole-number cells.
  const cols = PICTURE[0]!.length;
  const rows = PICTURE.length;
  const cell = Math.min(fitCellSize(width, cols, Math.round(width * 0.22)), Math.round(28 * dpr));
  const gx = Math.round((width - cols * cell) / 2);
  const gy = Math.round(height * 0.2);
  ctx.fillStyle = FRAME;
  ctx.fillRect(gx - cell, gy - cell, (cols + 2) * cell, (rows + 2) * cell);
  ctx.fillStyle = BG;
  ctx.fillRect(gx, gy, cols * cell, rows * cell);
  for (let y = 0; y < rows; y++) {
    const row = PICTURE[y]!;
    for (let x = 0; x < cols; x++) {
      const color = PALETTE[row[x]!];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(gx + x * cell, gy + y * cell, cell, cell);
    }
  }

  const titleY = gy + (rows + 2) * cell + 40 * dpr;
  drawText('BOUNCE BREAKER', width / 2, titleY, 26, '#ffffff');
  drawText('coming soon', width / 2, titleY + 32 * dpr, 14, '#a99cc9');
  drawText(stats.taps === 0 ? 'tap anywhere to throw the ball' : `taps: ${stats.taps}`, width / 2, titleY + 64 * dpr, 13, '#7e70a3');

  // Ball (square-ish pixel ball).
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(Math.round(ball.x), Math.round(ball.y), ball.r, 0, Math.PI * 2);
  ctx.fill();

  drawText(`phase 1 · build ${__BUILD_TIME__.slice(0, 16).replace('T', ' ')} UTC`, width / 2, height - 24 * dpr, 10, '#5a4f78');
}

let last = performance.now();
let fpsWindowStart = last;
let fpsWindowFrames = 0;
function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 1 / 20) * debug.speed;
  last = now;
  stats.frames++;
  fpsWindowFrames++;
  if (now - fpsWindowStart >= 1000) {
    stats.fps = Math.round((fpsWindowFrames * 1000) / (now - fpsWindowStart));
    fpsWindowStart = now;
    fpsWindowFrames = 0;
  }
  update(dt);
  render();
  requestAnimationFrame(frame);
}

resize();
requestAnimationFrame(frame);
