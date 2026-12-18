/**
 * Sprite sheet for the single-skin view: every body frame at every wear
 * stage, magnified with nearest neighbour, plus the tiny-size look, the glow,
 * the mini (Splitter) and the orbit sprites, so artists and QA can read the pixels.
 */
import { classDiameter } from '../skins/body';
import type { SkinDef } from '../skins/types';
import { domCanvas, SkinSprites, type SpriteCanvas } from '../ui/skins/sprites';
import { WEAR_STAGES } from '../ui/skins/wear';
import { LAB_BG } from './box';

/** Ball size the sheet renders at (device px), then magnified. */
const SHEET_D = 24;
const ZOOM = 4;
const TINY_D = 4;

export function drawSheet(def: SkinDef, cssW: number, dpr: number): HTMLCanvasElement {
  const big = new SkinSprites(def, domCanvas);
  big.setCell(Math.round(SHEET_D / classDiameter(def.cls)));
  const tiny = new SkinSprites(def, domCanvas);
  tiny.setCell(Math.max(1, Math.round(TINY_D / classDiameter(def.cls))));
  const frames = big.body.length / WEAR_STAGES;
  const cellW = (SHEET_D + 4) * ZOOM;
  const W = Math.round(cssW * dpr);
  const perRow = Math.max(1, Math.floor((W - 8) / (cellW + 8)));
  const items: { label: string; img: SpriteCanvas; zoom: number }[] = [];
  for (let f = 0; f < frames; f++) for (let w = 0; w < WEAR_STAGES; w++) items.push({ label: `f${f + 1} w${w}`, img: big.body[f * WEAR_STAGES + w]!, zoom: ZOOM });
  items.push({ label: `${TINY_D}px`, img: tiny.lodBody[0]!, zoom: ZOOM * 3 });
  if (big.glow) items.push({ label: 'glow', img: big.glow, zoom: 2 });
  if (big.mini.length > 0) items.push({ label: 'mini', img: big.mini[0]!, zoom: ZOOM });
  big.orbit.forEach((o, i) => items.push({ label: `orbit ${i + 1}`, img: o, zoom: ZOOM * 2 }));
  const rowH = cellW + 30;
  const c = document.createElement('canvas');
  c.className = 'sheet';
  c.width = W;
  c.height = Math.ceil(items.length / perRow) * rowH + 8;
  c.style.width = `${W / dpr}px`;
  c.style.height = `${c.height / dpr}px`;
  const g = c.getContext('2d')!;
  g.fillStyle = LAB_BG;
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingEnabled = false;
  g.font = `${Math.round(11 * dpr)}px system-ui, sans-serif`;
  items.forEach((it, k) => {
    const x = 8 + (k % perRow) * (cellW + 8);
    const y = 8 + Math.floor(k / perRow) * rowH;
    const z = Math.max(1, Math.min(it.zoom, Math.floor(cellW / Math.max(1, it.img.width))));
    const w = it.img.width * z;
    const h = it.img.height * z;
    g.drawImage(it.img as CanvasImageSource, x + Math.round((cellW - w) / 2), y + Math.round((cellW - h) / 2), w, h);
    g.fillStyle = '#9a91b8';
    g.fillText(it.label, x, y + cellW + 18);
  });
  return c;
}
