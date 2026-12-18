// Phase 4c preview 3: tree effect lines of the special pixel nodes (docs/specs/phase4c-random-spawns.md §8).
import { describe, expect, it } from 'vitest';
import { nodeEffect } from './treeText';

const view = (lv: Record<string, number>) => ({ nodeLevel: (id: string): number => lv[id] ?? 0, heavyUnlocked: false });

describe('special pixel node lines', () => {
  it('Unlock: the share at unlock, then "unlocked"', () => {
    expect(nodeEffect(view({}), 'goldPixelUnlock')).toBe('Gold pixels appear on every map (0.3% of the picture): ×10 coins');
    expect(nodeEffect(view({}), 'ballPixelUnlock')).toMatch(/^Ball pixels appear on every map \(0\.15% of the picture\)/);
    expect(nodeEffect(view({}), 'bombPixelUnlock')).toMatch(/^Bomb pixels appear on every map \(0\.5% of the picture\)/);
    expect(nodeEffect(view({ goldPixelUnlock: 1 }), 'goldPixelUnlock')).toBe('Gold pixels unlocked');
  });

  it('Chance: "now → next of the picture", max shows the final share', () => {
    expect(nodeEffect(view({ goldPixelUnlock: 1 }), 'goldPixelChance')).toBe('Gold pixels 0.3% → 0.4% of the picture');
    expect(nodeEffect(view({}), 'goldPixelChance')).toBe('Gold pixels 0.3% → 0.4% of the picture'); // still locked: same preview
    expect(nodeEffect(view({ ballPixelUnlock: 1 }), 'ballPixelChance')).toBe('Ball pixels 0.15% → 0.2% of the picture');
    expect(nodeEffect(view({ bombPixelUnlock: 1, bombPixelChance: 4 }), 'bombPixelChance')).toBe('Bomb pixels 1.3% → 1.5% of the picture');
    expect(nodeEffect(view({ goldPixelUnlock: 1, goldPixelChance: 5 }), 'goldPixelChance')).toBe('Gold pixels 0.8% of the picture');
  });
});
