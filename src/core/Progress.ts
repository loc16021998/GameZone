import type { Lang } from '../i18n';
import { isObj, numMap, SafeStorage, unsafeKey } from './SafeStorage';

/**
 * Saved progress in localStorage.
 * Every read/write is guarded: private browsing or full storage must never break the game.
 */
export interface ProgressData {
  version: 2;
  lang: Lang;
  muted: boolean;
  haptics: boolean;
  /** finished (or skipped) the 10-second cold-start hook */
  onboarded: boolean;
  /** How many levels are playable (1 = only the first). */
  unlocked: number;
  /** Best clear time per level id. A level is "cleared" when it has an entry. */
  best: Record<string, number>;
  fails: Record<string, number>;
  /** near-miss count per level */
  near: Record<string, number>;
  /** the most painful excuse heard per level (ExcuseDex id + pain score) */
  painful: Record<string, { ex: string; score: number }>;
}

const KEY = 'binh-tinh-nao/progress/v2';
const LEGACY_KEY = 'binh-tinh-nao/save/v1';

function defaults(): ProgressData {
  let nav = 'vi';
  try {
    nav = (navigator.language || 'vi').toLowerCase();
  } catch {
    /* ignore */
  }
  return { version: 2, lang: nav.startsWith('en') ? 'en' : 'vi', muted: false, haptics: true, onboarded: false, unlocked: 1, best: {}, fails: {}, near: {}, painful: {} };
}

/**
 * Rebuild a ProgressData from untrusted JSON, field by field. Anything malformed falls back to
 * its default instead of poisoning the session (e.g. `fails: "abc"` would otherwise throw on write).
 */
export function sanitizeProgress(raw: unknown): ProgressData {
  const d = defaults();
  if (!isObj(raw)) return d;
  if (raw.lang === 'vi' || raw.lang === 'en') d.lang = raw.lang;
  if (typeof raw.muted === 'boolean') d.muted = raw.muted;
  if (typeof raw.haptics === 'boolean') d.haptics = raw.haptics;
  if (typeof raw.onboarded === 'boolean') d.onboarded = raw.onboarded;
  if (typeof raw.unlocked === 'number' && Number.isFinite(raw.unlocked)) d.unlocked = Math.min(999, Math.max(1, Math.floor(raw.unlocked)));
  d.best = numMap(raw.best, 0, 3600);
  d.fails = numMap(raw.fails, 0, 1e6, true);
  d.near = numMap(raw.near, 0, 1e6, true);
  if (isObj(raw.painful)) {
    for (const [k, v] of Object.entries(raw.painful)) {
      if (!unsafeKey(k) && isObj(v) && typeof v.ex === 'string' && typeof v.score === 'number' && Number.isFinite(v.score)) {
        d.painful[k] = { ex: v.ex.slice(0, 32), score: v.score };
      }
    }
  }
  // players from before the hook existed already know the game
  if (!d.onboarded && (Object.keys(d.fails).length > 0 || Object.keys(d.best).length > 0 || d.unlocked > 1)) d.onboarded = true;
  return d;
}

export class Progress {
  data: ProgressData;

  constructor() {
    const saved = SafeStorage.read<unknown>(KEY);
    if (saved) {
      this.data = sanitizeProgress(saved);
    } else {
      // migrate the prototype's v1 save (language / sound / fails) if present
      const legacy = SafeStorage.read<Record<string, unknown>>(LEGACY_KEY);
      this.data = sanitizeProgress(legacy ? { lang: legacy.lang, muted: legacy.muted, fails: legacy.fails } : null);
    }
  }

  /** false when progress can't be saved (private mode / storage blocked / full). */
  get persistent() {
    return SafeStorage.persistent;
  }

  isUnlocked(index: number) {
    return index < this.data.unlocked;
  }

  isCleared(id: string) {
    return this.data.best[id] !== undefined;
  }

  fails(id: string) {
    return this.data.fails[id] ?? 0;
  }

  /** Returns the new fail count. */
  recordFail(id: string): number {
    const n = this.fails(id) + 1;
    this.data.fails[id] = n;
    this.save();
    return n;
  }

  recordNear(id: string) {
    this.data.near[id] = (this.data.near[id] ?? 0) + 1;
    this.save();
  }

  /** Keep the excuse that hurt the most (highest pain score) for the level report. */
  recordPainful(id: string, ex: string, score: number) {
    const prev = this.data.painful[id];
    if (!prev || score >= prev.score) {
      this.data.painful[id] = { ex, score };
      this.save();
    }
  }

  get totalFails() {
    return Object.values(this.data.fails).reduce((a, b) => a + b, 0);
  }

  /** Marks a clear, unlocks the next level. Returns true on a new best time. */
  recordWin(id: string, index: number, time: number, total: number): boolean {
    const prev = this.data.best[id];
    const newBest = prev === undefined || time < prev;
    if (newBest) this.data.best[id] = Math.round(time * 10) / 10;
    this.data.unlocked = Math.min(total, Math.max(this.data.unlocked, index + 2));
    this.save();
    return newBest;
  }

  /** "Play" on the title screen continues at the first unlocked level not yet cleared. */
  nextIndex(ids: string[]): number {
    const i = ids.findIndex((id, idx) => this.isUnlocked(idx) && !this.isCleared(id));
    return i < 0 ? 0 : i;
  }

  unlockAll(total: number) {
    this.data.unlocked = total;
  }

  setLang(l: Lang) {
    this.data.lang = l;
    this.save();
  }

  setOnboarded() {
    if (this.data.onboarded) return;
    this.data.onboarded = true;
    this.save();
  }

  setHaptics(on: boolean) {
    this.data.haptics = on;
    this.save();
  }

  setMuted(m: boolean) {
    this.data.muted = m;
    this.save();
  }

  private save() {
    SafeStorage.write(KEY, this.data);
  }
}
