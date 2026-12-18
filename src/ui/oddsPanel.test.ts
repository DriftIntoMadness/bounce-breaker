import { describe, expect, it } from 'vitest';
import { BALL_CLASSES, type BallClassKey } from '../config/balance';
import { CLASS_COUNT, CLS_BASIC, CLS_BOUNCY, CLS_HEAVY, CLS_SPLITTER } from '../game/economy';
import { ODDS_ORDER, oddsRows, type OddsView } from './oddsPanel';

function view(unlocked: BallClassKey[], chances: Partial<Record<number, number>>, level: number): OddsView {
  const c = new Float64Array(CLASS_COUNT);
  for (const [k, v] of Object.entries(chances)) c[Number(k)] = v!;
  return { spawnChance: c, levelNumber: level, isClassUnlocked: (k) => k === 'basic' || unlocked.includes(k) };
}

describe('odds panel rows', () => {
  it('lists every buyable class once, common first, legendary last, never the mini', () => {
    expect(ODDS_ORDER.length).toBe(BALL_CLASSES.filter((c) => c.buyable).length);
    expect(ODDS_ORDER[0]).toBe(CLS_BASIC);
    expect(ODDS_ORDER[ODDS_ORDER.length - 1]).toBe(CLS_HEAVY);
    expect(ODDS_ORDER.map((c) => BALL_CLASSES[c]!.key)).not.toContain('mini');
  });

  it('unlocked rows show name, rarity and chance; chances sum to 100%', () => {
    const rows = oddsRows(view(['bouncy', 'splitter'], { [CLS_BASIC]: 0.88, [CLS_BOUNCY]: 0.08, [CLS_SPLITTER]: 0.04 }, 6));
    const basic = rows.find((r) => r.key === 'basic')!;
    expect(basic).toMatchObject({ name: 'Basic', rarityName: 'Common', chance: '88%', unlocked: true });
    expect(rows.find((r) => r.key === 'bouncy')).toMatchObject({ name: 'Bouncy', rarityName: 'Uncommon', color: '#4ade80', chance: '8%' });
    expect(rows.find((r) => r.key === 'splitter')).toMatchObject({ rarityName: 'Rare', color: '#3b9cff', chance: '4%' });
    expect(rows.reduce((s, r) => s + r.frac, 0)).toBeCloseTo(1);
  });

  it('locked rows show "?" and the level that opens them, or "Unlock in the tree" once reached', () => {
    const rows = oddsRows(view([], { [CLS_BASIC]: 1 }, 3));
    const heavy = rows.find((r) => r.key === 'heavy')!;
    expect(heavy).toMatchObject({ name: '?', unlocked: false, rarityName: 'Legendary', color: '#ffc83d', frac: 0 });
    expect(heavy.chance).toMatch(/^Reach Level \d+$/);
    const bouncy = rows.find((r) => r.key === 'bouncy')!;
    expect(bouncy.chance).toBe('Unlock in the tree');
  });
});
