/**
 * "Tủ Biểu Cảm & Phụ Kiện Lầy Lội": purely cosmetic rewards.
 *
 * Nothing here changes gameplay, difficulty or timing. Items only appear on the menu kid,
 * the excuse / win cards and the share image: never inside a level.
 *
 * Unlocks come from light, natural milestones (a few wins, a few excuses discovered,
 * or "silly failure achievements" like losing in under 0.6 s). No grinding.
 *
 * Storage  `binh-tinh-nao/locker/v1`
 * {
 *   version: 1,
 *   stats:    { wins: 7, fails: 31, near: 4, fast: 2, lastSecond: 1, rage: 5, spam: 1,
 *               fooled: 9, stubborn: 0, special: 1 },          // lifetime counters (ints ≥ 0)
 *   unlocked: { "hat.cap": 1764300000000, "fail.trombone": … }, // item id → unlock time (epoch ms)
 *   equipped: { hat: "hat.cap", face: "face.auto", fail: "fail.trombone", win: "win.classic" },
 *   fresh:    ["fail.trombone"]                                 // unlocked but not looked at yet ("NEW" dot)
 * }
 * "dex" (excuses discovered) is not stored here: it is read live from the ExcuseDex.
 */
import type { Mood } from '../characters/Boy';
import type { Sfx } from '../core/SoundFX';
import { isObj, SafeStorage, unsafeKey } from '../core/SafeStorage';
import type { Lang } from '../i18n';

export type Slot = 'hat' | 'face' | 'fail' | 'win';
export const SLOTS: Slot[] = ['hat', 'face', 'fail', 'win'];

/** Lifetime counters that drive unlocks. */
export interface LockerStats {
  wins: number;
  fails: number;
  /** near-miss losses */
  near: number;
  /** lost less than 0.6 s into an attempt */
  fast: number;
  /** lost with less than 0.5 s left (not by timeout) */
  lastSecond: number;
  /** pressed Retry less than 0.6 s after the excuse appeared */
  rage: number;
  /** ≥ 15 taps in an attempt that still failed */
  spam: number;
  /** fell for a fake / decoy / misdirection */
  fooled: number;
  /** cleared a level after ≥ 8 fails on it */
  stubborn: number;
  /** daily challenge or friend challenge won */
  special: number;
  /** surprise gifts from the kid (Rhythm beats) */
  gifts: number;
  /** "Upside Down" bonus rounds cleared */
  bonus: number;
  /** the grand finale (the last level) won */
  finale: number;
}
export type StatKey = keyof LockerStats | 'dex';

const STAT_KEYS: (keyof LockerStats)[] = ['wins', 'fails', 'near', 'fast', 'lastSecond', 'rage', 'spam', 'fooled', 'stubborn', 'special', 'gifts', 'bonus', 'finale'];

export interface Item {
  id: string;
  slot: Slot;
  emoji: string;
  name: Record<Lang, string>;
  /** null = owned from the start */
  need: { stat: StatKey; n: number } | null;
  /** hat: where it sits on the kid */
  anchor?: 'top' | 'eyes';
  /** face: the kid's expression on the excuse card (null = mood follows the situation) */
  mood?: Mood | null;
  /** fail / win: reaction sound + rubber stamp on the card */
  sfx?: Sfx;
  stamp?: Record<Lang, string>;
}

const i = (
  id: string, slot: Slot, emoji: string, vi: string, en: string, need: Item['need'], extra: Partial<Item> = {},
): Item => ({ id, slot, emoji, name: { vi, en }, need, ...extra });

export const ITEMS: Item[] = [
  // ---- accessories (menu kid, cards, share image)
  i('hat.none', 'hat', '🙂', 'Đầu trần', 'Bare head', null),
  i('hat.cap', 'hat', '🧢', 'Mũ lưỡi trai', 'Baseball cap', { stat: 'wins', n: 1 }, { anchor: 'top' }),
  i('hat.magic', 'hat', '🎩', 'Mũ ảo thuật', 'Magic top hat', { stat: 'dex', n: 10 }, { anchor: 'top' }),
  i('hat.helmet', 'hat', '⛑️', 'Mũ bảo hiểm cho người vội', 'Helmet for the hasty', { stat: 'fast', n: 1 }, { anchor: 'top' }),
  i('hat.shades', 'hat', '🕶️', 'Kính râm bất cần', "Don't-care shades", { stat: 'near', n: 3 }, { anchor: 'eyes' }),
  i('hat.pho', 'hat', '🍜', 'Tô phở đội đầu', 'Pho bowl hat', { stat: 'fooled', n: 5 }, { anchor: 'top' }),
  i('hat.duck', 'hat', '🦆', 'Con vịt báo thủ', 'The disaster duck', { stat: 'fails', n: 25 }, { anchor: 'top' }),
  i('hat.crown', 'hat', '👑', 'Vương miện giấy', 'Paper crown', { stat: 'wins', n: 10 }, { anchor: 'top' }),
  // surprise-only items (Rhythm beats: gifts + upside-down bonus rounds)
  i('hat.bow', 'hat', '🎀', 'Nơ bí ẩn', 'Mystery bow', { stat: 'gifts', n: 1 }, { anchor: 'top' }),
  i('hat.balloon', 'hat', '🎈', 'Bóng bay ngược đời', 'Upside-down balloon', { stat: 'bonus', n: 1 }, { anchor: 'top' }),
  i('hat.trophy', 'hat', '🏆', 'Cúp Bình Tĩnh', 'The Trophy of Calm', { stat: 'finale', n: 1 }, { anchor: 'top' }),
  // ---- the kid's face on the excuse card
  i('face.auto', 'face', '🎭', 'Tùy tâm trạng', 'Depends on the mood', null, { mood: null }),
  i('face.smug', 'face', '😏', 'Khinh bỉ thường trực', 'Permanently smug', { stat: 'dex', n: 5 }, { mood: 'smug' }),
  i('face.cry', 'face', '😭', 'Mít ướt chuyên nghiệp', 'Professional crybaby', { stat: 'fails', n: 10 }, { mood: 'cry' }),
  i('face.dazed', 'face', '😵', 'Hồn lìa khỏi xác', 'Soul has left the body', { stat: 'lastSecond', n: 1 }, { mood: 'dazed' }),
  i('face.happy', 'face', '😁', 'Cười trừ', 'Laugh it off', { stat: 'rage', n: 3 }, { mood: 'happy' }),
  // ---- fail reaction (sound + stamp on the excuse card)
  i('fail.classic', 'fail', '💥', 'Cổ điển', 'Classic', null),
  i('fail.trombone', 'fail', '🎺', 'Kèn buồn', 'Sad trombone', { stat: 'fails', n: 5 }, { sfx: 'trombone', stamp: { vi: 'TOANG', en: 'WASTED' } }),
  i('fail.drama', 'fail', '🎻', 'Bi kịch', 'Drama', { stat: 'near', n: 1 }, { sfx: 'drama', stamp: { vi: 'BI KỊCH', en: 'TRAGEDY' } }),
  i('fail.clap', 'fail', '👏', 'Vỗ tay mỉa', 'Slow clap', { stat: 'spam', n: 1 }, { sfx: 'clap', stamp: { vi: 'HAY LẮM 👏', en: 'BRAVO 👏' } }),
  i('fail.rimshot', 'fail', '🥁', 'Ba-dum-tss', 'Ba-dum-tss', { stat: 'dex', n: 15 }, { sfx: 'rimshot', stamp: { vi: 'HÀI ĐẤY', en: 'NICE ONE' } }),
  i('fail.boo', 'fail', '👻', 'Hù!', 'Boo!', { stat: 'gifts', n: 2 }, { sfx: 'gasp', stamp: { vi: 'HÙ!', en: 'BOO!' } }),
  // ---- win reaction (sound + stamp on the win card)
  i('win.classic', 'win', '🎉', 'Cổ điển', 'Classic', null),
  i('win.airhorn', 'win', '📯', 'Kèn hơi', 'Air horn', { stat: 'wins', n: 3 }, { sfx: 'airhorn', stamp: { vi: 'HUYỀN THOẠI', en: 'LEGENDARY' } }),
  i('win.shrug', 'win', '🤷', 'Ừ thì qua', 'Meh, cleared', { stat: 'stubborn', n: 1 }, { sfx: 'shrug', stamp: { vi: 'CŨNG ĐƯỢC', en: 'I GUESS' } }),
  i('win.kazoo', 'win', '🎶', 'Kèn kazoo', 'Kazoo', { stat: 'special', n: 1 }, { sfx: 'kazoo', stamp: { vi: 'ĐỈNH CỦA CHÓP', en: 'PEAK' } }),
];

const BY_ID = new Map(ITEMS.map((it) => [it.id, it]));
export const itemById = (id: string) => BY_ID.get(id);
const DEFAULTS: Record<Slot, string> = { hat: 'hat.none', face: 'face.auto', fail: 'fail.classic', win: 'win.classic' };

export interface LockerData {
  version: 1;
  stats: LockerStats;
  unlocked: Record<string, number>;
  equipped: Record<Slot, string>;
  fresh: string[];
}

const KEY = 'binh-tinh-nao/locker/v1';

function blank(): LockerData {
  const stats = Object.fromEntries(STAT_KEYS.map((k) => [k, 0])) as unknown as LockerStats;
  return { version: 1, stats, unlocked: {}, equipped: { ...DEFAULTS }, fresh: [] };
}

/** Anything odd in storage (old format, hand-edited, corrupt) falls back to safe values. */
export function sanitizeLocker(raw: unknown): LockerData {
  const d = blank();
  if (!isObj(raw)) return d;
  if (isObj(raw.stats)) {
    for (const k of STAT_KEYS) {
      const v = raw.stats[k];
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) d.stats[k] = Math.min(1e7, Math.floor(v));
    }
  }
  if (isObj(raw.unlocked)) {
    for (const [id, at] of Object.entries(raw.unlocked)) {
      if (!unsafeKey(id) && BY_ID.has(id) && typeof at === 'number' && Number.isFinite(at)) d.unlocked[id] = at;
    }
  }
  if (isObj(raw.equipped)) {
    for (const s of SLOTS) {
      const id = raw.equipped[s];
      const it = typeof id === 'string' ? BY_ID.get(id) : undefined;
      if (it && it.slot === s && (it.need === null || id as string in d.unlocked)) d.equipped[s] = id as string;
    }
  }
  if (Array.isArray(raw.fresh)) d.fresh = raw.fresh.filter((id): id is string => typeof id === 'string' && id in d.unlocked).slice(0, 50);
  return d;
}

export class Locker {
  data: LockerData;

  constructor(private dexFound: () => number) {
    this.data = sanitizeLocker(SafeStorage.read<unknown>(KEY));
  }

  private save() {
    SafeStorage.write(KEY, this.data);
  }

  value(stat: StatKey): number {
    return stat === 'dex' ? this.dexFound() : this.data.stats[stat];
  }

  owns(it: Item): boolean {
    return it.need === null || it.id in this.data.unlocked;
  }

  /** 0..1 towards unlocking (1 = owned). */
  progress(it: Item): { have: number; need: number } {
    if (!it.need) return { have: 1, need: 1 };
    return { have: Math.min(this.value(it.need.stat), it.need.n), need: it.need.n };
  }

  /** Add to the counters, then unlock whatever is now earned. Returns the newly unlocked items. */
  bump(add: Partial<LockerStats>): Item[] {
    for (const [k, v] of Object.entries(add) as [keyof LockerStats, number][]) {
      if (v && STAT_KEYS.includes(k)) this.data.stats[k] += v;
    }
    return this.check();
  }

  /** Unlocks earned from counters (also call after the ExcuseDex grows). */
  check(): Item[] {
    const now = Date.now();
    const got: Item[] = [];
    for (const it of ITEMS) {
      if (!it.need || it.id in this.data.unlocked) continue;
      if (this.value(it.need.stat) >= it.need.n) {
        this.data.unlocked[it.id] = now;
        this.data.fresh.push(it.id);
        got.push(it);
      }
    }
    this.save();
    return got;
  }

  equip(id: string): boolean {
    const it = BY_ID.get(id);
    if (!it || !this.owns(it)) return false;
    this.data.equipped[it.slot] = id;
    this.save();
    return true;
  }

  equipped(slot: Slot): Item {
    return BY_ID.get(this.data.equipped[slot]) ?? BY_ID.get(DEFAULTS[slot])!;
  }

  /** The accessory to draw on the kid (null when bare-headed). */
  hat(): { emoji: string; anchor: 'top' | 'eyes' } | null {
    const it = this.equipped('hat');
    return it.anchor ? { emoji: it.emoji, anchor: it.anchor } : null;
  }

  get freshCount() {
    return this.data.fresh.length;
  }

  markSeen() {
    if (!this.data.fresh.length) return;
    this.data.fresh = [];
    this.save();
  }

  get ownedCount() {
    return ITEMS.filter((it) => this.owns(it)).length;
  }
}

/**
 * What the kid wears right now, read by the DOM face (cards), the menu backdrop and the share image.
 * Kept in one tiny shared object so those renderers don't need the Locker threaded through.
 * Levels never read it.
 */
export const look: { hat: { emoji: string; anchor: 'top' | 'eyes' } | null } = { hat: null };
