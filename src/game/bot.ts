import type { Game } from './game';
import { isNodeMaxed, isNodeUnlocked, nextNodeCost, NODE_AUTO_SUMMON, NODE_COUNT, NODE_ROOT, nodeDef } from './tree';

/** Most summons per run-bot tick. */
export const BOT_MAX_SUMMONS = 10;
/**
 * Phase 4c §9: the tree bot buys at most one Auto Summon level per summary, and only when it costs at most this
 * share of its skill points. The bot already taps as fast as Auto Summon would, so every point spent there is
 * taken from Power: this keeps it a slow side purchase that never starves Power (sim P5).
 */
export const BOT_AUTO_SUMMON_SHARE = 0.05;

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
}

export function makeBotAction(): BotAction {
  return { summons: 0, bombLaunched: false, nodesBought: 0, startedRun: false };
}

/**
 * Run bot (every AUTOPLAY_TAP_INTERVAL_S game seconds during a run): Summon while
 * affordable (free balls first, then paid summons that roll their class, phase 4c), at most
 * BOT_MAX_SUMMONS; use Auto Summon when it is ready; then launch the Bomb if ready, a ball is alive and pixels are left. Only during
 * 'playing' (never in the win banner) and, with balls alive, no paid summons while the picture collapses.
 *
 * Phase 3b: coins reset at every run start and only buy balls, so the bot
 * spends them freely (nothing to save for); skill points pay the tree.
 */
export function runBotTurn(game: Game, out: BotAction): BotAction {
  out.summons = 0;
  out.nodesBought = 0;
  out.startedRun = false;
  out.bombLaunched = false;
  // Never buy during the win banner.
  if (game.runPhase !== 'playing') return out;
  for (let k = 0; k < BOT_MAX_SUMMONS; k++) {
    const price = game.summonPrice;
    if (price < 0 || game.coins < price) break;
    if (price > 0 && game.totalBalls > 0 && game.collapsing) break;
    if (game.summon() !== 'bought') break;
    out.summons++;
  }
  // Phase 4c §9: Auto Summon (levels 1–9) is used whenever it is ready; level 10 stays on (its default).
  if (game.autoSummon === 'ready') game.useAutoSummon();
  // Phase 4: the Bomb only fires with a ball in play (the game also auto-fires it in step()).
  out.bombLaunched = game.totalBalls > 0 && game.bombState === 'ready' && game.pixelsLeft > 0 && game.launchBomb() === 'launched';
  return out;
}

/**
 * Tree bot policy (pure): index of the cheapest available, non-maxed node
 * affordable from skill points (ties: TREE_NODES order), or −1. Includes the phase 4c Chance nodes.
 * Auto Summon (phase 4c §9) is left out: the tree bot buys it only from leftovers (see treeBot).
 */
export function cheapestNode(game: Game): number {
  let best = -1;
  let cost = Infinity;
  for (let i = 0; i < NODE_COUNT; i++) {
    if (i === NODE_ROOT || i === NODE_AUTO_SUMMON || !isNodeUnlocked(game.tree, i, game.levelNumber) || isNodeMaxed(game.tree, i)) continue;
    const c = nextNodeCost(game.tree, i);
    if (c <= game.skillPoints && c < cost) {
      best = i;
      cost = c;
    }
  }
  return best;
}

/**
 * Tree bot (on every summary): first at most one Auto Summon level if it costs ≤ BOT_AUTO_SUMMON_SHARE of the
 * points (phase 4c §9), then the cheapest affordable node until nothing is affordable (Auto Summon is not in that
 * pass). Returns levels bought.
 */
export function treeBot(game: Game): number {
  let n = 0;
  const auto = game.nodeCost('autoSummon');
  if (auto > 0 && auto <= BOT_AUTO_SUMMON_SHARE * game.skillPoints && game.buyNode('autoSummon')) n++;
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
