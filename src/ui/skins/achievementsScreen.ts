/**
 * Achievements screen (docs/specs/skins.md §4 + Lead update): the 19
 * achievements with name, condition, progress bar, reward skin and
 * unlocked state. Unlocked rows show their reward skin animated.
 */
import { ACHIEVEMENTS } from '../../config/skins';
import { formatNumber } from '../../game/format';
import type { SkinAccount } from '../../game/skinAccount';
import { skinById } from '../../skins';
import { RARITY_COLOR } from '../../skins/catalog';
import { SKINS_STR } from '../../text/skinsUi';
import { skinText } from '../../text/skins';
import { button, el, setText } from '../dom';
import { drawBody, SkinPreview } from './preview';
import { achievementCondition, achievementName, skinName } from './skinsModel';

const PIC = 52;

export class AchievementsScreen {
  readonly root: HTMLElement;
  private readonly count: HTMLElement;
  private readonly list: HTMLElement;
  private previews: SkinPreview[] = [];
  private onClose: (() => void) | null = null;
  private raf = 0;
  private last = -1;

  constructor(
    parent: HTMLElement,
    private readonly account: () => SkinAccount,
    private readonly click: () => void,
  ) {
    this.root = el('div', 'screen overlay skins-overlay achievements-screen', parent);
    this.root.id = 'achievements-screen';
    this.root.hidden = true;
    const card = el('div', 'card achievements-card', this.root);
    el('h2', 'card-title', card, SKINS_STR.achievementsTitle);
    this.count = el('div', 'collection-total', card);
    this.count.id = 'achievements-count';
    this.list = el('div', 'achievements-list', card);
    this.list.id = 'achievements-list';
    const back = button('menu-btn', card, SKINS_STR.back, () => {
      this.click();
      this.close();
    });
    back.id = 'achievements-back';
  }

  get visible(): boolean {
    return !this.root.hidden;
  }

  open(onClose: () => void): void {
    this.onClose = onClose;
    this.root.hidden = false;
    this.build();
    this.list.scrollTop = 0;
    if (this.raf === 0) {
      this.last = -1;
      const tick = (ts: number): void => {
        this.raf = 0;
        if (this.root.hidden) return;
        const dt = this.last < 0 ? 1 / 60 : Math.min(0.05, (ts - this.last) / 1000);
        this.last = ts;
        for (const p of this.previews) p.frame(dt);
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }
  }

  close(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    if (this.raf !== 0) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.previews = [];
    this.list.replaceChildren();
    const cb = this.onClose;
    this.onClose = null;
    cb?.();
  }

  private build(): void {
    const acc = this.account();
    const d = typeof window !== 'undefined' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
    this.previews = [];
    this.list.replaceChildren();
    let n = 0;
    ACHIEVEMENTS.forEach((a, k) => {
      const done = acc.ach.unlocked[k] === 1;
      if (done) n++;
      const row = el('div', 'ach-row', this.list);
      row.id = `ach-${a.id}`;
      row.dataset.unlocked = done ? '1' : '0';
      row.classList.toggle('done', done);
      const color = RARITY_COLOR[a.rewardRarity];
      row.style.setProperty('--rarity', color);
      const pic = el('div', 'ach-pic', row);
      const canvas = el('canvas', '', pic);
      const def = skinById(a.rewardSkinId) ?? null;
      if (done && def) {
        canvas.className = 'ach-anim';
        canvas.width = Math.round(PIC * d);
        canvas.height = Math.round(PIC * d);
        this.previews.push(new SkinPreview(canvas, def, Math.round(14 * d), k + 1));
      } else {
        canvas.className = 'ach-still';
        drawBody(canvas, def, !done, color);
      }
      const body = el('div', 'ach-body', row);
      el('div', 'ach-name', body, achievementName(k));
      el('div', 'ach-cond', body, achievementCondition(k));
      const have = Math.min(a.threshold, acc.ach.progress(k));
      const bar = el('div', 'ach-bar', body);
      el('div', 'ach-fill', bar).style.width = `${done ? 100 : Math.round((have / a.threshold) * 100)}%`;
      const foot = el('div', 'ach-foot', body);
      el('span', 'ach-prog', foot, done ? SKINS_STR.unlocked : SKINS_STR.progress(formatNumber(have), formatNumber(a.threshold)));
      const reward = el('span', 'ach-reward', foot, SKINS_STR.rewardLine(def ? skinName(def.id, skinText(def.id)?.name) : SKINS_STR.mysterySkin));
      reward.style.color = color;
    });
    setText(this.count, SKINS_STR.achievementsCount(n, ACHIEVEMENTS.length));
  }
}
