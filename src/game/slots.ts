/**
 * Save slots (phase 4f, docs/specs/phase4f-menu.md §3). Each slot is a whole
 * game in today's save format under its own key (meta.ts slotKey).
 */
import { TUTORIAL_POINTS } from '../config/balance';
import type { Game } from './game';
import { applySave, SAVE_VERSION } from './save';

/**
 * Puts `game` into the state of a brand-new slot that skips the tutorial (slots 2 and 3, or after a delete):
 * Level 1 Tier 1, the tutorial's skill points, empty tree, no run in progress, the tree screen open.
 */
export function newGameSkippingTutorial(game: Game): void {
  applySave(game, {
    v: SAVE_VERSION,
    tier: 1,
    skillPoints: TUTORIAL_POINTS,
    best: 0,
    tree: {},
    run: null,
    lastRun: null,
    screen: 'tree',
    hintDone: true,
    settings: { ...game.settings },
  });
}
