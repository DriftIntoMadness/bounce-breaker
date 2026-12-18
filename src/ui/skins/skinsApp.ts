/**
 * Skins integration in the app (docs/specs/skins.md pieces 2 + 4, Lead updates):
 * the account-wide SkinAccount (stored in the menu's meta section 'skins'),
 * its drain from the game every 0.5 game s and at run end, the equipped skins
 * in the renderer, the box / collection / achievements screens (menu hooks),
 * the summary's box panel, achievement toasts, debug params and `window.__skins`.
 * app.ts calls: tick, runStarted, runEnded, summaryShown, persistIfDirty.
 */
import './skins.css';
import { SHARDS_PER_BOX, SKIN_CLASSES, type SkinClassKey } from '../../config/skins';
import type { BallClassKey } from '../../config/balance';
import { slotFacts, type Meta } from '../../game/meta';
import type { SkinAccount } from '../../game/skinAccount';
import type { SkinCounters } from '../../game/skinCounters';
import { loadSkinAccount, serializeSkinAccount, type OldSlotStats, type SkinStore } from '../../game/skinSave';
import type { BoxResult } from '../../game/skinState';
import { SKINS_STR } from '../../text/skinsUi';
import { button, el, setText } from '../dom';
import type { Haptics } from '../haptics';
import { setMenuHooks } from '../menuHooks';
import type { SoundName } from '../sound';
import { AchievementsScreen } from './achievementsScreen';
import { BoxScreen } from './boxScreen';
import { CollectionScreen } from './collectionScreen';
import type { SkinDef } from '../../skins/types';
import {
  achievementName,
  boxOutcome,
  canOpenBox,
  applySkinParams,
  catalogEntries,
  CheckTimer,
  oldSlotStats,
  parseSkinParams,
  registryCatalog,
  renderDefs,
  ToastQueue,
  type SkinParams,
} from './skinsModel';

/** How long one achievement toast shows (real ms). */
const TOAST_MS = 2800;

export interface SkinsAppDeps {
  uiRoot: HTMLElement;
  meta: Meta;
  search: string;
  /** Game seed (the URL `seed` when given): the account's boxSeed when the skins section is created. */
  seed: number;
  /** Raw saves of the slots (migration input). */
  slotRaws: readonly (string | null)[];
  game: {
    readonly gameTime: number;
    readonly skinCounters: SkinCounters;
    readonly tier: number;
    readonly settings: { readonly shake: boolean };
  };
  renderer: { setSkins(defs: readonly (SkinDef | null)[]): void; readonly skins: { readonly idOf: readonly string[]; readonly drawn: number } };
  /** Skill points from a full-collection box (the slot in play, or in the menu with no slot loaded the last slot played). */
  addPoints(n: number): void;
  /** A slot is loaded (false: the menu at start-up, where addPoints credits the last slot played). */
  slotLoaded(): boolean;
  click(): void;
  play(name: SoundName, rate?: number): void;
  unmute(): void;
  restoreMute(): void;
  haptics: Haptics;
  vibrate: ((pattern: number[]) => boolean) | null;
  /** The run summary card (the box panel goes in it). */
  summaryCard: HTMLElement | null;
}

export class SkinsApp {
  readonly account: SkinAccount;
  readonly params: SkinParams;
  readonly box: BoxScreen;
  readonly collection: CollectionScreen;
  readonly achievements: AchievementsScreen;
  private readonly store: SkinStore;
  private readonly timer = new CheckTimer();
  private readonly toasts = new ToastQueue();
  private readonly toastEl: HTMLElement;
  private toastUntil = 0;
  /** Where the toast is placed now (see placeToast). */
  private toastAt = -1;
  /** Toasts shown this session (tests). */
  toastsShown = 0;
  lastToast = '';
  private dirty = false;
  private boxesAtStart = 0;
  private readonly panel: HTMLElement | null = null;
  private readonly panelTitle: HTMLElement | null = null;
  private readonly panelBtns: HTMLElement | null = null;
  private readonly panelShards: HTMLElement | null = null;
  private laterPressed = false;

  constructor(private readonly d: SkinsAppDeps) {
    const meta = d.meta;
    this.params = parseSkinParams(d.search);
    const examples = this.params.examples;
    this.store = { load: () => meta.getSection('skins'), save: (o) => meta.setSection('skins', o), backup: (raw) => meta.setSection('skinsBackup', raw) };
    const slots: OldSlotStats[] = [];
    for (const raw of d.slotRaws) {
      const s = oldSlotStats(raw);
      if (s) slots.push(s);
    }
    this.account = loadSkinAccount(this.store, registryCatalog(examples), (c) => meta.unlockedClasses.includes(c), d.seed, () => slots);
    if (applySkinParams(this.account, this.params, catalogEntries(examples))) {
      this.account.check();
      this.persist();
    }
    this.boxesAtStart = this.account.boxes;

    const acc = (): SkinAccount => this.account;
    this.box = new BoxScreen(d.uiRoot, {
      openBox: () => this.openBox(),
      boxesLeft: () => this.account.boxes,
      canOpen: () => canOpenBox(this.account),
      equippedOf: (c) => this.account.skins.equipped[c],
      equip: (c, id) => this.equip(c, id),
      play: (n, r) => d.play(n, r),
      unmute: d.unmute,
      restore: d.restoreMute,
      vibrate: (p) => {
        if (d.vibrate && d.haptics.enabled && d.haptics.armed) {
          try {
            d.vibrate([...p]);
          } catch {
            // vibration blocked: nothing to do
          }
        }
      },
      shakeOn: () => d.game.settings.shake,
    });
    this.collection = new CollectionScreen(d.uiRoot, {
      account: acc,
      canOpen: () => canOpenBox(this.account),
      examples,
      isUnlocked: (c) => c === 'basic' || meta.unlockedClasses.includes(c),
      equip: (c, id) => this.equip(c, id),
      openBox: (done) => this.box.show(false, this.account.skins.tutorialBoxPending, done),
      click: d.click,
    });
    this.achievements = new AchievementsScreen(d.uiRoot, acc, d.click);
    this.toastEl = el('div', 'skin-toast', d.uiRoot);
    this.toastEl.id = 'skin-toast';
    this.toastEl.hidden = true;

    // Summary panel: inserted into the summary card above its buttons.
    const card = d.summaryCard;
    if (card) {
      const p = el('div', 'skins-summary', null);
      p.id = 'summary-skins';
      this.panelTitle = el('div', 'skins-summary-title', p);
      this.panelTitle.id = 'summary-box-title';
      this.panelBtns = el('div', 'btn-row skins-summary-btns', p);
      const open = button('menu-btn primary', this.panelBtns, SKINS_STR.open, () => {
        d.click();
        this.box.show(false, this.account.skins.tutorialBoxPending, () => this.summaryShown());
      });
      open.id = 'summary-box-open';
      const later = button('menu-btn', this.panelBtns, SKINS_STR.later, () => {
        d.click();
        this.laterPressed = true;
        this.summaryShown();
      });
      later.id = 'summary-box-later';
      this.panelShards = el('div', 'skins-summary-shards', p);
      this.panelShards.id = 'summary-shards';
      card.insertBefore(p, card.querySelector('.summary-btns'));
      this.panel = p;
      p.hidden = true;
    }

    setMenuHooks({
      openTutorialBox: (done) => {
        if (this.account.boxes <= 0) done();
        else if (canOpenBox(this.account)) this.box.show(true, this.account.skins.tutorialBoxPending, done);
        else this.box.showSaved(done);
      },
      openSkinCollection: (key: BallClassKey, onClose: () => void) => {
        const c = (SKIN_CLASSES as readonly string[]).includes(key) ? (key as SkinClassKey) : 'basic';
        this.collection.open(c, onClose);
      },
      openAchievements: (onClose: () => void) => this.achievements.open(onClose),
      skinsBadgeCount: () => this.account.boxes,
    });
    this.syncRenderer();
    this.installDebugApi();
  }

  // ------------------------------------------------------------ game hooks

  /** Every frame while the game runs: drains the game's counters every 0.5 game s. */
  tick(gameTime: number): void {
    if (this.timer.due(gameTime)) this.update();
  }

  /** Drains the game's deltas into the account and runs the check; saves when boxes, shards or unlocks changed. */
  update(): void {
    const c = this.d.game.skinCounters;
    if (c.empty) return;
    const s = this.account.skins;
    const boxes = s.boxes;
    const shards = s.shards;
    const n = this.account.update(c);
    this.dirty = true;
    if (n > 0 || s.boxes !== boxes || s.shards !== shards) this.persist();
    this.toasts.poll(this.account.ach);
  }

  /** A run started (or a slot was loaded): boxes from here on count as "earned this run". */
  runStarted(): void {
    this.boxesAtStart = this.account.boxes;
    this.laterPressed = false;
  }

  /** A run ended: drain (tutorial / Tier 3 box, shard, boss, failed run), check, save. */
  runEnded(): void {
    this.update();
    this.persistIfDirty();
    this.laterPressed = false;
  }

  /** The summary opened (or the box screen over it closed): shows the box offer and the shards. */
  summaryShown(): void {
    const p = this.panel;
    if (!p || !this.panelTitle || !this.panelBtns || !this.panelShards) return;
    const acc = this.account;
    const boxes = acc.boxes;
    const earned = Math.max(0, boxes - this.boxesAtStart);
    const offer = boxes > 0 && !this.laterPressed;
    this.panelBtns.hidden = !offer;
    const ok = canOpenBox(acc);
    const openBtn = this.panelBtns.firstElementChild as HTMLButtonElement | null;
    if (openBtn) {
      openBtn.disabled = !ok;
      setText(openBtn, ok ? SKINS_STR.open : SKINS_STR.comingSoon);
    }
    this.panelTitle.hidden = boxes <= 0;
    setText(this.panelTitle, earned > 0 ? (earned === 1 ? SKINS_STR.boxEarned : SKINS_STR.boxesEarned(earned)) : SKINS_STR.boxesWaiting(boxes));
    p.dataset.earned = String(earned);
    const showShards = acc.skins.tutorialBoxGiven || acc.shards > 0 || boxes > 0;
    this.panelShards.hidden = !showShards;
    setText(this.panelShards, SKINS_STR.shards(acc.shards, SHARDS_PER_BOX));
    p.hidden = boxes <= 0 && !showShards;
  }

  /** Saves when counters moved since the last save (called with the slot autosave). */
  persistIfDirty(): void {
    if (this.dirty) this.persist();
  }

  persist(): void {
    this.dirty = false;
    this.store.save(serializeSkinAccount(this.account));
  }

  /** Real-time UI: achievement toasts. */
  frame(nowMs: number): void {
    if (this.toastUntil > 0 && nowMs < this.toastUntil) {
      this.placeToast();
      return;
    }
    if (this.toastUntil > 0) {
      this.toastUntil = 0;
      this.toastEl.hidden = true;
      this.toastEl.classList.remove('in');
    }
    this.toasts.poll(this.account.ach);
    const k = this.toasts.next();
    if (k < 0) return;
    this.lastToast = SKINS_STR.toast(achievementName(k));
    setText(this.toastEl, this.lastToast);
    this.placeToast();
    this.toastEl.hidden = false;
    this.toastEl.classList.add('in');
    this.toastUntil = nowMs + TOAST_MS;
    this.toastsShown++;
    this.d.play('combo', 1.5);
  }

  /**
   * Where the toast sits (followed while it shows, the screens can change under it): in play under the
   * tool row (the CSS default); in the collection over its grid, never over the class tabs; over a box
   * opening at the very top, above the box card.
   */
  private placeToast(): void {
    // -2: over the box, -1: the CSS default, else px from the top (over the collection grid).
    const at = this.box.visible ? -2 : this.collection.visible ? Math.max(0, Math.round(this.collection.gridTop() + 6)) : -1;
    if (at === this.toastAt) return;
    this.toastAt = at;
    this.toastEl.style.top = at === -2 ? 'calc(var(--safe-top) + 8px)' : at === -1 ? '' : `${at}px`;
  }

  // ------------------------------------------------------------ actions

  /** Opens one waiting box: applies it, adds full-collection points to the slot, saves. */
  openBox(): BoxResult | null {
    // Never waste a box while content is landing (no new skin can come out yet).
    if (!canOpenBox(this.account)) return null;
    const r = this.account.openBox(this.pointsTier());
    if (!r) return null;
    if (r.points > 0) this.d.addPoints(r.points);
    this.persist();
    this.toasts.poll(this.account.ach);
    return r;
  }

  /** Tier for full-collection points: the slot addPoints credits (in play, else the last slot played). */
  private pointsTier(): number {
    if (this.d.slotLoaded()) return this.d.game.tier;
    const raw = this.d.slotRaws[this.d.meta.data.lastSlot - 1] ?? this.d.slotRaws[0] ?? null;
    return slotFacts(raw)?.tier ?? this.d.game.tier;
  }

  equip(cls: SkinClassKey, id: string): void {
    if (!this.account.equip(cls, id)) return;
    this.persist();
    this.syncRenderer();
  }

  private syncRenderer(): void {
    this.d.renderer.setSkins(renderDefs(this.account.skins.equipped));
  }

  // ------------------------------------------------------------ debug

  private installDebugApi(): void {
    const me = (): SkinsApp => this;
    const r = this.d.renderer;
    const api = {
      get boxes(): number {
        return me().account.boxes;
      },
      get shards(): number {
        return me().account.shards;
      },
      get boxesOpened(): number {
        return me().account.skins.boxesOpened;
      },
      /** What the next box would do: 'skin' | 'wait' | 'points'. */
      get outcome(): string {
        return boxOutcome(me().account);
      },
      get tutorialBoxPending(): boolean {
        return me().account.skins.tutorialBoxPending;
      },
      get owned(): string[] {
        return [...me().account.skins.owned];
      },
      get equipped(): Record<string, string> {
        return { ...me().account.skins.equipped };
      },
      /** Skin id the renderer draws per game class id ('default' = the renderer's own look). */
      get drawn(): string[] {
        return [...r.skins.idOf];
      },
      get drawnBalls(): number {
        return r.skins.drawn;
      },
      get achievements(): string[] {
        return me().account.ach.unlocked.reduce<string[]>((out, v, k) => (v === 1 ? [...out, String(k)] : out), []);
      },
      get box(): { state: string; skinId: string | null; rarity: string | null; cls: string | null; points: number; opened: number } {
        const res = me().box.result;
        return { state: me().box.state, skinId: res?.skinId ?? null, rarity: res?.rarity ?? null, cls: res?.cls ?? null, points: res?.points ?? 0, opened: me().box.opened };
      },
      get collection(): { open: boolean; cls: string; items: { id: string; owned: boolean; equipped: boolean; kind: string }[] } {
        const c = me().collection;
        return { open: c.visible, cls: c.cls, items: c.items.map((i) => ({ id: i.id, owned: i.owned, equipped: i.equipped, kind: i.kind })) };
      },
      get achievementsOpen(): boolean {
        return me().achievements.visible;
      },
      get toasts(): number {
        return me().toastsShown;
      },
      get lastToast(): string {
        return me().lastToast;
      },
      /** Equips an owned skin (tests: e.g. legendaries for every class). */
      equip(cls: SkinClassKey, id: string): void {
        me().equip(cls, id);
      },
      /** Steps the box animation by `dt` seconds (tests). */
      boxFrame(dt: number): void {
        me().box.frame(dt);
      },
    };
    (window as unknown as { __skins: typeof api }).__skins = api;
  }
}
