/**
 * The account-wide skins + achievements state in one object (docs/specs/skins.md, Lead update).
 * The app keeps one SkinAccount for all save slots and:
 * - every 0.5 game s, at every run end and once after load: `account.update(game.skinCounters)`;
 * - on "Open": `account.openBox(tier)` then saves;
 * - reads `boxes`, `shards`, `skins.equipped`, `ach.ring` / `ach.events` for the UI.
 */
import { ACHIEVEMENT_BOX, ACHIEVEMENTS, SKIN_CLASSES, type SkinClassKey } from '../config/skins';
import { AchievementTracker } from './achievements';
import { C_BOXES_OPENED, type SkinCounters, type SkinCounterSink } from './skinCounters';
import {
  addShards,
  equip,
  freshSkinState,
  grantTutorialBox,
  openBox,
  type BoxResult,
  type BoxRules,
  type SkinCatalog,
  type SkinState,
} from './skinState';

export class SkinAccount implements SkinCounterSink {
  skins: SkinState;
  readonly ach = new AchievementTracker();
  /** Box odds / pity (tests may override). */
  rules: BoxRules | undefined;
  private readonly onUnlock = (k: number): void => {
    const a = ACHIEVEMENTS[k]!;
    this.skins.owned.add(a.rewardSkinId);
    this.skins.boxes += ACHIEVEMENT_BOX;
  };

  /**
   * @param catalog the skin catalogue (real: src/skins/index.ts)
   * @param isUnlocked class unlocked in any slot (real: `(c) => meta.unlockedClasses.includes(c)`); Basic is always unlocked
   */
  constructor(
    readonly catalog: SkinCatalog,
    public isUnlocked: (cls: SkinClassKey) => boolean,
    boxSeed = 0,
  ) {
    this.skins = freshSkinState(boxSeed);
  }

  /** SkinCounterSink: account counters. */
  get counters(): Float64Array {
    return this.ach.counters;
  }
  get boxes(): number {
    return this.skins.boxes;
  }
  get shards(): number {
    return this.skins.shards;
  }

  grantTutorialBox(): void {
    grantTutorialBox(this.skins);
  }
  addBoxes(n: number): void {
    if (n > 0) this.skins.boxes += Math.floor(n);
  }
  addShards(n: number): void {
    addShards(this.skins, n);
  }

  /** Runs the achievement check (unlock → reward skin + ACHIEVEMENT_BOX boxes). Returns new unlocks. */
  check(): number {
    this.ach.counters[C_BOXES_OPENED] = this.skins.boxesOpened;
    return this.ach.check(this.onUnlock);
  }

  /** Drains a game's deltas (counters, tutorial / Tier 3 boxes, shards) and runs the check. Returns new unlocks. */
  update(game: SkinCounters): number {
    game.drainInto(this);
    return this.check();
  }

  /** Opens one waiting box (null if none), then runs the check (boxesOpened changed). `tier` = current slot's tier. */
  openBox(tier: number): BoxResult | null {
    const r = openBox(this.skins, { catalog: this.catalog, isUnlocked: this.isUnlocked, tier, rules: this.rules });
    if (r) this.check();
    return r;
  }

  equip(cls: SkinClassKey, id: string): boolean {
    return equip(this.skins, this.catalog, cls, id);
  }

  /** Owned box + achievement skins of a class (collection counts). */
  ownedCount(cls: SkinClassKey): number {
    let n = 0;
    for (const id of this.skins.owned) if (this.catalog.skinClass(id) === cls) n++;
    return n;
  }

  /** Classes in collection order. */
  static readonly classes: readonly SkinClassKey[] = SKIN_CLASSES;
}
