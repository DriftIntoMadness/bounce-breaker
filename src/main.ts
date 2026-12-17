import { parseDebugOptions } from './core/debug';
import { FixedStepClock, STEP } from './core/loop';
import { Rng } from './core/rng';
import { computePlaceholderLayout, type PlaceholderLayout } from './placeholder-layout';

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
const COLS = PICTURE[0]!.length;
const ROWS = PICTURE.length;

const FOOTER = `phase 1 · build ${__BUILD_TIME__.slice(0, 16).replace('T', ' ')} UTC`;
const HINT = 'tap anywhere to throw the ball';

const debug = parseDebugOptions(window.location.search, (Math.random() * 2 ** 32) >>> 0);
const rng = new Rng(debug.seed);
const clock = new FixedStepClock();

// Exposed for automated tests (Playwright reads fps, taps and layout).
const stats = { fps: 0, frames: 0, taps: 0, seed: debug.seed, layout: null as PlaceholderLayout | null };
(window as unknown as { __game: typeof stats }).__game = stats;

/** Canvas backing-store size in device pixels, and device px per CSS px. */
let width = 0;
let height = 0;
let scale = 1;
let layout: PlaceholderLayout = computePlaceholderLayout(1, 1, 1, 0, COLS, ROWS);

// Ball in device pixels. prevX/prevY = position before the last step (for interpolation).
const ball = { x: 0, y: 0, prevX: 0, prevY: 0, vx: 0, vy: 0, r: 0 };
let autoplayTimer = 0;
const DRAG_PER_STEP = Math.pow(0.6, STEP);

function readSafeBottomCss(): number {
  const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom'));
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/** Applies a new backing-store size (device px) for a canvas `cssWidth` CSS px wide. */
function applySize(w: number, h: number, cssWidth: number): void {
  if (w <= 0 || h <= 0 || cssWidth <= 0) return; // hidden / not laid out yet
  const oldScale = scale;
  scale = w / cssWidth;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  width = w;
  height = h;
  ctx.imageSmoothingEnabled = false;
  layout = computePlaceholderLayout(w, h, scale, readSafeBottomCss(), COLS, ROWS);
  stats.layout = layout;

  ball.r = Math.round(8 * scale);
  if (ball.x === 0 && ball.y === 0) {
    // Start in free space: below the text in portrait, beside the picture in landscape.
    ball.x = width > height ? width * 0.82 : width / 2;
    ball.y = width > height ? height / 2 : height * 0.72;
  } else if (oldScale !== scale) {
    // Zoom / DPR change: keep the ball in the same place on screen.
    const k = scale / oldScale;
    ball.x *= k;
    ball.y *= k;
    ball.vx *= k;
    ball.vy *= k;
  }
  ball.x = Math.min(Math.max(ball.x, ball.r), width - ball.r);
  ball.y = Math.min(Math.max(ball.y, ball.r), height - ball.r);
  ball.prevX = ball.x;
  ball.prevY = ball.y;
}

// Size the backing store from the exact device-pixel box when the browser
// reports it, so whole-number cells stay crisp on fractional DPR (e.g. 2.625).
let useDeviceBox = true;
const resizeObserver = new ResizeObserver((entries) => {
  const entry = entries[entries.length - 1];
  if (!entry) return;
  const cssW = entry.contentRect.width;
  const cssH = entry.contentRect.height;
  const dpr = window.devicePixelRatio || 1;
  const box = (entry.devicePixelContentBoxSize as ReadonlyArray<ResizeObserverSize> | undefined)?.[0];
  // Trust the exact box only if it agrees with CSS size x DPR (to within pixel
  // snapping). Emulated DPR (DevTools / Playwright) reports CSS px here.
  if (box && Math.abs(box.inlineSize - cssW * dpr) <= 2 && Math.abs(box.blockSize - cssH * dpr) <= 2) {
    applySize(box.inlineSize, box.blockSize, cssW);
  } else {
    applySize(Math.round(cssW * dpr), Math.round(cssH * dpr), cssW);
  }
});

function observeCanvas(): void {
  // Re-observing makes the observer report the current size again.
  resizeObserver.disconnect();
  if (useDeviceBox) {
    try {
      resizeObserver.observe(canvas, { box: 'device-pixel-content-box' });
      return;
    } catch {
      useDeviceBox = false; // e.g. Safari
    }
  }
  resizeObserver.observe(canvas);
}

// DPR changes (browser zoom, moving to another screen) don't always resize the
// canvas in CSS px, so watch the resolution too. The query only matches the
// current DPR, so it is re-armed after every change.
let dprQuery: MediaQueryList | null = null;
function watchDpr(): void {
  dprQuery?.removeEventListener('change', onDprChange);
  dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
  dprQuery.addEventListener('change', onDprChange);
}
function onDprChange(): void {
  watchDpr();
  observeCanvas();
}

/** Throws the ball toward a point given in device pixels. */
function launchToward(tx: number, ty: number): void {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = 900 * scale; // device px per second
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  stats.taps++;
}

// One input path for touch, pen and mouse: every pointerdown is one tap
// (two fingers = two taps).
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (e.button !== 0) return; // ignore right / middle mouse buttons
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  launchToward((e.clientX - rect.left) * (canvas.width / rect.width), (e.clientY - rect.top) * (canvas.height / rect.height));
});
// Touch events are only blocked (no input handling) so the page never
// scrolls, zooms or double-tap-zooms, also on browsers that ignore touch-action.
const blockTouch = (e: TouchEvent): void => e.preventDefault();
canvas.addEventListener('touchstart', blockTouch, { passive: false });
canvas.addEventListener('touchmove', blockTouch, { passive: false });
canvas.addEventListener('touchend', blockTouch, { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());

let resyncClock = false;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') resyncClock = true;
});

function update(dt: number): void {
  if (debug.autoplay) {
    autoplayTimer -= dt;
    if (autoplayTimer <= 0) {
      autoplayTimer = 1.5;
      launchToward(rng.range(0, width), rng.range(0, height));
    }
  }
  ball.prevX = ball.x;
  ball.prevY = ball.y;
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
  ball.vx *= DRAG_PER_STEP;
  ball.vy *= DRAG_PER_STEP;
}

function drawText(text: string, x: number, y: number, font: string, color: string): void {
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

// Counter text only changes when taps change (no string building every frame).
let counterText = HINT;
let counterTaps = 0;

function render(alpha: number): void {
  const l = layout;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);

  // Pixel picture, whole-number cells, framed by one cell on each side.
  const cell = l.cell;
  const gx = l.pictureX;
  const gy = l.pictureY;
  ctx.fillStyle = FRAME;
  ctx.fillRect(gx - cell, gy - cell, (COLS + 2) * cell, (ROWS + 2) * cell);
  ctx.fillStyle = BG;
  ctx.fillRect(gx, gy, COLS * cell, ROWS * cell);
  for (let y = 0; y < ROWS; y++) {
    const row = PICTURE[y]!;
    for (let x = 0; x < COLS; x++) {
      const color = PALETTE[row[x]!];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(gx + x * cell, gy + y * cell, cell, cell);
    }
  }

  if (stats.taps !== counterTaps) {
    counterTaps = stats.taps;
    counterText = `taps: ${stats.taps}`;
  }
  drawText('BOUNCE BREAKER', l.centerX, l.titleY, l.titleFont, '#ffffff');
  drawText('coming soon', l.centerX, l.soonY, l.soonFont, '#a99cc9');
  drawText(counterText, l.centerX, l.counterY, l.counterFont, '#7e70a3');

  // Ball, interpolated between the last two physics steps.
  const bx = ball.prevX + (ball.x - ball.prevX) * alpha;
  const by = ball.prevY + (ball.y - ball.prevY) * alpha;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(Math.round(bx), Math.round(by), ball.r, 0, Math.PI * 2);
  ctx.fill();

  drawText(FOOTER, l.centerX, l.footerY, l.footerFont, '#5a4f78');
}

let last = performance.now();
let fpsWindowStart = last;
let fpsWindowFrames = 0;
function frame(now: number): void {
  if (resyncClock) {
    // Back from the background: forget the time spent away and start a fresh FPS window.
    resyncClock = false;
    last = now;
    fpsWindowStart = now;
    fpsWindowFrames = 0;
    clock.reset();
  }
  const steps = clock.advance((now - last) / 1000, debug.speed);
  last = now;
  stats.frames++;
  fpsWindowFrames++;
  if (now - fpsWindowStart >= 1000) {
    stats.fps = Math.round((fpsWindowFrames * 1000) / (now - fpsWindowStart));
    fpsWindowStart = now;
    fpsWindowFrames = 0;
  }
  for (let i = 0; i < steps; i++) update(STEP);
  render(clock.alpha);
  requestAnimationFrame(frame);
}

// First size synchronously so the first frame is right; the observer then
// corrects it to the exact device-pixel size.
{
  const dpr = window.devicePixelRatio || 1;
  applySize(Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr), canvas.clientWidth);
}
observeCanvas();
watchDpr();
requestAnimationFrame(frame);
