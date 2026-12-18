/** Effect counters shared with the debug API (`window.__game.fx`). Mutated in place, never re-created. */
export interface FxStats {
  /** Live particles now. */
  particles: number;
  /** Particles spawned in total / skipped because the pool or frame budget was full. */
  spawned: number;
  skipped: number;
  /** Pixel breaks and hits the renderer has seen on the board. */
  breaks: number;
  hits: number;
  /** Screen shake: kicks so far by kind, current amplitude (CSS px) and canvas offset (device px). */
  kicksBreak: number;
  kicksBomb: number;
  kicksClear: number;
  shakeAmp: number;
  shakeX: number;
  shakeY: number;
  /** Cells currently showing a crack overlay stage (1–3). */
  cracked: number;
}

export const fxStats: FxStats = {
  particles: 0,
  spawned: 0,
  skipped: 0,
  breaks: 0,
  hits: 0,
  kicksBreak: 0,
  kicksBomb: 0,
  kicksClear: 0,
  shakeAmp: 0,
  shakeX: 0,
  shakeY: 0,
  cracked: 0,
};
