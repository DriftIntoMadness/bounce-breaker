/**
 * Skin lab (docs/specs/skins.md §7): every skin of a class bouncing in small
 * boxes at three sizes, with name, rarity, flavour and the validator result.
 * URL parameters: see params.ts. `window.__skinlab` reports state for tests.
 */
import './lab.css';
import { Rng } from '../core/rng';
import { classDiameter } from '../skins/body';
import { RARITY_COLOR } from '../skins/catalog';
import { EXAMPLE_SKINS, skinById, skinsOfClass } from '../skins/index';
import { SKIN_CLASSES, type SkinDef } from '../skins/types';
import { errorCount, validateSkin, warningCount } from '../skins/validate';
import { skinText } from '../text/skins/index';
import { LabBox } from './box';
import { drawSheet } from './sheet';
import { labQuery, LAB_SIZES, parseLabParams, SIZE_PX, type LabSize } from './params';

interface LabState {
  ready: boolean;
  frozen: boolean;
  time: number;
  frames: number;
  fps: number;
  boxes: number;
  particles: number;
  skins: { id: string; errors: number; warnings: number }[];
}

const SIZE_LABEL: Record<LabSize, string> = { tiny: 'Tiny', normal: 'Normal', closeup: 'Close-up', huge: 'Huge' };
const STEP = 1 / 60;

const params = parseLabParams(location.search);
const state: LabState = { ready: false, frozen: false, time: 0, frames: 0, fps: 0, boxes: 0, particles: 0, skins: [] };
(window as unknown as { __skinlab: LabState }).__skinlab = state;

const root = document.getElementById('lab')!;
const dpr = window.devicePixelRatio || 1;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function link(label: string, change: Record<string, string | null>, active: boolean): HTMLAnchorElement {
  const a = el('a', active ? 'chip on' : 'chip', label);
  a.href = labQuery(location.search, change);
  return a;
}

// ------------------------------------------------------------------ header

const head = el('header', 'head');
head.append(el('h1', '', 'Skin lab'));
const tabs = el('nav', 'row');
for (const c of SKIN_CLASSES) tabs.append(link(c, { cls: c, skin: null, stress: null }, c === params.cls));
head.append(tabs);
const sizes = el('nav', 'row');
for (const s of LAB_SIZES) sizes.append(link(SIZE_LABEL[s], { size: s }, s === params.size));
sizes.append(link(params.stress > 0 ? `Stress ${params.stress} (on)` : 'Stress 300', params.stress > 0 ? { stress: null } : { stress: '300' }, params.stress > 0));
if (params.skin) sizes.append(link('All skins', { skin: null, stress: null }, false));
head.append(sizes);
const fpsEl = el('div', 'fps', '');
head.append(fpsEl);
root.append(head);

// ------------------------------------------------------------------ skins

const classSkins: SkinDef[] = [...skinsOfClass(params.cls), ...EXAMPLE_SKINS.filter((s) => s.cls === params.cls)];
// Order: Default, examples, box skins, achievement skins.
const srcOrder = { default: 0, example: 1, box: 2, achievement: 3 } as const;
classSkins.sort((a, b) => srcOrder[a.source] - srcOrder[b.source]);

let shown: SkinDef[];
const single = params.skin !== null ? skinById(params.skin) : undefined;
if (params.skin !== null && !single) {
  root.append(el('p', 'note err', `Unknown skin id "${params.skin}".`));
  shown = [];
} else if (single) shown = [single];
else if (params.stress > 0) shown = [[...classSkins].reverse().find((s) => s.rarity === 'legendary') ?? classSkins[classSkins.length - 1]!];
else shown = classSkins;

const big = single !== undefined || params.stress > 0;
const grid = el('main', big ? 'grid big' : 'grid');
root.append(grid);

const boxes: LabBox[] = [];
const visible: boolean[] = [];
const cellPx = (s: SkinDef): number => Math.max(1, Math.round(SIZE_PX[params.size] / classDiameter(s.cls)));

shown.forEach((s, k) => {
  const card = el('section', 'card');
  card.style.borderColor = RARITY_COLOR[s.rarity];
  const canvas = el('canvas', 'box');
  card.append(canvas);
  const text = skinText(s.id);
  const title = el('div', 'title');
  const rar = el('span', 'rarity', s.source === 'default' ? 'default' : s.source === 'example' ? `${s.rarity} (example)` : s.source === 'achievement' ? `${s.rarity} · achievement` : s.rarity);
  rar.style.color = RARITY_COLOR[s.rarity];
  title.append(el('b', '', text?.name ?? '(no name)'), rar);
  card.append(title);
  card.append(el('div', 'flavour', text?.flavour ?? ''));
  const rep = validateSkin(s, text ?? null);
  const e = errorCount(rep.issues);
  const w = warningCount(rep.issues);
  state.skins.push({ id: s.id, errors: e, warnings: w });
  const v = el('details', e > 0 ? 'check err' : w > 0 ? 'check warn' : 'check ok');
  const sum = el('summary', '', `${e > 0 ? `${e} error${e > 1 ? 's' : ''}` : w > 0 ? `${w} warning${w > 1 ? 's' : ''}` : 'valid'} · hue ${Math.round(rep.familyShare * 100)}% · ${s.id}`);
  v.append(sum);
  const ul = el('ul', '');
  for (const i of rep.issues) ul.append(el('li', i.severity, i.msg));
  if (rep.issues.length === 0) ul.append(el('li', 'info', 'No issues.'));
  v.append(ul);
  card.append(v);
  if (!big) {
    const a = el('a', 'open', 'open big');
    a.href = labQuery(location.search, { skin: s.id, stress: null });
    card.append(a);
  }
  grid.append(card);
  if (single) card.append(drawSheet(s, Math.min(root.clientWidth - 40, 520), dpr));

  // Canvas size: device px from the CSS box (whole numbers).
  // #lab has 12 px padding each side; a card adds 6 px padding + 2 px border per side; 4 px gaps.
  const avail = Math.min(root.clientWidth, 900) - 24;
  const perRow = avail >= 600 ? 3 : 2;
  const cssW = big ? Math.min(avail - 16, 520) : Math.floor((avail - 4 * (perRow - 1)) / perRow) - 16;
  const cssH = Math.round(cssW * (big ? 0.85 : 0.72));
  canvas.style.width = `${cssW}px`;
  if (!big) card.style.width = `${cssW + 16}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const rng = new Rng((params.seed * 1000 + k) >>> 0);
  const n = params.stress > 0 ? params.stress : 1;
  boxes.push(new LabBox(canvas, s, cellPx(s), n, rng, params.stress > 0 ? 400 : 160));
  visible.push(true);
});

// Only draw boxes on screen (phones), except when freezing for screenshots.
if (params.freeze === null && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const i = boxes.findIndex((b) => b.canvas === en.target);
      if (i >= 0) visible[i] = en.isIntersecting;
    }
  });
  for (const b of boxes) io.observe(b.canvas);
}
state.boxes = boxes.length;

// ------------------------------------------------------------------ loop

let last = -1;
let fpsFrames = 0;
let fpsT0 = performance.now();

function frame(ts: number): void {
  const dt = last < 0 ? STEP : Math.min(0.05, (ts - last) / 1000);
  last = ts;
  state.time += dt;
  state.frames++;
  let parts = 0;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i]!;
    b.step(dt);
    if (visible[i]) b.draw(dt);
    parts += b.r.particles.count;
  }
  state.particles = parts;
  fpsFrames++;
  const now = performance.now();
  if (now - fpsT0 >= 500) {
    state.fps = Math.round((fpsFrames * 1000) / (now - fpsT0));
    fpsFrames = 0;
    fpsT0 = now;
    fpsEl.textContent = `${state.fps} FPS · ${boxes.length} box${boxes.length === 1 ? '' : 'es'} · ${params.stress > 0 ? `${params.stress} balls · ` : ''}particles ${parts} · ${SIZE_PX[params.size]} px balls`;
  }
  state.ready = true;
  requestAnimationFrame(frame);
}

if (params.freeze !== null) {
  // Deterministic: run the fixed 1/60 s steps straight away (every step drawn, so effects advance), then stop.
  const steps = Math.round(params.freeze / STEP);
  for (let s = 0; s < steps; s++) {
    state.time += STEP;
    for (const b of boxes) {
      b.step(STEP);
      b.draw(STEP);
    }
  }
  state.frames = steps;
  state.ready = true;
  state.frozen = true;
  fpsEl.textContent = `frozen at ${params.freeze} s · seed ${params.seed}`;
} else {
  requestAnimationFrame(frame);
}
