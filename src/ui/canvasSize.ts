/**
 * Watches the canvas size in exact device pixels (from phase 1): the
 * ResizeObserver device-pixel box keeps whole-number cells crisp on
 * fractional DPR (e.g. 2.625). Calls `onSize(deviceW, deviceH, cssW, cssH)`.
 */
export type SizeCallback = (devW: number, devH: number, cssW: number, cssH: number) => void;

export function watchCanvasSize(canvas: HTMLCanvasElement, onSize: SizeCallback): void {
  const apply = (devW: number, devH: number, cssW: number, cssH: number): void => {
    if (devW <= 0 || devH <= 0 || cssW <= 0 || cssH <= 0) return; // hidden / not laid out yet
    onSize(devW, devH, cssW, cssH);
  };

  let useDeviceBox = true;
  const observer = new ResizeObserver((entries) => {
    const entry = entries[entries.length - 1];
    if (!entry) return;
    const cssW = entry.contentRect.width;
    const cssH = entry.contentRect.height;
    const dpr = window.devicePixelRatio || 1;
    const box = (entry.devicePixelContentBoxSize as ReadonlyArray<ResizeObserverSize> | undefined)?.[0];
    // Trust the exact box only if it agrees with CSS size × DPR (to within
    // pixel snapping). Emulated DPR (DevTools / Playwright) reports CSS px here.
    if (box && Math.abs(box.inlineSize - cssW * dpr) <= 2 && Math.abs(box.blockSize - cssH * dpr) <= 2) {
      apply(box.inlineSize, box.blockSize, cssW, cssH);
    } else {
      apply(Math.round(cssW * dpr), Math.round(cssH * dpr), cssW, cssH);
    }
  });

  const observe = (): void => {
    // Re-observing makes the observer report the current size again.
    observer.disconnect();
    if (useDeviceBox) {
      try {
        observer.observe(canvas, { box: 'device-pixel-content-box' });
        return;
      } catch {
        useDeviceBox = false; // e.g. Safari
      }
    }
    observer.observe(canvas);
  };

  // DPR changes (browser zoom, another screen) don't always resize the canvas
  // in CSS px, so watch the resolution too; the query is re-armed each change.
  let dprQuery: MediaQueryList | null = null;
  const onDprChange = (): void => {
    watchDpr();
    observe();
  };
  const watchDpr = (): void => {
    dprQuery?.removeEventListener('change', onDprChange);
    dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    dprQuery.addEventListener('change', onDprChange);
  };

  // First size synchronously so the first frame is right; the observer then
  // corrects it to the exact device-pixel size.
  const dpr = window.devicePixelRatio || 1;
  apply(Math.round(canvas.clientWidth * dpr), Math.round(canvas.clientHeight * dpr), canvas.clientWidth, canvas.clientHeight);
  observe();
  watchDpr();
}
