/**
 * Friend challenge codec (pure, unit-tested in tests/friend-challenge.test.ts).
 *
 * ChallengePayload = the core code + optional cosmetic extras:
 *   core    BT-<lvl>-<fails>-<target>-<chk>   (systems/Challenge.ts; typable, checksummed)
 *             lvl     the level's folder number ("06-kite" → 6): survives level re-ordering
 *             fails   challengerFails: how many times the sender failed that level (0..999)
 *             target  targetMaxFails: the friend must clear it in ≤ target tries (1..99)
 *   extras  t = the sender's "Báo Thủ" title ID      (one of TITLES)
 *           x = the sender's typical excuse ID         (one of ALL_EXCUSES)
 *           IDs only, checked against the game's own lists: an edited URL can pick another existing title /
 *           excuse at worst, never inject text. Unknown / damaged extras are simply dropped.
 *
 * Link:   <origin><path>?c=BT-6-12-5-K3&t=spiritual&x=76u029     (also accepted: ?challenge=…, #c=…)
 * Input:  parseChallengeInput() takes a bare code, a link, OR a whole pasted chat message containing either.
 */
import { ALL_EXCUSES } from '../data/excuseBank';
import { decodeChallenge, encodeChallenge, type ChallengeSpec } from './Challenge';
import { excuseId } from './ExcuseDex';
import { TITLES } from './Titles';

export interface ChallengePayload extends ChallengeSpec {
  /** the challenger's active Báo Thủ title (TitleDef id) */
  title?: string;
  /** a typical excuse of the challenger (ExcuseDex id) */
  ex?: string;
}

/** Longest input we even look at (a pasted chat message); avoids pathological regex work. */
export const MAX_INPUT = 600;

const TITLE_IDS: ReadonlySet<string> = new Set(TITLES.map((t) => t.id));
let excuseIds: ReadonlySet<string> | null = null;
const knownExcuse = (id: string) => (excuseIds ??= new Set(ALL_EXCUSES.map(excuseId))).has(id);

/** Keep only extras the game knows. */
export function sanitizeExtras(e: { title?: unknown; ex?: unknown }): Pick<ChallengePayload, 'title' | 'ex'> {
  const out: Pick<ChallengePayload, 'title' | 'ex'> = {};
  if (typeof e.title === 'string' && TITLE_IDS.has(e.title)) out.title = e.title;
  if (typeof e.ex === 'string' && e.ex.length <= 32 && knownExcuse(e.ex)) out.ex = e.ex;
  return out;
}

export function encodeChallengePayload(p: ChallengePayload): { code: string; query: string } {
  const code = encodeChallenge(p);
  const ex = sanitizeExtras(p);
  const q = new URLSearchParams({ c: code });
  if (ex.title) q.set('t', ex.title);
  if (ex.ex) q.set('x', ex.ex);
  return { code, query: q.toString() };
}

/** Full link. `base` = origin + path of the game (default: the current page). */
export function challengeUrl(p: ChallengePayload, base = defaultBase()): string {
  return `${base}?${encodeChallengePayload(p).query}`;
}

/** The game's own address (origin + path, no query / hash): the link every share message ends with. */
export function gameUrl(base = defaultBase()): string {
  return base;
}

/** Opens today's Daily Troll Challenge directly (BootRoute: ?daily). */
export function dailyUrl(base = defaultBase()): string {
  return `${base}?daily=1`;
}

function defaultBase(): string {
  try {
    return `${location.origin}${location.pathname}`;
  } catch {
    return '';
  }
}

const CODE_RE = /BT[-\s_.]*\d{1,2}[-\s_.]+\d{1,3}[-\s_.]+\d{1,2}[-\s_.]+[0-9A-Z]{2}(?![0-9A-Z])/i;

/**
 * Read a challenge from anything a player may have: "BT-6-12-5-K3", "bt 6 12 5 k3", a link with ?c= / ?challenge= /
 * #c=, or a whole chat message. Returns null for empty / malformed / tampered input (bad checksum).
 */
export function parseChallengeInput(raw: unknown): ChallengePayload | null {
  if (typeof raw !== 'string') return null;
  const s = raw.slice(0, MAX_INPUT).trim();
  if (!s) return null;
  // 1) a URL anywhere in the text: read its parameters (code + extras)
  const url = /https?:\/\/\S+|[?#][^\s]*\b(?:c|challenge)=\S+/i.exec(s)?.[0];
  if (url) {
    const fromUrl = fromParams(paramsOf(url));
    if (fromUrl) return fromUrl;
  }
  // 2) a bare code anywhere (typed, or inside a message whose link got mangled by the chat app)
  const m = CODE_RE.exec(s);
  const spec = m ? decodeChallenge(m[0]) : null;
  return spec ? { ...spec } : null;
}

/** Query + hash parameters of a URL-ish string (never throws). */
function paramsOf(u: string): URLSearchParams {
  const out = new URLSearchParams();
  const q = u.indexOf('?');
  const h = u.indexOf('#');
  const add = (part: string) => {
    try {
      new URLSearchParams(part).forEach((v, k) => out.set(k, v));
    } catch {
      /* ignore */
    }
  };
  if (q >= 0) add(u.slice(q + 1, h > q ? h : undefined));
  if (h >= 0) add(u.slice(h + 1));
  return out;
}

/** Boot / link params → payload (?c= or ?challenge=, plus t / x extras). */
export function fromParams(p: URLSearchParams): ChallengePayload | null {
  const raw = p.get('c') ?? p.get('challenge');
  if (!raw) return null;
  const spec = decodeChallenge(raw.slice(0, 40));
  if (!spec) return null;
  return { ...spec, ...sanitizeExtras({ title: p.get('t') ?? undefined, ex: p.get('x') ?? undefined }) };
}

/** Level of a challenge in this build: by folder number; null when this build doesn't have it. */
export function resolveChallengeLevel(p: Pick<ChallengeSpec, 'lvl'>, levelIds: readonly string[]): { levelIndex: number; levelId: string } | null {
  const levelIndex = levelIds.findIndex((id) => Number(id.slice(0, 2)) === p.lvl);
  return levelIndex < 0 ? null : { levelIndex, levelId: levelIds[levelIndex] };
}

// ------------------------------------------------------------------ the verdict
export type ChallengeOutcome = 'outplayed' | 'same_club' | 'pending';

/**
 * Receiver vs challenger, by number of FAILS on that level:
 *   cleared with fewer fails than the challenger (or both flawless)          → 'outplayed'  "Vượt Mặt Báo Thủ"
 *   cleared with as many / more fails, or already failed as often as them,
 *   or out of tries without clearing                                         → 'same_club'  "Cùng một hội 'Báo Thủ'"
 *   still trying, still below the challenger's fails, tries left             → 'pending'
 */
export function challengeOutcome(r: { won: boolean; receiverFails: number; challengerFails: number; attempts: number; target: number }): ChallengeOutcome {
  const mine = Math.max(0, Math.floor(r.receiverFails) || 0);
  const theirs = Math.max(0, Math.floor(r.challengerFails) || 0);
  if (r.won) return mine < theirs || (mine === 0 && theirs === 0) ? 'outplayed' : 'same_club';
  if (theirs > 0 && mine >= theirs) return 'same_club';
  if (r.attempts >= r.target) return 'same_club';
  return 'pending';
}
