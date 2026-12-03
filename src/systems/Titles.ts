/**
 * "Báo Thủ" titles: 8 joke titles shared by the whole game (every level, every mode feeds them).
 *
 *   evaluateTitles(stats, prev)  pure: which titles the stats earn, UNION the ones already owned
 *                                (a title is never taken back: resetting a level, a new session or a
 *                                smaller stat can't remove it).
 *   TitleStore                   persists the unlocked list + the active (shown) title + the two
 *                                counters no other store keeps (wins right after Retry, longest fail
 *                                streak on one level).
 *   collectTitleStats(...)       builds TitleStats from the existing stores (Locker, Progress, ExcuseDex,
 *                                Hall of Fame, Daily) so no stat is counted twice.
 *
 * The active title is the highest-rank one unless the player picked another in the locker.
 */
import { SafeStorage } from '../core/SafeStorage';
import type { Lang } from '../i18n';

export interface TitleStats {
  /** lifetime losses (all modes but the first-run hook) */
  totalFails: number;
  /** losses that were near misses */
  nearMissCount: number;
  /** times the player pressed a trap / fake button (FOOLED_TAG losses) */
  trappedButtonCount: number;
  /** longest run of consecutive losses on a single level */
  maxConsecutiveFailsOnLevel: number;
  /** distinct excuses heard (the ExcuseDex's unlockedExcuseIds) */
  unlockedExcuseCount: number;
  /** wins on an attempt started with "Retry" (right after a loss) */
  retryStreakWins: number;
  /** reversal / rule-twist / boss levels cleared (+ bonus rounds won) */
  clearedTwistLevels: number;
  /** the grand finale cleared (or another top milestone: a 7-day daily streak) */
  completedFinale: boolean;
}

export type TitleId = 'apprentice' | 'almost' | 'button_victim' | 'spiritual' | 'excuse_king' | 'comeback' | 'rebel' | 'legend';

export interface TitleDef {
  id: TitleId;
  /** 1 (easiest) … 8 (the top one); the default active title is the highest rank owned */
  rank: number;
  icon: string;
  name: Record<Lang, string>;
  /** how to get it (shown on locked titles in the locker) */
  need: Record<Lang, string>;
  test: (s: TitleStats) => boolean;
}

/** Thresholds, in one place (tests use them). */
export const TITLE_AT = {
  apprentice: 1, // first loss
  almost: 3, // near misses
  button_victim: 3, // trap buttons pressed
  spiritual: 5, // consecutive losses on one level
  excuse_king: 15, // distinct excuses heard
  comeback: 3, // wins right after a retry
  rebel: 3, // twist / boss levels cleared
} as const;

/** Levels whose rule is reversed or twisted, and the bosses (Kẻ Phản Kháng Quy Luật). */
export const TWIST_LEVELS: readonly string[] = [
  '12-dont-touch',
  '18-polite-door',
  '19-skip-ad',
  '20-boss-watch',
  '37-snooze-alarm',
  '38-boss-gauntlet',
  '39-paradox-cup',
  '40-grand-finale',
  '51-gate-guard', // the mini-boss of extra pack 2
  '52-magic-show', // the misdirection boss closing 46–51
];

export const FINALE_LEVEL = '40-grand-finale';
/** a daily streak this long also counts as the "high milestone" */
export const MILESTONE_DAILY_STREAK = 7;

export const TITLES: readonly TitleDef[] = [
  {
    id: 'apprentice',
    rank: 1,
    icon: '🐣',
    name: { vi: 'Tập Sự Cà Nhắc', en: 'Wobbly Apprentice' },
    need: { vi: 'Thua lần đầu tiên', en: 'Lose for the first time' },
    test: (s) => s.totalFails >= TITLE_AT.apprentice,
  },
  {
    id: 'almost',
    rank: 2,
    icon: '😱',
    name: { vi: 'Chuyên Gia Suýt Thắng', en: 'Almost-Won Expert' },
    need: { vi: `Thua sát nút ${TITLE_AT.almost} lần`, en: `Lose by a hair ${TITLE_AT.almost} times` },
    test: (s) => s.nearMissCount >= TITLE_AT.almost,
  },
  {
    id: 'button_victim',
    rank: 3,
    icon: '🔴',
    name: { vi: 'Nạn Nhân Của Nút Bấm', en: 'Victim of the Button' },
    need: { vi: `Bấm nhầm nút bẫy ${TITLE_AT.button_victim} lần`, en: `Press a trap button ${TITLE_AT.button_victim} times` },
    test: (s) => s.trappedButtonCount >= TITLE_AT.button_victim,
  },
  {
    id: 'spiritual',
    rank: 4,
    icon: '🔮',
    name: { vi: 'Báo Thủ Hệ Tâm Linh', en: 'Mystic Troublemaker' },
    need: { vi: `Thua ${TITLE_AT.spiritual} lần liên tiếp ở cùng một màn`, en: `Lose ${TITLE_AT.spiritual} times in a row on one level` },
    test: (s) => s.maxConsecutiveFailsOnLevel >= TITLE_AT.spiritual,
  },
  {
    id: 'excuse_king',
    rank: 5,
    icon: '🗣️',
    name: { vi: 'Vua Bào Chữa Không Nghỉ', en: 'Nonstop Excuse King' },
    need: { vi: `Mở khóa ${TITLE_AT.excuse_king} câu bào chữa`, en: `Unlock ${TITLE_AT.excuse_king} excuses` },
    test: (s) => s.unlockedExcuseCount >= TITLE_AT.excuse_king,
  },
  {
    id: 'comeback',
    rank: 6,
    icon: '⚔️',
    name: { vi: 'Chiến Thần Gỡ Gạc', en: 'Comeback Warlord' },
    need: { vi: `Thắng ngay sau khi bấm Thử lại ${TITLE_AT.comeback} lần`, en: `Win right after a Retry ${TITLE_AT.comeback} times` },
    test: (s) => s.retryStreakWins >= TITLE_AT.comeback,
  },
  {
    id: 'rebel',
    rank: 7,
    icon: '🙃',
    name: { vi: 'Kẻ Phản Kháng Quy Luật', en: 'Rule Rebel' },
    need: { vi: `Qua ${TITLE_AT.rebel} màn đảo ngược / boss`, en: `Clear ${TITLE_AT.rebel} reversed / boss levels` },
    test: (s) => s.clearedTwistLevels >= TITLE_AT.rebel,
  },
  {
    id: 'legend',
    rank: 8,
    icon: '👑',
    name: { vi: 'Huyền Thoại Bình Tĩnh Giả Tạo', en: 'Legend of Fake Calm' },
    need: { vi: 'Qua Đêm Chung Kết (hoặc chuỗi thử thách 7 ngày)', en: 'Clear the Grand Finale (or a 7-day daily streak)' },
    test: (s) => s.completedFinale,
  },
];

const BY_ID = new Map(TITLES.map((t) => [t.id, t]));
export const titleById = (id: string): TitleDef | undefined => BY_ID.get(id as TitleId);
export const TITLE_IDS = TITLES.map((t) => t.id);

export interface TitleEval {
  /** everything owned now, in rank order */
  unlocked: TitleId[];
  /** just earned by these stats (not in `prev`) */
  newlyUnlocked: TitleId[];
  /** highest rank owned (null = none yet) */
  active: TitleId | null;
}

/** Pure: owned titles = previously owned ∪ earned by `stats`. Never removes a title. */
export function evaluateTitles(stats: TitleStats, prev: readonly string[] = []): TitleEval {
  const owned = new Set(prev.filter((id) => BY_ID.has(id as TitleId)) as TitleId[]);
  const newly: TitleId[] = [];
  for (const t of TITLES) {
    if (!owned.has(t.id) && t.test(stats)) {
      owned.add(t.id);
      newly.push(t.id);
    }
  }
  const unlocked = TITLES.filter((t) => owned.has(t.id)).map((t) => t.id);
  return { unlocked, newlyUnlocked: newly, active: unlocked.length ? unlocked[unlocked.length - 1] : null };
}

// ------------------------------------------------------------------ persistence

export interface TitleData {
  version: 1;
  unlocked: TitleId[];
  /** the title shown on the card / menu (null = none owned yet) */
  active: TitleId | null;
  /** true once the player picked the active title by hand (then new titles don't replace it) */
  pinned: boolean;
  retryWins: number;
  maxStreak: number;
}

export const TITLES_KEY = 'binh-tinh-nao/titles/v1';

const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export function sanitizeTitles(raw: unknown): TitleData {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const ids = Array.isArray(r.unlocked) ? r.unlocked.filter((x): x is string => typeof x === 'string') : [];
  // keep rank order, drop unknown ids and duplicates
  const unlocked = TITLES.filter((t) => ids.includes(t.id)).map((t) => t.id);
  const active = typeof r.active === 'string' && unlocked.includes(r.active as TitleId) ? (r.active as TitleId) : unlocked.length ? unlocked[unlocked.length - 1] : null;
  return { version: 1, unlocked, active, pinned: r.pinned === true && active !== null, retryWins: int(r.retryWins), maxStreak: int(r.maxStreak) };
}

export class TitleStore {
  data: TitleData = sanitizeTitles(SafeStorage.read<unknown>(TITLES_KEY));

  private save() {
    SafeStorage.write(TITLES_KEY, this.data);
  }

  get unlocked(): readonly TitleId[] {
    return this.data.unlocked;
  }

  get active(): TitleDef | null {
    return this.data.active ? titleById(this.data.active) ?? null : null;
  }

  has(id: TitleId) {
    return this.data.unlocked.includes(id);
  }

  /** A win on an attempt that was started with Retry. */
  recordRetryWin() {
    this.data.retryWins++;
    this.save();
  }

  /** Consecutive losses on the current level (keeps the max). */
  recordStreak(n: number) {
    if (n > this.data.maxStreak) {
      this.data.maxStreak = n;
      this.save();
    }
  }

  /** Re-evaluate; returns the titles earned just now (the active title follows the best one unless pinned). */
  update(stats: TitleStats): TitleDef[] {
    const ev = evaluateTitles(stats, this.data.unlocked);
    if (!ev.newlyUnlocked.length) return [];
    this.data.unlocked = ev.unlocked;
    if (!this.data.pinned) this.data.active = ev.active;
    this.save();
    return ev.newlyUnlocked.map((id) => titleById(id)!);
  }

  /** The player picks which owned title to show. */
  setActive(id: TitleId): boolean {
    if (!this.has(id)) return false;
    this.data.active = id;
    this.data.pinned = true;
    this.save();
    return true;
  }
}

/** Everything evaluateTitles needs, gathered from the stores that already count it. */
export interface TitleSources {
  locker: { fails: number; near: number; fooled: number; bonus: number; finale: number };
  /** current fail streak on the level being played (normal mode) */
  currentStreak: number;
  /** Hall of Fame "streak" record (consecutive losses) if any */
  hallStreak: number;
  excusesFound: number;
  isCleared: (levelId: string) => boolean;
  dailyBestStreak: number;
}

export function collectTitleStats(store: TitleStore, src: TitleSources): TitleStats {
  return {
    totalFails: src.locker.fails,
    nearMissCount: src.locker.near,
    trappedButtonCount: src.locker.fooled,
    maxConsecutiveFailsOnLevel: Math.max(store.data.maxStreak, src.currentStreak, src.hallStreak),
    unlockedExcuseCount: src.excusesFound,
    retryStreakWins: store.data.retryWins,
    clearedTwistLevels: TWIST_LEVELS.filter((id) => src.isCleared(id)).length + src.locker.bonus,
    completedFinale: src.locker.finale > 0 || src.isCleared(FINALE_LEVEL) || src.dailyBestStreak >= MILESTONE_DAILY_STREAK,
  };
}
