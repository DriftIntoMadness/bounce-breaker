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
  /** Piece 2: ball bounces seen (squash), ball breaks seen (shards), summons seen (no flash is drawn any more), plow dust particles, trail strokes drawn. */
  bounces: number;
  ballBreaks: number;
  summonFlashes: number;
  dust: number;
  trailStrokes: number;
  /** Piece 3/4: coin amounts merged into a live pop-up; clear fireworks launched. */
  popsMerged: number;
  fireworks: number;
  /** Phase 4 piece 1: special pixel breaks seen (ball / gold / bomb), bomb-pixel shake kicks, crits seen, special overlays drawn last frame, live flashes / CRIT! pops. */
  specialBall: number;
  specialGold: number;
  specialBomb: number;
  kicksPixelBomb: number;
  crits: number;
  critPops: number;
  specialsDrawn: number;
  flashes: number;
  /** Phase 4 piece 2: Bouncy streak strokes, burning pixels now / drawn last frame, explosive splash flashes, drill sparks, embers. */
  streaks: number;
  burning: number;
  burnDrawn: number;
  splashes: number;
  sparks: number;
  embers: number;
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
  bounces: 0,
  ballBreaks: 0,
  summonFlashes: 0,
  dust: 0,
  trailStrokes: 0,
  popsMerged: 0,
  fireworks: 0,
  specialBall: 0,
  specialGold: 0,
  specialBomb: 0,
  kicksPixelBomb: 0,
  crits: 0,
  critPops: 0,
  specialsDrawn: 0,
  flashes: 0,
  streaks: 0,
  burning: 0,
  burnDrawn: 0,
  splashes: 0,
  sparks: 0,
  embers: 0,
};
