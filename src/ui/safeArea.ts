import type { Insets } from './layout';

/**
 * Reads the safe-area insets (CSS px) from the `--safe-top/right/bottom/left`
 * variables in style.css through a hidden probe element, so both `env()`
 * values and test overrides resolve to pixels.
 */
export class SafeArea {
  private readonly probe: HTMLElement;

  constructor() {
    this.probe = document.createElement('div');
    this.probe.id = 'safe-probe';
    document.body.appendChild(this.probe);
  }

  read(out: Insets): Insets {
    const cs = getComputedStyle(this.probe);
    out.top = px(cs.paddingTop);
    out.right = px(cs.paddingRight);
    out.bottom = px(cs.paddingBottom);
    out.left = px(cs.paddingLeft);
    return out;
  }
}

function px(v: string): number {
  const n = parseFloat(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
