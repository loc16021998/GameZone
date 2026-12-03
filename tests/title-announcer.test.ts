/**
 * "Báo Thủ" title unlock announcements: the 8 lines, tier changes (A → B), jumps, once per title, the banner.
 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SafeStorage } from '../src/core/SafeStorage';
import { UI_EN, UI_VI } from '../src/i18n/ui';
import { announceTitles, bannerText, mergeAnnouncements, tierOf, TITLE_UNLOCK_LINES, unlockLine } from '../src/systems/TitleAnnouncer';
import { TITLES, TitleStore, type TitleId, type TitleStats } from '../src/systems/Titles';
import { BANNER_MS, TitleBanner } from '../src/ui/TitleBanner';

const ids = (...r: number[]) => r.map((k) => TITLES[k - 1].id);
const STATS = (o: Partial<TitleStats> = {}): TitleStats => ({
  totalFails: 0,
  nearMissCount: 0,
  trappedButtonCount: 0,
  maxConsecutiveFailsOnLevel: 0,
  unlockedExcuseCount: 0,
  retryStreakWins: 0,
  clearedTwistLevels: 0,
  completedFinale: false,
  ...o,
});

beforeEach(() => {
  localStorage.clear();
  SafeStorage.clearMemory('binh-tinh-nao/');
});

// ====================================================================== the 8 lines
describe('the 8 unlock lines', () => {
  it('every title (ranks 1…8, in order) has a VI + EN line that names it', () => {
    expect(TITLES.map((t) => t.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(Object.keys(TITLE_UNLOCK_LINES).sort()).toEqual(TITLES.map((t) => t.id).sort());
    for (const t of TITLES) {
      for (const lang of ['vi', 'en'] as const) {
        const line = unlockLine(t, lang);
        expect(line.length, `${t.id}/${lang}`).toBeGreaterThan(30);
        expect(line, `${t.id}/${lang}`).toContain(t.name[lang]);
        expect(line).not.toMatch(/\{\w*\}/);
      }
    }
    const vi = TITLES.map((t) => unlockLine(t, 'vi'));
    expect(new Set(vi).size).toBe(8);
  });

  it('the lines are the brief\'s 8, matched to the game\'s titles by meaning (game names kept)', () => {
    const L = (id: TitleId) => unlockLine(TITLES.find((t) => t.id === id)!, 'vi');
    expect(L('apprentice')).toBe("Chúc mừng! Bạn vừa mở khóa 'Tập Sự Cà Nhắc'—cú lừa đầu tiên chỉ là lời chào làm quen thôi.");
    expect(L('spiritual')).toBe("Danh hiệu mới: 'Báo Thủ Hệ Tâm Linh'! Thua không phải do tay, mà do vũ trụ chưa đồng ý.");
    expect(L('almost')).toContain('99% về đích rồi tự dưng... diễn thêm mấy pha kịch tính.');
    expect(L('button_victim')).toContain("Bị lừa bao nhiêu lần vẫn bấm 'Thử lại ngay' không chùn bước.");
    expect(L('excuse_king')).toContain('Lý do lúc nào cũng mượt hơn cả đường đi của nhân vật.');
    expect(L('comeback')).toContain('Nổi quạu trong lòng nhưng ngón tay vẫn đều đặn bấm tiếp.');
    expect(L('rebel')).toContain('Nhiều cú ngã ngửa tới mức chính màn chơi cũng bất ngờ.');
    expect(L('legend')).toContain("Bạn đã biến mọi pha 'báo' thành nghệ thuật giải trí bất bại.");
  });
});

// ====================================================================== A → B
describe('announceTitles: tier A → B', () => {
  it('nothing new (a replay at the same tier, or the same list) → no announcement', () => {
    expect(announceTitles([], [])).toBeNull();
    expect(announceTitles(ids(1, 2, 4), ids(1, 2, 4))).toBeNull();
    // titles are never taken back; a damaged / shorter "after" must not announce anything either
    expect(announceTitles(ids(1, 2, 4), ids(1))).toBeNull();
    expect(announceTitles(ids(1), ['nope', 'legendary'])).toBeNull();
  });

  it('B > A by one: the new tier\'s line', () => {
    const a = announceTitles([], ids(1))!;
    expect(a).toMatchObject({ tierBefore: 0, tierAfter: 1, tierUp: true, jumped: 1 });
    expect(a.headline.id).toBe('apprentice');
    const b = announceTitles(ids(1), ids(1, 2))!;
    expect(b).toMatchObject({ tierBefore: 1, tierAfter: 2, tierUp: true, jumped: 1 });
    expect(b.headline.id).toBe('almost');
  });

  it('a jump of several tiers at once: ONE announcement for the highest new title, the others listed', () => {
    const a = announceTitles(ids(1), ids(1, 2, 3, 4))!;
    expect(a).toMatchObject({ tierBefore: 1, tierAfter: 4, tierUp: true, jumped: 3 });
    expect(a.headline.id).toBe('spiritual');
    expect(a.titles.map((t) => t.id)).toEqual(ids(2, 3, 4));
    const t = bannerText(a, 'vi', UI_VI);
    expect(t.kicker).toBe('⬆️ LÊN HẠNG 4/8');
    expect(t.line).toContain('Báo Thủ Hệ Tâm Linh');
    expect(t.more).toBe('+2 danh hiệu khác: 😱 🔴');
  });

  it('a new LOWER title while a higher one is owned: announced once as "new title", but no tier-up', () => {
    const a = announceTitles(ids(1, 4), ids(1, 2, 4))!;
    expect(a).toMatchObject({ tierBefore: 4, tierAfter: 4, tierUp: false, jumped: 0 });
    expect(a.headline.id).toBe('almost');
    expect(bannerText(a, 'vi', UI_VI)).toMatchObject({ kicker: '🏅 DANH HIỆU MỚI', more: null });
    expect(bannerText(a, 'en', UI_EN).kicker).toBe('🏅 NEW TITLE');
  });

  it('tierOf ignores unknown ids', () => {
    expect(tierOf([])).toBe(0);
    expect(tierOf(['x', 'legend', 'apprentice'])).toBe(8);
  });

  it('merge: two steps before the banner shows → one banner from the first "before" to the last "after"', () => {
    const m = mergeAnnouncements(announceTitles(ids(1), ids(1, 2)), announceTitles(ids(1, 2), ids(1, 2, 5)))!;
    expect(m).toMatchObject({ tierBefore: 1, tierAfter: 5, jumped: 4, tierUp: true });
    expect(m.headline.id).toBe('excuse_king');
    expect(m.titles.map((t) => t.id)).toEqual(ids(2, 5));
    expect(mergeAnnouncements(null, null)).toBeNull();
  });
});

// ====================================================================== with the real store: once per title
describe('once per title, never stuck (TitleStore + announcer, like Game.checkTitles)', () => {
  /** Game.checkTitles in miniature: snapshot → update → announce; the "pending" slot is flushed by the card */
  const step = (store: TitleStore, stats: TitleStats, pending: ReturnType<typeof announceTitles>) => {
    const before = [...store.unlocked];
    store.update(stats);
    return mergeAnnouncements(pending, announceTitles(before, store.unlocked));
  };

  it('first loss → tier 1; replaying with the same stats never announces it again (also after a reload)', () => {
    const s = new TitleStore();
    const a = step(s, STATS({ totalFails: 1 }), null);
    expect(a?.headline.id).toBe('apprentice');
    for (let i = 0; i < 5; i++) expect(step(s, STATS({ totalFails: 1 + i }), null)).toBeNull();
    expect(step(new TitleStore(), STATS({ totalFails: 9 }), null)).toBeNull(); // persisted
  });

  it('a jump in one loss (near misses + traps + a fail streak) → one banner; the next loss starts clean', () => {
    const s = new TitleStore();
    step(s, STATS({ totalFails: 1 }), null);
    const jump = step(s, STATS({ totalFails: 6, nearMissCount: 3, trappedButtonCount: 3, maxConsecutiveFailsOnLevel: 5 }), null)!;
    expect(jump).toMatchObject({ tierBefore: 1, tierAfter: 4, jumped: 3 });
    expect(jump.titles.map((t) => t.id)).toEqual(['almost', 'button_victim', 'spiritual']);
    // flushed by the card → the following attempt has nothing pending and nothing new
    expect(step(s, STATS({ totalFails: 7, nearMissCount: 4, trappedButtonCount: 3, maxConsecutiveFailsOnLevel: 6 }), null)).toBeNull();
  });

  it('two checks before the card (the loss + the excuse just heard) are merged, not lost', () => {
    const s = new TitleStore();
    step(s, STATS({ totalFails: 1 }), null);
    let pending = step(s, STATS({ totalFails: 2, nearMissCount: 3 }), null);
    pending = step(s, STATS({ totalFails: 2, nearMissCount: 3, unlockedExcuseCount: 15 }), pending);
    expect(pending?.titles.map((t) => t.id)).toEqual(['almost', 'excuse_king']);
    expect(pending?.headline.id).toBe('excuse_king');
  });
});

// ====================================================================== the banner
describe('TitleBanner (UI)', () => {
  let layer: HTMLElement;
  beforeEach(() => {
    vi.useFakeTimers();
    layer = document.body.appendChild(document.createElement('div'));
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it('shows kicker + line (+ others), replaces the previous one, removes itself after BANNER_MS', () => {
    const b = new TitleBanner(layer);
    const a = announceTitles(ids(1), ids(1, 2, 4))!;
    b.show(bannerText(a, 'vi', UI_VI));
    expect(layer.querySelector('.tb-kicker')?.textContent).toBe('⬆️ LÊN HẠNG 4/8');
    expect(layer.querySelector('.tb-line')?.textContent).toContain('vũ trụ chưa đồng ý');
    expect(layer.querySelector('.tb-more')?.textContent).toBe('+1 danh hiệu khác: 😱');
    expect(layer.querySelector('.title-banner')?.getAttribute('role')).toBe('status');
    b.show(bannerText(announceTitles([], ids(1))!, 'vi', UI_VI));
    expect(layer.querySelectorAll('.title-banner')).toHaveLength(1);
    vi.advanceTimersByTime(BANNER_MS - 10);
    expect(b.open).toBe(true);
    vi.advanceTimersByTime(20);
    expect(b.open).toBe(false);
    expect(layer.querySelector('.title-banner')).toBeNull();
  });

  it('a quick "Thử lại ngay" shrinks it to one line and it leaves soon after (never stuck over the level)', () => {
    const b = new TitleBanner(layer);
    b.show(bannerText(announceTitles([], ids(1))!, 'vi', UI_VI));
    vi.advanceTimersByTime(300);
    b.shrink();
    expect(layer.querySelector('.title-banner')?.classList.contains('compact')).toBe(true);
    vi.advanceTimersByTime(1250);
    expect(b.open).toBe(false);
    b.shrink(); // nothing showing: no-op
    b.hide();
    expect(b.open).toBe(false);
  });

  it('toasts shown while the banner is up line up BELOW it (never hidden under it)', async () => {
    const { toast } = await import('../src/ui/ReportCard');
    const b = new TitleBanner(layer);
    b.show(bannerText(announceTitles([], ids(1))!, 'vi', UI_VI));
    const node = layer.querySelector('.title-banner') as HTMLElement;
    Object.defineProperty(node, 'offsetTop', { configurable: true, get: () => 10 });
    Object.defineProperty(node, 'offsetHeight', { configurable: true, get: () => 96 });
    toast(layer, 'A', 2600);
    toast(layer, 'B', 2600);
    const [a, c] = [...layer.querySelectorAll('.toast')] as HTMLElement[];
    expect(a.style.top).toBe('116px');
    expect(c.style.top).toBe('160px');
    b.hide();
    toast(layer, 'C', 2600);
    expect((layer.querySelectorAll('.toast')[2] as HTMLElement).style.top).toBe(`${70 + 2 * 44}px`);
  });

  it('CSS: never takes a touch, top of the stage (not the thumb zone), ≤ 3 lines, compositor-only animation', () => {
    const css = readFileSync('src/styles.css', 'utf8');
    const block = css.slice(css.indexOf('.title-banner {'), css.indexOf('}', css.indexOf('.title-banner {')));
    expect(block).toContain('pointer-events: none !important');
    expect(block).toMatch(/top: 10px/);
    expect(block).not.toMatch(/bottom:/);
    expect(css).toContain('.title-banner * { pointer-events: none !important; }');
    expect(css).toMatch(/\.tb-line \{[^}]*-webkit-line-clamp: 3/);
    const kf = css.slice(css.indexOf('@keyframes title-banner'), css.indexOf('}\n}', css.indexOf('@keyframes title-banner')));
    for (const prop of kf.matchAll(/([a-z-]+)\s*:/g)) expect(['opacity', 'transform']).toContain(prop[1]);
  });
});
