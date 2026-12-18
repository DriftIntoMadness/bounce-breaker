import type { Game } from './game';
import { isNodeMaxed, isNodeUnlocked, nextNodeCost, NODE_COUNT, NODE_ROOT, nodeDef } from './tree';

/** Most summons per run-bot tick. */
export const BOT_MAX_SUMMONS = 10;
/** A paid ball is "worth it" if its price ≤ this × the yield estimate (coins one ball life earns). */
export const BOT_ROI_MULT = 2;
/** A ball costing at most this share of the coins at run start is always worth it ("pocket change"). */
export const BOT_POCKET_SHARE = 0.05;
/** Out of balls: a not-worth-it ball is still bought from this progress (%) on, to finish the picture… */
export const BOT_RESCUE_PROGRESS = 50;
/** …and only if it costs at most this share of the coins (keeps the rest for upgrades). */
export const BOT_RESCUE_SHARE = 0.5;

/** What one bot turn did. Reuse one object. */
export interface BotAction {
  /** Balls summoned this turn. */
  summons: number;
  /** The Bomb was launched this turn. */
  bombLaunched: boolean;
  /** Tree levels bought (tree bot). */
  nodesBought: number;
  /** A new run was started (Next tier / Try again). */
  startedRun: boolean;
  /** The run bot ended a hopeless run (End run) this turn. */
  gaveUp: boolean;
  /** Run-bot memory: events.rebuilds when the current run was first seen (−1 = none yet). */
  runId: number;
  /** Coins when the current run was first seen (savings). */
  coinsAtStart: number;
  /** events.ballsBroken at the start of the current run. */
  brokenAtStart: number;
  /** Coins one ball life earned, last measured (carried into the next run; 0 = unknown). */
  yieldEstimate: number;
}

export function makeBotAction(): BotAction {
  return { summons: 0, bombLaunched: false, nodesBought: 0, startedRun: false, gaveUp: false, runId: -1, coinsAtStart: 0, brokenAtStart: 0, yieldEstimate: 0 };
}

/**
 * Coins earned per ball life used this run: run.earned / (balls broken this run
 * + worn-out fraction of the living balls). Updates out.yieldEstimate once at
 * least one ball life was used; otherwise keeps the last run's estimate.
 */
function updateYield(game: Game, out: BotAction): number {
  if (out.runId !== game.events.rebuilds) {
    out.runId = game.events.rebuilds;
    out.brokenAtStart = game.events.ballsBroken;
    out.coinsAtStart = game.coins;
  }
  const hp0 = game.newBallHp;
  let used = game.events.ballsBroken - out.brokenAtStart;
  if (hp0 > 0) {
    const b = game.balls;
    for (let i = 0; i < b.count; i++) used += 1 - Math.max(0, b.hp[i]!) / hp0;
  }
  if (used >= 1) out.yieldEstimate = game.run.earned / used;
  return out.yieldEstimate;
}

/**
 * Run bot (every AUTOPLAY_TAP_INTERVAL_S game seconds during a run): launch the
 * Bomb if ready and pixels are left; then summon while affordable (free balls
 * first), at most BOT_MAX_SUMMONS, choosing the class with the cheaper next
 * price (Basic on ties).
 *
 * Phase 2d (one shared balance), like a sensible player saving for upgrades:
 * only during 'playing' (never in the win banner). A paid ball is bought only
 * if it is "worth it": price ≤ BOT_ROI_MULT × the yield estimate (this run's
 * coins per ball life used, else the last run's; unknown = buy) or price ≤
 * BOT_POCKET_SHARE × the coins at run start. With balls alive: worth it and
 * not collapsing. Out of balls: worth it, or (tier ≥ 1) progress ≥
 * BOT_RESCUE_PROGRESS % and price ≤ BOT_RESCUE_SHARE × coins; otherwise end
 * the run (pause menu "End run") once no Bomb is ready or flying, keeping the
 * coins for upgrades. The tutorial always buys (it cannot be ended or lost).
 */
export function runBotTurn(game: Game, out: BotAction): BotAction {
  out.summons = 0;
  out.nodesBought = 0;
  out.startedRun = false;
  out.gaveUp = false;
  out.bombLaunched = false;
  // Never buy during the win banner (Summon still works there and would waste coins).
  if (game.runPhase !== 'playing') return out;
  out.bombLaunched = game.bombState === 'ready' && game.pixelsLeft > 0 && game.launchBomb() === 'launched';
  const est = updateYield(game, out);
  for (let k = 0; k < BOT_MAX_SUMMONS; k++) {
    const pb = game.nextPrice('basic');
    const ph = game.nextPrice('heavy');
    if (pb === null || pb < 0) break;
    let cls: 'basic' | 'heavy' = 'basic';
    if (ph !== null && ph >= 0 && ph < pb) cls = 'heavy';
    const price = cls === 'basic' ? pb : ph!;
    if (game.coins < price) break;
    if (price > 0) {
      const worth = est <= 0 || price <= BOT_ROI_MULT * est || price <= BOT_POCKET_SHARE * out.coinsAtStart;
      if (game.totalBalls > 0) {
        if (game.collapsing || !worth) break;
      } else if (!worth && game.tier > 0 && (game.progress < BOT_RESCUE_PROGRESS || price > BOT_RESCUE_SHARE * game.coins)) {
        // Out of balls, the next ball is not worth it and the picture is far from done
        // (or the ball would eat most of the savings): keep the coins for upgrades and
        // end the run (pause menu "End run").
        if (!game.bomb.active && game.bombState !== 'ready') {
          game.endRunNow();
          out.gaveUp = true;
        }
        break;
      }
    }
    game.select(cls);
    if (game.summon() !== 'bought') break;
    out.summons++;
  }
  return out;
}

/**
 * Tree bot policy (pure): index of the cheapest available, non-maxed node
 * affordable from coins (ties: TREE_NODES order), or −1.
 */
export function cheapestNode(game: Game): number {
  let best = -1;
  let cost = Infinity;
  for (let i = 0; i < NODE_COUNT; i++) {
    if (i === NODE_ROOT || !isNodeUnlocked(game.tree, i) || isNodeMaxed(game.tree, i)) continue;
    const c = nextNodeCost(game.tree, i);
    if (c <= game.coins && c < cost) {
      best = i;
      cost = c;
    }
  }
  return best;
}

/** Tree bot (on every summary): buy the cheapest affordable node until nothing is affordable. Returns levels bought. */
export function treeBot(game: Game): number {
  let n = 0;
  for (;;) {
    const i = cheapestNode(game);
    if (i < 0 || !game.buyNode(nodeDef(i).id)) break;
    n++;
  }
  return n;
}

/**
 * One autoplay turn for the whole loop: on the summary the tree bot buys,
 * then the next run starts (Next tier / Try again); during a run the run bot plays.
 */
export function botTurn(game: Game, out: BotAction): BotAction {
  if (game.runPhase === 'summary') {
    out.summons = 0;
    out.bombLaunched = false;
    out.nodesBought = treeBot(game);
    game.startRun();
    out.startedRun = true;
    return out;
  }
  return runBotTurn(game, out);
}
