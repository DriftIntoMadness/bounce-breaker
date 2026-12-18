/**
 * Box opening overlay (docs/specs/skins.md §2, "the wow moment"): the box
 * shakes and glows, the glow builds up to the rarity colour (rarer = longer,
 * bigger burst, more chime steps, vibration for epic / legendary), then the
 * skin bounces large with its trail and effects, with its name, flavour,
 * rarity and class. Equip / Done (and "Open next" while boxes wait).
 */
import { BOX_BUILDUP_S, BOX_SKIP_AFTER_S, BOX_VIBRATE_MS, RARITIES, type Rarity, type SkinClassKey } from '../../config/skins';
import { formatNumber } from '../../game/format';
import type { BoxResult } from '../../game/skinState';
import { skinById } from '../../skins';
import type { SkinDef } from '../../skins/types';
import { RARITY_COLOR } from '../../skins/catalog';
import { STR } from '../../text/strings';
import { SKINS_STR } from '../../text/skinsUi';
import { skinText } from '../../text/skins';
import { button, el, setText } from '../dom';
import { FxRand } from '../fx/rand';
import type { SoundName } from '../sound';
import { RevealBall, REVEAL_MARGIN_PX } from './revealBall';
import { BURST_PARTICLES, oddsLine, pityLine, skinName } from './skinsModel';

export type BoxState = 'closed' | 'ready' | 'building' | 'revealed' | 'saved';

export interface BoxDeps {
  /** Opens one waiting box (applies and saves); null when none is waiting. */
  openBox(): BoxResult | null;
  boxesLeft(): number;
  /** A waiting box may be opened now (false while no new skin can come out: content still landing). */
  canOpen(): boolean;
  /** The equipped skin id of a class. */
  equippedOf(cls: SkinClassKey): string;
  equip(cls: SkinClassKey, id: string): void;
  play(name: SoundName, rate?: number): void;
  /** Sound on while the overlay is open (the menu screens mute it); restore() when it closes. */
  unmute(): void;
  restore(): void;
  /** Vibrates (only when the Vibration setting is on and the player has tapped). */
  vibrate(pattern: readonly number[]): void;
  /** Screen shake setting. */
  shakeOn(): boolean;
}

/** The pixel-art box (16 × 12). */
const BOX_ART = [
  '................',
  '..LLLLLLLLLLLL..',
  '.LllllllGGllllL.',
  '.LllllllGGllllL.',
  '.LLLLLLLGGLLLLL.',
  '..BBBBBBGGBBBB..',
  '..BbbbbbGGbbbB..',
  '..BbbbbbGGbbbB..',
  '..BbbbbbGGbbbB..',
  '..BbbbbbGGbbbB..',
  '..BbbbbbGGbbbB..',
  '..BBBBBBBBBBBB..',
];
const BOX_PAL: Readonly<Record<string, string>> = { L: '#4a2a78', l: '#8f5cd1', B: '#3a1f63', b: '#6b3fa0', G: '#ffc83d' };
const MAX_BURST = 160;
const BURST_LIFE = 1.1;

export class BoxScreen {
  readonly root: HTMLElement;
  state: BoxState = 'closed';
  /** The last result shown (debug API / tests). */
  result: BoxResult | null = null;
  /** Openings started in this session (tests). */
  opened = 0;
  private readonly title: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly boxCanvas: HTMLCanvasElement;
  private readonly fx: HTMLCanvasElement;
  private readonly previewCanvas: HTMLCanvasElement;
  private readonly name: HTMLElement;
  private readonly line: HTMLElement;
  private readonly flavour: HTMLElement;
  private readonly odds: HTMLElement;
  private readonly pity: HTMLElement;
  private readonly openBtn: HTMLButtonElement;
  private readonly equipBtn: HTMLButtonElement;
  private readonly doneBtn: HTMLButtonElement;
  private readonly nextBtn: HTMLButtonElement;
  private onClose: (() => void) | null = null;
  private preview: RevealBall | null = null;
  /** The window was resized / rotated: the reveal frame is measured again on the next frame. */
  private resized = false;
  private rarity: Rarity = 'common';
  private t = 0;
  private dur = 1;
  private chimes = 0;
  private last = -1;
  private raf = 0;
  // Reveal burst (stage device px).
  private readonly bx = new Float32Array(MAX_BURST);
  private readonly by = new Float32Array(MAX_BURST);
  private readonly bvx = new Float32Array(MAX_BURST);
  private readonly bvy = new Float32Array(MAX_BURST);
  private readonly bc = new Uint8Array(MAX_BURST);
  private nb = 0;
  private burstT = 99;
  /** Cosmetic randomness (shake, burst); never the game Rng. */
  private readonly rand = new FxRand();

  constructor(
    parent: HTMLElement,
    private readonly deps: BoxDeps,
  ) {
    this.root = el('div', 'screen overlay skins-overlay box-screen', parent);
    this.root.id = 'box-screen';
    this.root.hidden = true;
    const card = el('div', 'card box-card', this.root);
    this.title = el('h2', 'card-title', card);
    this.title.id = 'box-title';
    this.sub = el('div', 'box-sub', card);
    this.stage = el('div', 'box-stage', card);
    this.stage.id = 'box-stage';
    this.boxCanvas = el('canvas', 'box-art', this.stage);
    this.boxCanvas.id = 'box-art';
    this.previewCanvas = el('canvas', 'box-preview', this.stage);
    this.previewCanvas.id = 'box-preview';
    this.fx = el('canvas', 'box-fx', this.stage);
    this.stage.addEventListener('pointerdown', () => this.skip());
    if (typeof window !== 'undefined') window.addEventListener('resize', () => (this.resized = true));
    this.name = el('div', 'box-name', card);
    this.name.id = 'box-name';
    this.line = el('div', 'box-line', card);
    this.line.id = 'box-line';
    this.flavour = el('div', 'box-flavour', card);
    this.odds = el('div', 'box-odds', card);
    this.odds.id = 'box-odds';
    this.pity = el('div', 'box-odds', card);
    const row = el('div', 'btn-row', card);
    this.openBtn = button('menu-btn primary', row, SKINS_STR.open, () => this.start());
    this.openBtn.id = 'box-open';
    this.equipBtn = button('menu-btn primary', row, SKINS_STR.equip, () => this.equip());
    this.equipBtn.id = 'box-equip';
    this.doneBtn = button('menu-btn', row, SKINS_STR.done, () => this.close());
    this.doneBtn.id = 'box-done';
    this.nextBtn = button('text-btn box-next', card, '', () => this.start());
    this.nextBtn.id = 'box-next';
    drawArt(this.boxCanvas);
  }

  get visible(): boolean {
    return this.state !== 'closed';
  }

  /**
   * Opens the overlay. `ready` (the tutorial box): the box waits for Open; otherwise the opening starts
   * right away (the player already pressed Open). Calls `onClose` when it closes.
   */
  show(ready: boolean, first: boolean, onClose: () => void): void {
    this.onClose = onClose;
    this.root.hidden = false;
    this.deps.unmute();
    setText(this.odds, first ? SKINS_STR.firstBoxOdds : oddsLine());
    setText(this.pity, first ? '' : pityLine());
    this.pity.hidden = first;
    if (ready) {
      this.setState('ready');
      setText(this.title, first ? SKINS_STR.firstBoxTitle : SKINS_STR.boxTitle);
      setText(this.sub, first ? SKINS_STR.firstBoxSub : SKINS_STR.boxesWaiting(this.deps.boxesLeft()));
      this.loop();
    } else {
      this.start();
    }
  }

  /** "Box saved for later": no new skin can come out yet, so the box stays waiting. OK closes. */
  showSaved(onClose: () => void): void {
    this.onClose = onClose;
    this.root.hidden = false;
    this.result = null;
    setText(this.title, SKINS_STR.savedTitle);
    setText(this.sub, SKINS_STR.savedSub);
    setText(this.doneBtn, SKINS_STR.ok);
    this.setState('saved');
    this.loop();
  }

  /** Opens the next waiting box and starts the build-up. */
  private start(): void {
    if (!this.deps.canOpen()) {
      // Shown but nothing to open (no new skin can come out): say so, never a bare overlay.
      if (this.state === 'closed') this.showSaved(this.onClose ?? ((): void => {}));
      else this.updateOpen();
      return;
    }
    const r = this.deps.openBox();
    if (!r) {
      this.close();
      return;
    }
    this.opened++;
    this.result = r;
    this.rarity = r.rarity ?? 'uncommon';
    this.dur = BOX_BUILDUP_S[this.rarity];
    this.t = 0;
    this.chimes = 0;
    this.preview = null;
    setText(this.title, SKINS_STR.boxTitle);
    setText(this.sub, SKINS_STR.tapToOpen);
    setText(this.odds, r.wasTutorial ? SKINS_STR.firstBoxOdds : oddsLine());
    this.setState('building');
    this.loop();
  }

  /** A tap on the box during the build-up jumps to the reveal (after the first BOX_SKIP_AFTER_S). */
  private skip(): void {
    if (this.state === 'building' && this.t >= BOX_SKIP_AFTER_S) this.t = this.dur;
  }

  private setState(s: BoxState): void {
    this.state = s;
    this.root.dataset.state = s;
    const revealed = s === 'revealed';
    const saved = s === 'saved';
    const r = this.result;
    if (!saved) setText(this.doneBtn, SKINS_STR.done);
    this.boxCanvas.hidden = revealed;
    this.previewCanvas.hidden = !revealed || !r || r.skinId === null;
    this.openBtn.hidden = s !== 'ready';
    this.equipBtn.hidden = !revealed || !r || r.skinId === null;
    this.doneBtn.hidden = !revealed && !saved;
    this.name.hidden = !revealed;
    this.line.hidden = !revealed;
    this.flavour.hidden = !revealed;
    this.odds.hidden = revealed || saved;
    this.pity.hidden = revealed || saved || this.pity.textContent === '';
    this.sub.hidden = revealed;
    const left = this.deps.boxesLeft();
    this.nextBtn.hidden = !revealed || left <= 0;
    this.updateOpen();
    if (!revealed) {
      this.boxCanvas.style.filter = '';
      this.boxCanvas.style.transform = '';
    }
  }

  /** Open / Open next: disabled with "New skins coming soon" while no new skin can come out. */
  private updateOpen(): void {
    const ok = this.deps.canOpen();
    this.openBtn.disabled = !ok;
    setText(this.openBtn, ok ? SKINS_STR.open : SKINS_STR.comingSoon);
    this.nextBtn.disabled = !ok;
    setText(this.nextBtn, ok ? SKINS_STR.openNext(this.deps.boxesLeft()) : SKINS_STR.comingSoon);
  }

  private reveal(): void {
    const r = this.result!;
    const color = RARITY_COLOR[this.rarity];
    // Burst: more particles for rarer boxes.
    this.burst(BURST_PARTICLES[this.rarity]);
    const rank = RARITIES.indexOf(this.rarity);
    this.deps.play(rank >= 3 ? 'clear' : 'combo', 2 ** (rank / 12));
    const vib = BOX_VIBRATE_MS[this.rarity];
    if (vib.length > 0) this.deps.vibrate(vib);
    this.root.style.setProperty('--rarity', color);
    if (r.skinId !== null && r.cls !== null) {
      const def = skinById(r.skinId);
      const text = skinText(r.skinId);
      setText(this.title, SKINS_STR.newSkin);
      setText(this.name, skinName(r.skinId, text?.name));
      this.name.style.color = color;
      setText(this.line, SKINS_STR.skinLine(STR.rarityNames[this.rarity], STR.classNames[r.cls]));
      this.line.style.color = color;
      setText(this.flavour, text?.flavour ?? '');
      this.sizePreview();
      this.preview = def ? this.makeBall(def, r.boxIndex) : null;
      this.updateEquip();
    } else {
      setText(this.title, SKINS_STR.pointsTitle);
      setText(this.name, SKINS_STR.pointsLine(formatNumber(r.points)));
      this.name.style.color = color;
      setText(this.line, SKINS_STR.pointsSub);
      this.line.style.color = '';
      setText(this.flavour, '');
    }
    this.setState('revealed');
  }

  private updateEquip(): void {
    const r = this.result;
    if (!r || r.skinId === null || r.cls === null) return;
    const on = this.deps.equippedOf(r.cls) === r.skinId;
    setText(this.equipBtn, on ? SKINS_STR.equipped : SKINS_STR.equip);
    this.equipBtn.disabled = on;
  }

  private equip(): void {
    const r = this.result;
    if (!r || r.skinId === null || r.cls === null) return;
    this.deps.equip(r.cls, r.skinId);
    this.deps.play('purchase');
    this.updateEquip();
  }

  close(): void {
    // Also when shown but never started (state still 'closed'): hide it.
    if (this.state === 'closed' && this.root.hidden) return;
    this.state = 'closed';
    this.root.hidden = true;
    this.preview = null;
    if (this.raf !== 0) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.deps.restore();
    const cb = this.onClose;
    this.onClose = null;
    cb?.();
  }

  // ------------------------------------------------------------ animation

  private loop(): void {
    if (this.raf !== 0) return;
    this.last = -1;
    const tick = (ts: number): void => {
      this.raf = 0;
      if (this.state === 'closed') return;
      const dt = this.last < 0 ? 1 / 60 : Math.min(0.05, (ts - this.last) / 1000);
      this.last = ts;
      this.frame(dt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  /** One animation step (also called by tests through the debug API with a fixed dt). */
  frame(dt: number): void {
    if (this.state === 'ready') {
      // Gentle bob while it waits.
      this.t += dt;
      this.boxCanvas.style.transform = `translateY(${Math.round(Math.sin(this.t * 3) * 3)}px)`;
    } else if (this.state === 'building') {
      this.t += dt;
      const k = Math.min(1, this.t / this.dur);
      const rank = RARITIES.indexOf(this.rarity);
      const steps = 3 + rank;
      while (this.chimes < steps && k >= this.chimes / steps) {
        this.deps.play('reveal', 2 ** ((this.chimes * 2) / 12) * 0.75);
        this.chimes++;
      }
      const color = k < 0.35 ? RARITY_COLOR.common : RARITY_COLOR[this.rarity];
      const glow = Math.round(4 + 26 * k * k);
      this.boxCanvas.style.filter = `drop-shadow(0 0 ${glow}px ${color}) brightness(${(1 + 0.6 * k).toFixed(2)})`;
      if (this.deps.shakeOn()) {
        const a = (1 + rank) * 2.2 * k * k + 0.6;
        const x = Math.round((this.rand.next() - 0.5) * 2 * a);
        const y = Math.round((this.rand.next() - 0.5) * 2 * a);
        const rot = ((this.rand.next() - 0.5) * a * 1.4).toFixed(1);
        this.boxCanvas.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${(1 + 0.12 * k).toFixed(3)})`;
      } else {
        this.boxCanvas.style.transform = `scale(${(1 + 0.12 * k).toFixed(3)})`;
      }
      if (this.t >= this.dur) this.reveal();
    } else if (this.state === 'revealed') {
      if (this.resized && this.preview) {
        // New frame size (rotation): measure again and rebuild the ball for it (allocates; resize only).
        this.sizePreview();
        this.preview = this.makeBall(this.preview.def, this.result?.boxIndex ?? 0);
      }
      this.preview?.frame(dt);
    }
    this.resized = false;
    this.drawBurst(dt);
  }

  /** The moment to enjoy it: the ball floats in the middle, as big as its effects allow inside the frame. */
  private makeBall(def: SkinDef, seed: number): RevealBall {
    return new RevealBall(this.previewCanvas, def, Math.round(REVEAL_MARGIN_PX * dpr()), seed);
  }

  private sizePreview(): void {
    const r = this.stage.getBoundingClientRect();
    const d = dpr();
    const w = Math.max(160, Math.round((r.width || 260) * d));
    const h = Math.max(110, Math.round((r.height || 170) * d));
    if (this.previewCanvas.width !== w) this.previewCanvas.width = w;
    if (this.previewCanvas.height !== h) this.previewCanvas.height = h;
  }

  private burst(n: number): void {
    const r = this.stage.getBoundingClientRect();
    const d = dpr();
    const w = Math.max(1, Math.round((r.width || 260) * d));
    const h = Math.max(1, Math.round((r.height || 170) * d));
    if (this.fx.width !== w) this.fx.width = w;
    if (this.fx.height !== h) this.fx.height = h;
    this.nb = Math.min(MAX_BURST, n);
    for (let i = 0; i < this.nb; i++) {
      const a = this.rand.next() * Math.PI * 2;
      const v = (120 + this.rand.next() * 260) * d;
      this.bx[i] = w / 2;
      this.by[i] = h / 2;
      this.bvx[i] = Math.cos(a) * v;
      this.bvy[i] = Math.sin(a) * v - 80 * d;
      this.bc[i] = i % 3;
    }
    this.burstT = 0;
  }

  private drawBurst(dt: number): void {
    const g = this.fx.getContext('2d');
    if (!g) return;
    if (this.burstT > BURST_LIFE) {
      if (this.nb > 0) {
        g.clearRect(0, 0, this.fx.width, this.fx.height);
        this.nb = 0;
      }
      return;
    }
    this.burstT += dt;
    const d = dpr();
    const k = Math.min(1, this.burstT / BURST_LIFE);
    g.clearRect(0, 0, this.fx.width, this.fx.height);
    // Flash ring.
    const color = RARITY_COLOR[this.rarity];
    g.globalAlpha = Math.max(0, 1 - k * 2.2);
    g.strokeStyle = color;
    g.lineWidth = Math.max(2, 6 * d * (1 - k));
    g.beginPath();
    g.arc(this.fx.width / 2, this.fx.height / 2, Math.max(1, k * this.fx.width * 0.6), 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1 - k;
    const s = Math.max(2, Math.round(4 * d));
    for (let i = 0; i < this.nb; i++) {
      this.bvy[i] = this.bvy[i]! + 260 * d * dt;
      this.bx[i] = this.bx[i]! + this.bvx[i]! * dt;
      this.by[i] = this.by[i]! + this.bvy[i]! * dt;
      g.fillStyle = this.bc[i] === 0 ? '#ffffff' : color;
      g.fillRect(Math.round(this.bx[i]! - s / 2), Math.round(this.by[i]! - s / 2), s, s);
    }
    g.globalAlpha = 1;
  }
}

function dpr(): number {
  return typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
}

function drawArt(c: HTMLCanvasElement): void {
  c.width = BOX_ART[0]!.length;
  c.height = BOX_ART.length;
  const g = c.getContext('2d');
  if (!g) return;
  for (let y = 0; y < BOX_ART.length; y++) {
    for (let x = 0; x < BOX_ART[y]!.length; x++) {
      const col = BOX_PAL[BOX_ART[y]![x]!];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
}
