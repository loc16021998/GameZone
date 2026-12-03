/**
 * The instruction banner at the start of a level: long enough to read (by text length), a tap skips it after 0.8 s,
 * "Thử lại ngay" stays instant.
 */
import { describe, expect, it } from 'vitest';
import { canSkipIntro, INTRO_MAX, INTRO_MIN, INTRO_QUICK, INTRO_SKIP_AFTER, introSeconds } from '../src/core/introTiming';
import { setLang } from '../src/i18n';
import { levelRegistry } from '../src/levels/LevelRegistry';
import { Hud } from '../src/ui/Hud';

describe('introSeconds', () => {
  it('first entry: 2 s minimum, grows with the text, capped at 3.2 s', () => {
    expect(introSeconds('Chạm!', false)).toBe(INTRO_MIN);
    expect(introSeconds('x'.repeat(60), false)).toBeCloseTo(2.7, 5);
    expect(introSeconds('x'.repeat(400), false)).toBe(INTRO_MAX);
    expect(introSeconds('x'.repeat(40), false)).toBeLessThan(introSeconds('x'.repeat(60), false));
    // emoji / Vietnamese diacritics count as one character each
    expect(introSeconds('🐰'.repeat(60), false)).toBeCloseTo(introSeconds('ầ'.repeat(60), false), 5);
  });
  it('"Thử lại ngay": always the quick 0.3 s, whatever the text', () => {
    expect(introSeconds('x'.repeat(400), true)).toBe(INTRO_QUICK);
  });
  it('every level, in both languages, gets 2–3.2 s (longer than the old fixed 1.1 s)', () => {
    for (const d of levelRegistry.list())
      for (const l of ['vi', 'en'] as const) {
        const t = introSeconds(d.strings[l].instruction, false);
        expect(t, `${d.id} ${l}`).toBeGreaterThanOrEqual(INTRO_MIN);
        expect(t, `${d.id} ${l}`).toBeLessThanOrEqual(INTRO_MAX);
      }
  });
  it('a tap skips only after 0.8 s, and never a quick retry intro', () => {
    expect(canSkipIntro(0.3, false)).toBe(false);
    expect(canSkipIntro(INTRO_SKIP_AFTER, false)).toBe(true);
    expect(canSkipIntro(2, true)).toBe(false);
  });
});

describe('Hud banner', () => {
  it('first entry: the instruction + "👆 Chạm để bắt đầu"; a retry: the instruction only', () => {
    setLang('vi');
    const layer = document.createElement('div');
    const hud = new Hud(layer, () => {}, () => {});
    hud.show('Màn 1', 'Nút Nhút Nhát', 'Bấm vào nút!', false);
    const banner = layer.querySelector('.banner')!;
    expect(banner.firstChild?.textContent).toBe('Bấm vào nút!');
    expect(banner.querySelector('.banner-tap')?.textContent).toBe('👆 Chạm để bắt đầu');
    hud.show('Màn 1', 'Nút Nhút Nhát', 'Bấm vào nút!', true);
    expect(banner.textContent).toBe('Bấm vào nút!');
    expect(banner.querySelector('.banner-tap')).toBeNull();
  });
});
