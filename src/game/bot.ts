import type { BallClass } from './economy';
import type { Game } from './game';
import { isNodeMaxed, isNodeUnlocked, nextNodeCost, NODE_COUNT, NODE_ROOT, nodeDef } from './tree';

/**
 * Run bot class preference (phase 4, shared price ladder): it buys the first
 * affordable unlocked class of this list, strongest first, Basic as the
 * cheap filler, like a player who sticks to the best ball they can afford.
 */
export const BOT_CLASS_PREFERENCE: readonly BallClass[] = ['heavy', 'explosive', 'splitter', 'seeker', 'drill', 'bouncy', 'burning', 'midas', 'basic'];

/** Most summons per run-bot tick. */
export const BOT_MAX_SUMMONS = 10;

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
 * Run bot (every AUTOPLAY_TAP_INTERVAL_S game seconds during a run): summon while
 * affordable (free balls first), at most BOT_MAX_SUMMONS, choosing a free Basic ball, else the
 * first affordable unlocked class of BOT_CLASS_PREFERENCE; then launch the Bomb
 * if ready, a ball is alive and pixels are left. Only during 'playing' (never in the win banner) and,
 * with balls alive, not while the picture collapses.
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
    // A free Basic ball first; otherwise the first affordable unlocked class in BOT_CLASS_PREFERENCE.
    let cls: BallClass | null = null;
    let price = 0;
    if (game.nextPrice('basic') === 0) {
      cls = 'basic';
    } else {
      for (let j = 0; j < BOT_CLASS_PREFERENCE.length; j++) {
        const name = BOT_CLASS_PREFERENCE[j]!;
        const p = game.nextPrice(name);
        if (p !== null && p >= 0 && game.coins >= p) {
          cls = name;
          price = p;
          break;
        }
      }
    }
    if (cls === null) break;
    if (price > 0 && game.totalBalls > 0 && game.collapsing) break;
    game.select(cls);
    if (game.summon() !== 'bought') break;
    out.summons++;
  }
  // Phase 4: the Bomb only fires with a ball in play (the game also auto-fires it in step()).
  out.bombLaunched = game.totalBalls > 0 && game.bombState === 'ready' && game.pixelsLeft > 0 && game.launchBomb() === 'launched';
  return out;
}

/**
 * Tree bot policy (pure): index of the cheapest available, non-maxed node
 * affordable from skill points (ties: TREE_NODES order), or −1.
 */
export function cheapestNode(game: Game): number {
  let best = -1;
  let cost = Infinity;
  for (let i = 0; i < NODE_COUNT; i++) {
    if (i === NODE_ROOT || !isNodeUnlocked(game.tree, i, game.levelNumber) || isNodeMaxed(game.tree, i)) continue;
    const c = nextNodeCost(game.tree, i);
    if (c <= game.skillPoints && c < cost) {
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
