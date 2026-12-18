import { describe, expect, it } from 'vitest';
import { ALL_SKINS } from '../../skins';
import type { SkinDef } from '../../skins/types';
import { fakeFactory } from './fakeCanvas.test-util';
import { REVEAL_BALL_K, RevealBall, revealLayout, revealReach } from './revealBall';

/** Reveal frames (device px) of the box stage at the QA viewports: 320x568, 360x640, 412x915 (dpr 2.625), 915x412 landscape. */
const FRAMES: readonly [number, number][] = [
  [272 * 2, 150 * 2],
  [312 * 2, 170 * 2],
  [336 * 2.625, 240 * 2.625],
  [336 * 2, 124 * 2],
].map(([w, h]) => [Math.round(w), Math.round(h)] as [number, number]);
const MARGIN = 8;

/** A 2D context that records how far anything is drawn (the first full-frame background fill is skipped). */
function recorder(w: number, h: number): { ctx: CanvasRenderingContext2D; box: { x0: number; y0: number; x1: number; y1: number }; reset(): void } {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const add = (x0: number, y0: number, x1: number, y1: number): void => {
    box.x0 = Math.min(box.x0, x0);
    box.y0 = Math.min(box.y0, y0);
    box.x1 = Math.max(box.x1, x1);
    box.y1 = Math.max(box.y1, y1);
  };
  const st: Record<string, unknown> = { lineWidth: 1, globalAlpha: 1 };
  const pt = (x: number, y: number): void => {
    const lw = (st.lineWidth as number) / 2;
    add(x - lw, y - lw, x + lw, y + lw);
  };
  const api: Record<string, unknown> = {
    fillRect: (x: number, y: number, rw: number, rh: number) => {
      if (x === 0 && y === 0 && rw === w && rh === h) return;
      if ((st.globalAlpha as number) > 0) add(x, y, x + rw, y + rh);
    },
    drawImage: (img: { width: number; height: number }, x: number, y: number, dw?: number, dh?: number) => {
      if ((st.globalAlpha as number) > 0) add(x, y, x + (dw ?? img.width), y + (dh ?? img.height));
    },
    arc: (x: number, y: number, r: number) => {
      if ((st.globalAlpha as number) > 0) {
        const lw = (st.lineWidth as number) / 2;
        add(x - r - lw, y - r - lw, x + r + lw, y + r + lw);
      }
    },
    moveTo: (x: number, y: number) => {
      if ((st.globalAlpha as number) > 0) pt(x, y);
    },
    lineTo: (x: number, y: number) => {
      if ((st.globalAlpha as number) > 0) pt(x, y);
    },
    quadraticCurveTo: (cx: number, cy: number, x: number, y: number) => {
      if ((st.globalAlpha as number) > 0) {
        pt(cx, cy);
        pt(x, y);
      }
    },
  };
  const noop = (): unknown => proxy;
  const proxy = new Proxy(st, {
    get: (t, k) => (typeof k === 'string' && k in api ? api[k] : k in t ? t[k as string] : noop),
    set: (t, k, v) => {
      t[k as string] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return {
    ctx: proxy,
    box,
    reset: () => {
      box.x0 = box.y0 = Infinity;
      box.x1 = box.y1 = -Infinity;
    },
  };
}

function canvasOf(w: number, h: number, ctx: CanvasRenderingContext2D): HTMLCanvasElement {
  return { width: w, height: h, getContext: () => ctx } as unknown as HTMLCanvasElement;
}

/** The skin without its ambient particles (those may fade out past the frame by design, see AMBIENT_SEEN). */
function steady(def: SkinDef): SkinDef {
  if (!def.effects?.ambient) return def;
  return { ...def, effects: { ...def.effects, ambient: undefined } } as SkinDef;
}

describe('box reveal ball (revealBall.ts)', () => {
  it('a plain skin is big (a quarter to REVEAL_BALL_K of the shorter side); no skin bigger than that', () => {
    const plain = ALL_SKINS.find((d) => !d.effects && !(d.body.kind === 'pixels' && d.body.glow))!;
    for (const [w, h] of FRAMES) {
      const l = revealLayout(w, h, revealReach(plain), MARGIN);
      expect(l.ballPx).toBeLessThanOrEqual(Math.floor(REVEAL_BALL_K * Math.min(w, h)));
      expect(l.ballPx).toBeGreaterThanOrEqual(0.25 * Math.min(w, h));
      for (const d of ALL_SKINS) expect(revealLayout(w, h, revealReach(d), MARGIN).ballPx).toBeLessThanOrEqual(Math.floor(REVEAL_BALL_K * Math.min(w, h)));
    }
  });

  // One test per frame size (each renders all skins for a full float cycle; slow under a loaded machine).
  for (const [w, h] of FRAMES) {
    it(`every skin at ${w}x${h}: ball, glow, aura, orbit and trail stay inside the frame while it floats`, { timeout: 20_000 }, () => {
      const { make } = fakeFactory();
      for (const def of ALL_SKINS) {
        const rec = recorder(w, h);
        const ball = new RevealBall(canvasOf(w, h, rec.ctx), steady(def), MARGIN, 3, make);
        // 7 s in 0.05 s steps (the longest frame()): the whole figure-eight (5.7 s), every aura / orbit phase.
        for (let i = 0; i < 140; i++) ball.frame(0.05);
        const b = rec.box;
        const msg = `${def.id} at ${w}x${h}: ${JSON.stringify(b)}`;
        expect(b.x0, msg).toBeGreaterThanOrEqual(0);
        expect(b.y0, msg).toBeGreaterThanOrEqual(0);
        expect(b.x1, msg).toBeLessThanOrEqual(w);
        expect(b.y1, msg).toBeLessThanOrEqual(h);
      }
    });
  }

  it('the ball floats gently around the centre (never drifts to the edge)', () => {
    const { make } = fakeFactory();
    const [w, h] = FRAMES[1]!;
    const rec = recorder(w, h);
    const ball = new RevealBall(canvasOf(w, h, rec.ctx), ALL_SKINS[0]!, MARGIN, 0, make);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < 1200; i++) {
      ball.frame(1 / 60);
      minX = Math.min(minX, ball.px);
      maxX = Math.max(maxX, ball.px);
      minY = Math.min(minY, ball.py);
      maxY = Math.max(maxY, ball.py);
    }
    // It moves (a float, not a still) ...
    expect(maxX - minX).toBeGreaterThan(w * 0.05);
    expect(maxY - minY).toBeGreaterThan(h * 0.05);
    // ... but stays within ~6% of the frame around the centre.
    expect(Math.max(Math.abs(minX - w / 2), Math.abs(maxX - w / 2))).toBeLessThanOrEqual(w * 0.06);
    expect(Math.max(Math.abs(minY - h / 2), Math.abs(maxY - h / 2))).toBeLessThanOrEqual(h * 0.07);
  });
});
