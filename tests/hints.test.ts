/**
 * The progressive hints are SHOWN (they never were: hintFor existed and was tested, but no screen called it), at the
 * right fail counts (bosses earlier: an attempt there lasts ~30 s), and short enough to read in a glance on a phone.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { MULTI_PHASE_BOSS_LEVELS } from '../src/systems/ExcuseSelector';
import { BOSS_HINT_AT, HINT_AT, hintFor, hintThresholds } from '../src/systems/ExcuseSystem';

describe('hints reach the screen', () => {
  it('the fail card is given the level hint (Game.ts calls hintFor with the level\'s thresholds, normal mode only)', () => {
    const game = readFileSync('src/core/Game.ts', 'utf8');
    expect(game).toMatch(/hintFor\(def\.strings\[getLang\(\)\]\.hints, p\.fails, hintThresholds\(def\.id\)\)/);
    expect(game).toMatch(/const hint = this\.mode === 'normal' \?/);
    const overlay = readFileSync('src/ui/ExcuseOverlay.ts', 'utf8');
    expect(overlay).toContain("info.pity.hint ? 'pity hinted' : 'pity'");
  });
});

describe('when each hint shows', () => {
  it('normal levels: 3 / 6 / 10 fails; the multi-phase bosses (38, 39, 40, 51, 52): 2 / 4 / 7', () => {
    expect(HINT_AT).toEqual([3, 6, 10]);
    expect(BOSS_HINT_AT).toEqual([2, 4, 7]);
    for (const d of levelRegistry.list()) expect(hintThresholds(d.id), d.id).toEqual(MULTI_PHASE_BOSS_LEVELS.has(d.id) ? BOSS_HINT_AT : HINT_AT);
    expect([...MULTI_PHASE_BOSS_LEVELS].sort()).toEqual(['38-boss-gauntlet', '39-paradox-cup', '40-grand-finale', '51-gate-guard', '52-magic-show']);
  });
  it('every level: nothing before the 1st threshold, then hint 1 → 2 → 3, three different lines', () => {
    for (const d of levelRegistry.list()) {
      const at = hintThresholds(d.id);
      const h = d.strings.vi.hints;
      expect(hintFor(h, at[0] - 1, at), d.id).toBeNull();
      expect(at.map((f) => hintFor(h, f, at)), d.id).toEqual([h[0], h[1], h[2]]);
      expect(new Set(h).size, d.id).toBe(3);
    }
  });
});

describe('short enough for a glance on a phone', () => {
  it('Vietnamese ≤ 92 characters, English ≤ 120 (the 5 longest were cut, the clue kept)', () => {
    for (const d of levelRegistry.list()) {
      for (const h of d.strings.vi.hints) expect([...h].length, `${d.id}: ${h}`).toBeLessThanOrEqual(92);
      for (const h of d.strings.en.hints) expect([...h].length, `${d.id}: ${h}`).toBeLessThanOrEqual(120);
    }
  });
});
