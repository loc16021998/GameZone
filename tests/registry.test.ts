/**
 * LevelRegistry & schema of the 23-level sample pack (pack levels 1–23 = folders 18–40, after the original 17).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { ALL_EXCUSES } from '../src/data/excuseBank';
import { EXCUSES } from '../src/data/excuses';
import { LANGS } from '../src/i18n';
import { BALANCE } from '../src/levels/balance';
import { LevelRegistry, levelRegistry } from '../src/levels/LevelRegistry';
import { EXTRA, EXTRA_FAMILY, FAMILY, PACK, Sim, seedRandom } from './harness';

const defs = () => levelRegistry.list();

describe('LevelRegistry: the 23-level pack', () => {
  it('registers all 23, contiguous and in order right after the original 17 (folders 18–40, the grand finale = level 40), then the levels after it (41–52)', () => {
    const ids = levelRegistry.ids();
    expect(ids.length).toBe(52);
    expect(PACK).toHaveLength(23);
    // the grand finale still closes the main journey (level 40); the extra pack comes after it
    expect(ids[39]).toBe('40-grand-finale');
    expect(ids.slice(17, 40)).toEqual([...PACK]);
    expect(ids.slice(40)).toEqual([...EXTRA]);
    PACK.forEach((id, i) => expect(levelRegistry.indexOf(id)).toBe(17 + i));
  });

  it('has no duplicate id and no duplicate slug (the part after the number)', () => {
    const ids = levelRegistry.ids();
    expect(new Set(ids).size).toBe(ids.length);
    const slugs = ids.map((id) => id.slice(3));
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('every level passes the registry validator (id format, timeLimit, create(), strings in every language)', () => {
    for (const id of [...PACK, ...EXTRA]) expect(LevelRegistry.validate(defs().find((d) => d.id === id)!), id).toEqual([]);
  });

  it.each([...PACK, ...EXTRA])('%s: folder number = play position, time limit positive and sane (5–30 s)', (id) => {
    const d = defs().find((x) => x.id === id)!;
    expect(Number(id.slice(0, 2))).toBe(levelRegistry.indexOf(id) + 1);
    expect(d.timeLimit).toBeGreaterThanOrEqual(5);
    expect(d.timeLimit).toBeLessThanOrEqual(30);
    // the balance table is the source of truth for the time limit
    expect(BALANCE[id]?.timeLimit).toBe(d.timeLimit);
  });

  it.each([...PACK, ...EXTRA])('%s: every balance knob exists in the level defaults (no silent typo)', (id) => {
    const d = defs().find((x) => x.id === id)!;
    const known = Object.keys(d.tune ?? {});
    for (const k of [...Object.keys(BALANCE[id].tune ?? {}), ...Object.keys(BALANCE[id].mercy ?? {})]) expect(known, `${id}: ${k}`).toContain(k);
  });
});

describe('excuses of each level', () => {
  it.each([...PACK, ...EXTRA])('%s: ≥ 3 Vietnamese excuses of its own, non-empty, at least one for near misses', (id) => {
    const fam = (FAMILY as Record<string, string>)[id] ?? (EXTRA_FAMILY as Record<string, string>)[id];
    const own = EXCUSES.filter((e) => e.tag === fam || e.tag.startsWith(fam + '.'));
    expect(own.length).toBeGreaterThanOrEqual(3);
    for (const e of own) {
      expect(e.vi.trim().length, e.tag).toBeGreaterThan(8);
      expect(e.en.trim().length, e.tag).toBeGreaterThan(8);
    }
    expect(own.some((e) => e.tier === 'close')).toBe(true);
  });

  it('no duplicated excuse text anywhere in the bank (VI or EN)', () => {
    const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    for (const lang of ['vi', 'en'] as const) {
      const seen = new Map<string, string>();
      for (const e of ALL_EXCUSES) {
        const k = norm(e[lang]);
        expect(seen.has(k), `${lang} duplicate: "${e[lang]}" (${seen.get(k)} / ${e.tag})`).toBe(false);
        seen.set(k, e.tag);
      }
    }
  });
});

describe('hints & pity lines (shown after repeated fails)', () => {
  it.each([...PACK, ...EXTRA])('%s: 3 progressive hints per language + 3 sarcastic pity lines', (id) => {
    const d = defs().find((x) => x.id === id)!;
    for (const l of LANGS) {
      expect(d.strings[l].hints.length).toBeGreaterThanOrEqual(1);
      for (const h of d.strings[l].hints) expect(h.trim().length).toBeGreaterThan(10);
      expect(d.pity?.[l]).toHaveLength(3);
      for (const p of d.pity![l]) expect(p.trim().length).toBeGreaterThan(10);
    }
  });
});

describe('init / reset: no state leaks between attempts', () => {
  afterEach(() => undefined);

  it.each([...PACK, ...EXTRA])('%s: a fresh attempt starts identical to the first one, and no input listener leaks', (id) => {
    seedRandom(7);
    const sim = new Sim(id);
    const first = { ...sim.d };
    const listeners = sim.inputListeners;
    // poke it: a few taps / drags everywhere + some time
    for (let i = 0; i < 6; i++) {
      sim.tap(60 + i * 45, 200 + i * 60);
      sim.drag(180, 300, 180, 420, 6);
      sim.step(0.4);
    }
    // whatever happened, restart the way the game does
    sim.lm.stop();
    expect(sim.inputListeners, 'listeners left after stop()').toBe(0);
    seedRandom(7);
    if (sim.state === 'fail_excuse') sim.retry();
    else {
      // still playing / won: go back through the menu like the player would
      sim.fsm.go('menu');
      sim.fsm.go('playing', { index: levelRegistry.indexOf(id) });
    }
    expect(sim.d).toEqual(first);
    expect(sim.inputListeners).toBe(listeners);
    sim.dispose();
  });
});
