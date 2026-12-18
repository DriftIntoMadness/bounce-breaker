import { TIERS_PER_MAP } from '../config/balance';
import { formatNumber } from '../game/format';
import { STR } from '../text/strings';
import type { RunPhase, RunView } from './runView';

/** Level number of a tier (phase 2d §5): floor((T − 1) / TIERS_PER_MAP) + 1; tier 0 (tutorial) is level 0. */
export function levelOf(tier: number): number {
  return tier <= 0 ? 0 : Math.floor((tier - 1) / TIERS_PER_MAP) + 1;
}

/** Tier within its level: ((T − 1) mod TIERS_PER_MAP) + 1; 0 on the tutorial. */
export function tierInLevelOf(tier: number): number {
  return tier <= 0 ? 0 : ((tier - 1) % TIERS_PER_MAP) + 1;
}

/** "Level 1 - Gift - Tier 1" (tier 0: "Tutorial"). */
export function levelName(tier: number, mapId: string): string {
  return STR.levelName(levelOf(tier), STR.mapName(mapId), tierInLevelOf(tier));
}

/** "Level 1 - Tier 2" (tier 0: "Tutorial"). */
export function levelShort(tier: number): string {
  return STR.levelShort(levelOf(tier), tierInLevelOf(tier));
}

/** HUD progress text: "37% · Level 2 - Flower - Tier 1" (tier 0: "37% · Tutorial"). */
export function progressLabel(tier: number, mapId: string, progress: number): string {
  return STR.progress(Math.floor(progress), levelName(tier, mapId));
}

/** Banner title during a banner phase ("" otherwise). */
export function bannerTitle(phase: RunPhase, tier: number): string {
  if (phase === 'won-banner') return STR.tierCleared(levelShort(tier));
  if (phase === 'fail-banner') return STR.outOfBallsBanner;
  return '';
}

/** What the run summary shows (spec "Run summary"). */
export interface SummaryModel {
  won: boolean;
  title: string;
  mapLine: string;
  broken: string;
  /** Fill of the progress bar, 0–1. */
  fill: number;
  /** "Best: 88%" on a fail, null on a win. */
  best: string | null;
  earned: string;
  /** "incl. clear bonus +3.1K" on a win with a bonus, else null. */
  bonus: string | null;
  /** "Skill points +12": what this run paid (phase 3b). */
  points: string;
  /** "Points 340": the skill point total after the run. */
  pointsTotal: string;
  next: string;
}

/** The run that just ended: its tier and map, captured while it was played. */
export interface PlayedRun {
  tier: number;
  mapId: string;
  pixelsTotal: number;
  pixelsLeft: number;
}

/**
 * Summary content. `played` is the run that ended (the UI records it while
 * the run is on screen, because a win already moved `tier` to T + 1).
 */
export function summaryModel(v: Pick<RunView, 'run' | 'skillPoints' | 'bestProgress'>, played: PlayedRun): SummaryModel {
  const won = v.run.won;
  const pct = Math.max(0, Math.min(100, Math.floor(v.run.endProgress)));
  const total = Math.max(0, played.pixelsTotal);
  const brokenCount = Math.max(0, Math.min(total, total - played.pixelsLeft));
  return {
    won,
    title: won ? STR.tierCleared(levelShort(played.tier)) : STR.outOfBallsTitle,
    mapLine: STR.summaryMap(levelName(played.tier, played.mapId), STR.mapName(played.mapId), played.tier === 0),
    broken: STR.summaryBroken(formatNumber(brokenCount), formatNumber(total), pct),
    fill: pct / 100,
    best: won ? null : STR.summaryBest(Math.floor(Math.max(v.bestProgress, v.run.endProgress))),
    earned: STR.summaryEarned(formatNumber(v.run.earned)),
    bonus: won && v.run.clearBonus > 0 ? STR.summaryBonus(formatNumber(v.run.clearBonus)) : null,
    points: STR.summaryPoints(formatNumber(v.run.pointsEarned)),
    pointsTotal: STR.pointsLine(formatNumber(v.skillPoints)),
    next: won ? STR.nextTier : STR.tryAgain,
  };
}

/** Tier the run that ended was played on, if nothing was recorded (after a reload). */
export function playedTierFallback(v: Pick<RunView, 'run' | 'tier'>): number {
  return v.run.won ? Math.max(0, v.tier - 1) : v.tier;
}
