/**
 * TitleAnnouncer: the cheer / tease shown when a "Báo Thủ" title unlocks (pure, tests/title-announcer.test.ts).
 *
 * The 8 titles keep their own names / thresholds (systems/Titles.ts). Each gets one line, matched BY MEANING
 * (the brief's 8 lines map 1:1 onto the game's 8 titles):
 *   rank 1 apprentice     "…cú lừa đầu tiên chỉ là lời chào làm quen thôi."
 *   rank 2 almost         "…99% về đích rồi tự dưng... diễn thêm mấy pha kịch tính."
 *   rank 3 button_victim  "…Bị lừa bao nhiêu lần vẫn bấm 'Thử lại ngay' không chùn bước."
 *   rank 4 spiritual      "…Thua không phải do tay, mà do vũ trụ chưa đồng ý."
 *   rank 5 excuse_king    "…Lý do lúc nào cũng mượt hơn cả đường đi của nhân vật."
 *   rank 6 comeback       "…Nổi quạu trong lòng nhưng ngón tay vẫn đều đặn bấm tiếp."
 *   rank 7 rebel          "…Nhiều cú ngã ngửa tới mức chính màn chơi cũng bất ngờ."
 *   rank 8 legend         "…Bạn đã biến mọi pha 'báo' thành nghệ thuật giải trí bất bại."
 * {t} = the title's own name, so a renamed title can never be announced with a stale name.
 *
 * announceTitles(before, after): titles are independent achievements and are never taken back, so
 *   - only titles in `after` but not in `before` are new (each one is announced exactly once in a lifetime,
 *     because TitleStore persists `unlocked`);
 *   - tier = the highest rank owned; tierUp = tierAfter > tierBefore; several titles at once (a jump) →
 *     ONE announcement: the highest new title's line + "+n more" (never a queue of banners over the game).
 */
import type { Lang } from '../i18n';
import { TITLES, titleById, type TitleDef, type TitleId } from './Titles';

export const TITLE_UNLOCK_LINES: Readonly<Record<TitleId, Record<Lang, string>>> = {
  apprentice: {
    vi: "Chúc mừng! Bạn vừa mở khóa '{t}'—cú lừa đầu tiên chỉ là lời chào làm quen thôi.",
    en: "Congrats! You unlocked '{t}'—the first trick was just a friendly hello.",
  },
  almost: {
    vi: "Chúc mừng '{t}'! 99% về đích rồi tự dưng... diễn thêm mấy pha kịch tính.",
    en: "Congrats, '{t}'! 99% of the way there, then... a few extra dramatic scenes.",
  },
  button_victim: {
    vi: "Mở khóa '{t}'! Bị lừa bao nhiêu lần vẫn bấm 'Thử lại ngay' không chùn bước.",
    en: "Unlocked '{t}'! Fooled again and again, still pressing 'Retry now' without blinking.",
  },
  spiritual: {
    vi: "Danh hiệu mới: '{t}'! Thua không phải do tay, mà do vũ trụ chưa đồng ý.",
    en: "New title: '{t}'! It wasn't your hand, the universe just didn't approve yet.",
  },
  excuse_king: {
    vi: "Mở khóa '{t}'! Lý do lúc nào cũng mượt hơn cả đường đi của nhân vật.",
    en: "Unlocked '{t}'! Your excuses always run smoother than your character.",
  },
  comeback: {
    vi: "Chúc mừng '{t}'! Nổi quạu trong lòng nhưng ngón tay vẫn đều đặn bấm tiếp.",
    en: "Congrats, '{t}'! Fuming inside, but the finger keeps tapping right on.",
  },
  rebel: {
    vi: "Danh hiệu mới: '{t}'! Nhiều cú ngã ngửa tới mức chính màn chơi cũng bất ngờ.",
    en: "New title: '{t}'! So many plot twists even the levels were surprised.",
  },
  legend: {
    vi: "Đỉnh cao '{t}'! Bạn đã biến mọi pha 'báo' thành nghệ thuật giải trí bất bại.",
    en: "Peak '{t}'! You turned every flop into undefeated entertainment art.",
  },
};

/** The line for one title, in a language (the title's own name filled in). */
export function unlockLine(def: TitleDef, lang: Lang): string {
  return TITLE_UNLOCK_LINES[def.id][lang].replace('{t}', def.name[lang]);
}

/** Highest rank among these ids (0 = none). Unknown ids are ignored. */
export function tierOf(ids: readonly string[]): number {
  return ids.reduce((m, id) => Math.max(m, titleById(id)?.rank ?? 0), 0);
}

export interface TitleAnnouncement {
  /** every title new in this step, rank order (lowest first) */
  titles: TitleDef[];
  /** the one the banner is about: the highest-rank new title */
  headline: TitleDef;
  tierBefore: number;
  tierAfter: number;
  /** the highest rank owned went up (false when only a lower-rank title was added) */
  tierUp: boolean;
  /** tiers climbed at once (tierAfter − tierBefore, ≥ 0) */
  jumped: number;
}

/** What unlocked between two snapshots of the owned titles; null when nothing new (replays, damaged data). */
export function announceTitles(before: readonly string[], after: readonly string[]): TitleAnnouncement | null {
  const had = new Set(before);
  const titles = TITLES.filter((t) => after.includes(t.id) && !had.has(t.id));
  if (!titles.length) return null;
  const tierBefore = tierOf(before);
  const tierAfter = Math.max(tierBefore, tierOf(after));
  return { titles, headline: titles[titles.length - 1], tierBefore, tierAfter, tierUp: tierAfter > tierBefore, jumped: tierAfter - tierBefore };
}

/**
 * Two announcements before the banner could show (e.g. a title on the loss + another on the card): one banner,
 * from the earliest "before" to the latest "after".
 */
export function mergeAnnouncements(a: TitleAnnouncement | null, b: TitleAnnouncement | null): TitleAnnouncement | null {
  if (!a) return b;
  if (!b) return a;
  const titles = TITLES.filter((t) => a.titles.includes(t) || b.titles.includes(t));
  const tierBefore = Math.min(a.tierBefore, b.tierBefore);
  const tierAfter = Math.max(a.tierAfter, b.tierAfter);
  return { titles, headline: titles[titles.length - 1], tierBefore, tierAfter, tierUp: tierAfter > tierBefore, jumped: tierAfter - tierBefore };
}

export interface BannerText {
  icon: string;
  /** "🏅 DANH HIỆU MỚI" or "⬆️ LÊN HẠNG 4/8" */
  kicker: string;
  line: string;
  /** "+2 danh hiệu khác: 😱 🔴" (null when only one) */
  more: string | null;
}

/** The banner's text (templates from i18n: tbKicker, tbTierUp {n} {t}, tbMore {n} {icons}). */
export function bannerText(a: TitleAnnouncement, lang: Lang, u: { tbKicker: string; tbTierUp: string; tbMore: string }): BannerText {
  const others = a.titles.filter((t) => t !== a.headline);
  return {
    icon: a.headline.icon,
    kicker: a.tierUp ? u.tbTierUp.replace('{n}', String(a.tierAfter)).replace('{t}', String(TITLES.length)) : u.tbKicker,
    line: unlockLine(a.headline, lang),
    more: others.length ? u.tbMore.replace('{n}', String(others.length)).replace('{icons}', others.map((t) => t.icon).join(' ')) : null,
  };
}
