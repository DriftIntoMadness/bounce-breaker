/**
 * Skins / achievements counters (docs/specs/skins.md D4 + Lead update). The Game (one per save slot)
 * never knows about the account: it only adds deltas into a preallocated Float64Array next to its
 * existing stats lines. The app drains the deltas into the account-wide state (SkinAccount) every
 * achievement check (0.5 game s, run end, load). Allocation-free.
 */
import { BOSS_FROM_LEVEL } from '../config/balance';
import { BOX_TIER_IN_LEVEL, SHARD_MIN_PROGRESS, SKIN_CLASSES, type SkinClassKey } from '../config/skins';
import { CLS_MINI, CLASS_NAMES } from './economy';
import { HIT_KIND_BURN, HIT_KIND_SPLASH, isBallKind } from './physics';
import { levelNumber, tierInLevel } from './tiers';

/** Skinnable classes (9). Index = position in SKIN_CLASSES. */
export const SKIN_CLASS_COUNT = SKIN_CLASSES.length;

// ---- counter layout (shared by the Game delta block and the account counters)
/** pixelsByClass[k], k = SKIN_CLASSES index. */
export const C_PIXELS_BY_CLASS = 0;
/** summonsByClass[k]. */
export const C_SUMMONS_BY_CLASS = C_PIXELS_BY_CLASS + SKIN_CLASS_COUNT;
export const C_CRITS = C_SUMMONS_BY_CLASS + SKIN_CLASS_COUNT;
export const C_MINIS = C_CRITS + 1;
export const C_BOSSES = C_MINIS + 1;
export const C_PIXELS = C_BOSSES + 1;
export const C_BOMBS = C_PIXELS + 1;
export const C_RUNS_FAILED = C_BOMBS + 1;
/** Boxes opened: kept in the account (SkinState.boxesOpened), mirrored here for the check; the Game never adds to it. */
export const C_BOXES_OPENED = C_RUNS_FAILED + 1;
/** Number of account counters. */
export const COUNTER_COUNT = C_BOXES_OPENED + 1;
// delta-only events (box sources), after the counters
/** Tutorial (tier 0) wins. */
export const D_TUTORIAL_WINS = COUNTER_COUNT;
/** Won runs on a Tier 3 (tierInLevel = 3): one box each. */
export const D_TIER_BOXES = D_TUTORIAL_WINS + 1;
/** Box shards earned (finished non-tutorial runs that were won or reached SHARD_MIN_PROGRESS). */
export const D_SHARDS = D_TIER_BOXES + 1;
export const DELTA_COUNT = D_SHARDS + 1;

/** SKIN_CLASSES index of a skin class key. */
export function skinClassIndex(cls: SkinClassKey): number {
  return SKIN_CLASSES.indexOf(cls);
}

/** Game class id (economy.ts CLS_*) → SKIN_CLASSES index; the mini counts as Splitter. */
const CLASS_TO_SKIN = new Int8Array(CLASS_NAMES.length).fill(-1);
for (let c = 0; c < CLASS_NAMES.length; c++) {
  const key = c === CLS_MINI ? 'splitter' : CLASS_NAMES[c]!;
  CLASS_TO_SKIN[c] = SKIN_CLASSES.indexOf(key as SkinClassKey);
}
const SKIN_BURNING = SKIN_CLASSES.indexOf('burning');
const SKIN_EXPLOSIVE = SKIN_CLASSES.indexOf('explosive');

/** SKIN_CLASSES index a pixel break of hit `kind` counts for; −1 = no class (Bomb skill, bomb pixels). */
export function skinIndexForHitKind(kind: number): number {
  if (isBallKind(kind)) return kind < CLASS_TO_SKIN.length ? CLASS_TO_SKIN[kind]! : -1;
  if (kind === HIT_KIND_BURN) return SKIN_BURNING;
  if (kind === HIT_KIND_SPLASH) return SKIN_EXPLOSIVE;
  return -1;
}

/** True when a won run on `tier` gives a box (D3: tierInLevel = 3, boss tiers and looped maps included). */
export function runGivesTierBox(tier: number, won: boolean): boolean {
  return won && tier >= 1 && tierInLevel(tier) === BOX_TIER_IN_LEVEL;
}

/** True when a won run on `tier` beats a boss (Tier 3 of a Level ≥ BOSS_FROM_LEVEL). */
export function runBeatsBoss(tier: number, won: boolean): boolean {
  return runGivesTierBox(tier, won) && levelNumber(tier) >= BOSS_FROM_LEVEL;
}

/** True when a finished run gives a box shard: not the tutorial, and won or ended at ≥ SHARD_MIN_PROGRESS (progress 0–100). */
export function runGivesShard(tier: number, won: boolean, endProgress: number): boolean {
  if (tier < 1) return false;
  return won || endProgress / 100 >= SHARD_MIN_PROGRESS - 1e-12;
}

/** What the account side offers to the drain (implemented by SkinAccount). */
export interface SkinCounterSink {
  /** Account counters (COUNTER_COUNT long, same layout). */
  readonly counters: Float64Array;
  grantTutorialBox(): void;
  /** Adds n boxes (Tier 3 clears). */
  addBoxes(n: number): void;
  /** Adds n shards (converts full sets into boxes). */
  addShards(n: number): void;
}

/** The Game's per-slot delta block. All methods are allocation-free. */
export class SkinCounters {
  readonly d = new Float64Array(DELTA_COUNT);

  /** A pixel broke from a hit of `kind` (ball class id or HIT_KIND_*). */
  pixelHit(kind: number): void {
    const d = this.d;
    d[C_PIXELS] = d[C_PIXELS]! + 1;
    const k = skinIndexForHitKind(kind);
    if (k >= 0) d[C_PIXELS_BY_CLASS + k] = d[C_PIXELS_BY_CLASS + k]! + 1;
  }
  /** A pixel broke with no hit kind (the 90% collapse). */
  pixelPlain(): void {
    this.d[C_PIXELS] = this.d[C_PIXELS]! + 1;
  }
  /** A ball of game class id `cls` entered play (paid, free or ball pixel; never minis). */
  summon(cls: number): void {
    const k = cls < CLASS_TO_SKIN.length && cls !== CLS_MINI ? CLASS_TO_SKIN[cls]! : -1;
    if (k >= 0) this.d[C_SUMMONS_BY_CLASS + k] = this.d[C_SUMMONS_BY_CLASS + k]! + 1;
  }
  crit(): void {
    this.d[C_CRITS] = this.d[C_CRITS]! + 1;
  }
  mini(): void {
    this.d[C_MINIS] = this.d[C_MINIS]! + 1;
  }
  bomb(): void {
    this.d[C_BOMBS] = this.d[C_BOMBS]! + 1;
  }
  /** Run end (finishRun): failed runs, bosses, tutorial / Tier 3 boxes, shards. */
  runEnd(tier: number, won: boolean, endProgress: number): void {
    const d = this.d;
    if (!won) d[C_RUNS_FAILED] = d[C_RUNS_FAILED]! + 1;
    if (won && tier === 0) d[D_TUTORIAL_WINS] = d[D_TUTORIAL_WINS]! + 1;
    if (runGivesTierBox(tier, won)) d[D_TIER_BOXES] = d[D_TIER_BOXES]! + 1;
    if (runBeatsBoss(tier, won)) d[C_BOSSES] = d[C_BOSSES]! + 1;
    if (runGivesShard(tier, won, endProgress)) d[D_SHARDS] = d[D_SHARDS]! + 1;
  }

  /** Adds every delta into `sink` (counters, boxes, shards) and zeroes the block. */
  drainInto(sink: SkinCounterSink): void {
    const d = this.d;
    const c = sink.counters;
    for (let i = 0; i < COUNTER_COUNT; i++) {
      if (i !== C_BOXES_OPENED) c[i] = c[i]! + d[i]!;
    }
    if (d[D_TUTORIAL_WINS]! > 0) sink.grantTutorialBox();
    if (d[D_TIER_BOXES]! > 0) sink.addBoxes(d[D_TIER_BOXES]!);
    if (d[D_SHARDS]! > 0) sink.addShards(d[D_SHARDS]!);
    d.fill(0);
  }

  /** True when no delta is waiting (e.g. the summary already drained). */
  get empty(): boolean {
    const d = this.d;
    for (let i = 0; i < DELTA_COUNT; i++) if (d[i] !== 0) return false;
    return true;
  }
}
