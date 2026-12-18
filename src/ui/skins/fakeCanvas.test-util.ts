/** A canvas stand-in for unit tests (no DOM): any 2D context call is a no-op that counts. */
import type { SpriteCanvas } from './sprites';

export interface FakeCounters {
  canvases: number;
  calls: number;
}

function fakeCtx(counters: FakeCounters): CanvasRenderingContext2D {
  const target: Record<string | symbol, unknown> = {
    createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
  };
  const fn = (): unknown => {
    counters.calls++;
    return proxy;
  };
  const proxy: CanvasRenderingContext2D = new Proxy(target, {
    get: (t, k) => (k in t ? t[k] : fn),
    set: (t, k, v) => {
      t[k] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return proxy;
}

export function fakeFactory(): { make: () => SpriteCanvas; counters: FakeCounters } {
  const counters: FakeCounters = { canvases: 0, calls: 0 };
  return {
    counters,
    make: () => {
      counters.canvases++;
      const ctx = fakeCtx(counters);
      return { width: 0, height: 0, getContext: () => ctx };
    },
  };
}
