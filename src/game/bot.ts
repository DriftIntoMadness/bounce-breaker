import { MAX_BALLS } from '../config/balance';
import type { Rng } from '../core/rng';
import { ballPrice, CLASS_COUNT, CLASS_NAMES, CLS_HEAVY } from './economy';
import type { Game } from './game';
import { isNodeMaxed, isNodeUnlocked, nextNodeCost, NODE_COUNT, NODE_ROOT, nodeDef } from './tree';

/** What the bot does on one tap. Reuse one object. */
export interface BotAction {
  kind: 'none' | 'ball' | 'node';
  /** Ball class id when kind = 'ball'. */
  cls: number;
  /** Tree node index when kind = 'node'. */
  node: number;
  /** Price paid. */
  cost: number;
}

export function makeBotAction(): BotAction {
  return { kind: 'none', cls: 0, node: 0, cost: 0 };
}

/**
 * The autoplay/sim policy (pure; does not change the game): the single
 * cheapest affordable thing among the next ball of every unlocked class and
 * the next level of every available, non-maxed tree node. Ties go to balls
 * (basic first), then nodes in TREE_NODES order. Nothing affordable → 'none'.
 */
export function chooseBotAction(game: Game, out: BotAction): BotAction {
  out.kind = 'none';
  out.cost = Infinity;
  const coins = game.coins;
  if (game.balls.count < MAX_BALLS) {
    for (let c = 0; c < CLASS_COUNT; c++) {
      if (c === CLS_HEAVY && !game.derived.heavyUnlocked) continue;
      const p = ballPrice(c, game.owned[c]!, game.derived.priceMult);
      if (p <= coins && p < out.cost) {
        out.kind = 'ball';
        out.cls = c;
        out.cost = p;
      }
    }
  }
  for (let i = 0; i < NODE_COUNT; i++) {
    if (i === NODE_ROOT || !isNodeUnlocked(game.tree, i) || isNodeMaxed(game.tree, i)) continue;
    const p = nextNodeCost(game.tree, i);
    if (p <= coins && p < out.cost) {
      out.kind = 'node';
      out.node = i;
      out.cost = p;
    }
  }
  if (out.kind === 'none') out.cost = 0;
  return out;
}

/**
 * One bot tap: picks a seeded random point inside the grid rectangle (always
 * consumes two Rng numbers), counts the tap, and performs the chosen action
 * (a ball is aimed at that point). Returns `out` describing what happened.
 */
export function botTap(game: Game, rng: Rng, out: BotAction): BotAction {
  const tx = rng.range(0, game.board.width);
  const ty = rng.range(0, game.board.height);
  game.noteTap();
  chooseBotAction(game, out);
  if (out.kind === 'ball') {
    if (game.buyBall(CLASS_NAMES[out.cls]!, tx, ty) !== 'bought') out.kind = 'none';
  } else if (out.kind === 'node') {
    if (game.buyNode(nodeDef(out.node).id) !== 'bought') out.kind = 'none';
  }
  return out;
}
