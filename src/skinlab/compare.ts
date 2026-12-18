/**
 * Before / after sheets for engine changes (skin lab `?compare=…`):
 *   compare=body&cls=<class|all>&px=10   frame 1 of every body: old (nearest, circle outline) vs new
 *                                        (dominant downscale, shape outline), on dark and light
 *   compare=wear&cls=<class|all>&px=10   wear stages 0–3: old (grey overlay) vs new (HSL lightness)
 *   compare=fx&cls=<class|all>&px=10     epic / legendary skins after bounce + break: old vs new
 *                                        (glow reach / fade, effect size floor)
 * Everything magnified with nearest neighbour. Sets window.__skinlab.frozen when drawn.
 */
import { Rng } from '../core/rng';
import { classDiameter } from '../skins/body';
import { RARITY_COLOR, RARITY_RANK } from '../skins/catalog';
import { EXAMPLE_SKINS, skinsOfClass } from '../skins/index';
import { SKIN_CLASSES, type SkinClass, type SkinDef } from '../skins/types';
import { skinText } from '../text/skins/index';
import { SkinRenderer } from '../ui/skins/engine';
import { domCanvas, NEW_STYLE, OLD_STYLE, SkinSprites, type SpriteCanvas, type SpriteStyle } from '../ui/skins/sprites';
import { WEAR_STAGES } from '../ui/skins/wear';

const DARK = '#14101f';
const LIGHT = '#e9e5f2';
const INK = '#cfc8e6';

const q = new URLSearchParams(location.search);
const mode = q.get('compare') ?? 'body';
const clsArg = q.get('cls') ?? 'all';
const px = Math.max(3, Math.min(48, Number(q.get('px')) || 10));
const classes: SkinClass[] = SKIN_CLASSES.includes(clsArg as SkinClass) ? [clsArg as SkinClass] : [...SKIN_CLASSES];
const dpr = window.devicePixelRatio || 1;
const root = document.getElementById('lab')!;
const state = { ready: false, frozen: false, mode, px, skins: 0 };
(window as unknown as { __skinlab: typeof state }).__skinlab = state;

let skins: SkinDef[] = classes.flatMap((c) => [...skinsOfClass(c), ...EXAMPLE_SKINS.filter((s) => s.cls === c)]);
if (mode === 'fx') skins = skins.filter((s) => RARITY_RANK[s.rarity] >= 3 || s.source === 'default');
// Optional slice for close looks: &from=<index>&count=<n>.
const from = Math.max(0, Number(q.get('from')) || 0);
const count = Number(q.get('count')) || skins.length;
skins = skins.slice(from, from + count);
state.skins = skins.length;

const cellFor = (s: SkinDef): number => Math.max(1, Math.round(px / classDiameter(s.cls)));

function sprites(s: SkinDef, style: SpriteStyle): SkinSprites {
  const sp = new SkinSprites(s, domCanvas, style);
  sp.setCell(cellFor(s));
  return sp;
}

/** Zoom so a sprite of the ball size fills ~40 css px (two skins per row on a phone-width page). */
const zoom = Math.max(2, Math.floor((40 * dpr) / (px + 2)));

function blit(g: CanvasRenderingContext2D, img: SpriteCanvas, x: number, y: number, z: number, bg: string): void {
  const w = img.width * z;
  const h = img.height * z;
  g.fillStyle = bg;
  g.fillRect(x, y, (px + 2) * z, (px + 2) * z);
  g.drawImage(img as CanvasImageSource, x + Math.round(((px + 2) * z - w) / 2), y + Math.round(((px + 2) * z - h) / 2), w, h);
}

const title = document.createElement('h1');
title.textContent = `Before / after: ${mode} · ${px} px · ${classes.length === 1 ? classes[0] : 'all classes'}`;
root.append(title);
const legend = document.createElement('p');
legend.className = 'fps';
legend.textContent =
  mode === 'body'
    ? 'Each skin: before | after on dark, then before | after on light. Before = nearest neighbour + circle outline; after = nearest + detail rescue (lost 1-px colours come back) + outline following the shape.'
    : mode === 'wear'
      ? 'Each skin: wear 0–3 before (grey overlay), then wear 0–3 after (HSL lightness, hue kept).'
      : 'Each skin after a bounce and a pixel break: before | after (glow reach ≥ 8 px with a flatter fade; effects sized from ≥ 0.65 cells, stamps ≥ 3 px).';
root.append(legend);

const W = Math.round(Math.min(root.clientWidth - 24, 1000) * dpr);
const slot = (px + 2) * zoom;
const gap = Math.round(4 * dpr);
const perSkin = mode === 'body' ? 4 : mode === 'wear' ? 8 : 2;
const fxBox = Math.round(px * 7);
const fxZoom = Math.max(2, Math.floor((W / 2 - gap * 3) / (2 * fxBox)));
const cellW = mode === 'fx' ? 2 * fxBox * fxZoom + gap : perSkin * slot + (perSkin - 1) * gap;
const cellH = (mode === 'fx' ? fxBox * fxZoom : slot) + Math.round(16 * dpr);
const perRow = Math.max(1, Math.floor((W + gap * 3) / (cellW + gap * 3)));
const canvas = document.createElement('canvas');
canvas.width = W;
canvas.height = Math.ceil(skins.length / perRow) * (cellH + gap * 2) + gap;
canvas.style.width = `${W / dpr}px`;
canvas.style.height = `${canvas.height / dpr}px`;
root.append(canvas);
const g = canvas.getContext('2d')!;
g.fillStyle = '#1c1630';
g.fillRect(0, 0, canvas.width, canvas.height);
g.imageSmoothingEnabled = false;
g.font = `${Math.round(10 * dpr)}px system-ui, sans-serif`;

function fxFrame(s: SkinDef, style: SpriteStyle): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = fxBox;
  c.height = fxBox;
  const x = c.getContext('2d')!;
  const r = new SkinRenderer({ rand: new Rng(7), particles: 200, style });
  r.setSkins([s]);
  const cell = cellFor(s);
  r.setCell(cell);
  const cx = fxBox / 2 / cell;
  const cy = fxBox / 2 / cell;
  for (let k = 0; k <= 60; k++) {
    const t = k / 60;
    if (k === 46) r.bounce(0, cx, cy, -1, 0);
    if (k === 50) r.pixelBreak(0, cx + 0.8, cy);
    r.begin(t);
    r.add(0, cx, cy, 1, 0, 0.55, 0, 0, 0, 1, 0);
    r.update(1 / 60);
  }
  x.fillStyle = DARK;
  x.fillRect(0, 0, fxBox, fxBox);
  r.drawTrails(x, 0, 0);
  r.drawBodies(x, 0, 0);
  r.drawEffects(x, 0, 0);
  return c;
}

skins.forEach((s, k) => {
  const x0 = gap * 2 + (k % perRow) * (cellW + gap * 3);
  const y0 = gap + Math.floor(k / perRow) * (cellH + gap * 2);
  if (mode === 'body') {
    const a = sprites(s, OLD_STYLE);
    const b = sprites(s, NEW_STYLE);
    blit(g, a.body[0]!, x0, y0, zoom, DARK);
    blit(g, b.body[0]!, x0 + slot + gap, y0, zoom, DARK);
    blit(g, a.body[0]!, x0 + 2 * (slot + gap), y0, zoom, LIGHT);
    blit(g, b.body[0]!, x0 + 3 * (slot + gap), y0, zoom, LIGHT);
  } else if (mode === 'wear') {
    const a = sprites(s, OLD_STYLE);
    const b = sprites(s, NEW_STYLE);
    for (let w = 0; w < WEAR_STAGES; w++) {
      blit(g, a.body[w]!, x0 + w * (slot + gap), y0, zoom, DARK);
      blit(g, b.body[w]!, x0 + (WEAR_STAGES + w) * (slot + gap), y0, zoom, DARK);
    }
  } else {
    const a = fxFrame(s, OLD_STYLE);
    const b = fxFrame(s, NEW_STYLE);
    g.drawImage(a, x0, y0, fxBox * fxZoom, fxBox * fxZoom);
    g.drawImage(b, x0 + fxBox * fxZoom + gap, y0, fxBox * fxZoom, fxBox * fxZoom);
  }
  g.fillStyle = RARITY_COLOR[s.rarity];
  g.fillRect(x0, y0 + cellH - Math.round(12 * dpr), Math.round(6 * dpr), Math.round(6 * dpr));
  g.fillStyle = INK;
  g.fillText(`${skinText(s.id)?.name ?? s.id}  (${s.id})`, x0 + Math.round(9 * dpr), y0 + cellH - Math.round(5 * dpr));
});

state.ready = true;
state.frozen = true;
