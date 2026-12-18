/**
 * Hooks the menu calls into features built elsewhere (the skins session,
 * docs/specs/skins.md): replace them with setMenuHooks({...}) before the app
 * starts. Each screen they open is an overlay in #ui and must call its
 * callback when it closes, so the menu can come back. Spec: phase4f-menu.md §6.
 */
import type { BallClassKey } from '../config/balance';
import type { Meta } from '../game/meta';

export interface MenuHooks {
  /** After the first tutorial clear: open the tutorial box, call `done` when it is closed. */
  openTutorialBox(done: () => void): void;
  /** Skins screen, tap on an unlocked class: that class's skin collection; call `onClose` when it closes. */
  openSkinCollection: ((key: BallClassKey, onClose: () => void) => void) | null;
  /** Achievements screen; null = "Coming soon". Call `onClose` when it closes. */
  openAchievements: ((onClose: () => void) => void) | null;
  /** Unopened boxes, shown as a badge on the menu's Skins button (0 = no badge). */
  skinsBadgeCount(): number;
}

const hooks: MenuHooks = {
  openTutorialBox: (done) => done(),
  openSkinCollection: null,
  openAchievements: null,
  skinsBadgeCount: () => 0,
};

export function setMenuHooks(h: Partial<MenuHooks>): void {
  Object.assign(hooks, h);
}

export function menuHooks(): Readonly<MenuHooks> {
  return hooks;
}

let meta: Meta | null = null;

/** The account-wide meta (set by the app once loaded; null before). The skins session reads its section here. */
export function appMeta(): Meta | null {
  return meta;
}
export function setAppMeta(m: Meta): void {
  meta = m;
}
