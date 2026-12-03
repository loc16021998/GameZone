/**
 * Friend challenges: "I failed level X 12 times — can you clear it in ≤ 5 tries?"
 *
 * Code format (human-typable, case-insensitive, dashes optional):  BT-<lvl>-<fails>-<target>-<chk>
 *   lvl    = the level's folder number (06 for "06-kite"): stable even if levels are re-ordered
 *   fails  = how many times the challenger failed (0..999)
 *   target = max attempts allowed to the friend (1..99)
 *   chk    = 2 base-36 chars of a hash: catches typos and casual tampering
 * Example: BT-6-12-5-K3. As a link: https://…/?c=BT-6-12-5-K3
 */
import { isObj, SafeStorage } from '../core/SafeStorage';
import { CHALLENGE_LINES } from '../data/challengeLines';
import { fmt, getLang, ui } from '../i18n';
import { renderLine } from './ChallengeLines';

export interface ChallengeSpec {
  lvl: number;
  fails: number;
  target: number;
}

export interface ChallengeRun extends ChallengeSpec {
  code: string;
  /** the challenger's title / excuse IDs from the link (cosmetic; validated by challenge-codec on use) */
  title?: string;
  ex?: string;
  attempts: number;
  result: 'won' | 'lost' | null;
}

function chk(s: ChallengeSpec): string {
  let h = 5381;
  const str = `btn|${s.lvl}|${s.fails}|${s.target}`;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return ((h >>> 0) % 1296).toString(36).toUpperCase().padStart(2, '0');
}

export function encodeChallenge(s: ChallengeSpec): string {
  return `BT-${s.lvl}-${s.fails}-${s.target}-${chk(s)}`;
}

export function decodeChallenge(raw: string): ChallengeSpec | null {
  const m = /^\s*BT[-\s_.]*(\d{1,2})[-\s_.]+(\d{1,3})[-\s_.]+(\d{1,2})[-\s_.]+([0-9A-Z]{2})\s*$/i.exec(raw ?? '');
  if (!m) return null;
  const s = { lvl: Number(m[1]), fails: Number(m[2]), target: Number(m[3]) };
  if (s.target < 1 || chk(s) !== m[4].toUpperCase()) return null;
  return s;
}

/** A fair-but-spicy target from the challenger's own number of fails. */
export function suggestTarget(fails: number): number {
  if (fails <= 0) return 1; // "I did it first try. You?"
  return Math.max(2, Math.min(10, Math.ceil(fails / 2)));
}

export function challengeLink(code: string): string {
  try {
    return `${location.origin}${location.pathname}?c=${code}`;
  } catch {
    return `?c=${code}`;
  }
}

/** The folder number of a level id ("06-kite" → 6). */
export const levelNumber = (id: string) => Number(id.slice(0, 2));

const KEY = 'binh-tinh-nao/challenge/v1';

/** The challenge you're currently playing (survives a reload). */
export const ChallengeStore = {
  load(): ChallengeRun | null {
    const raw = SafeStorage.read<unknown>(KEY);
    if (!isObj(raw) || typeof raw.code !== 'string') return null;
    const spec = decodeChallenge(raw.code);
    if (!spec) return null;
    const attempts = typeof raw.attempts === 'number' && raw.attempts >= 0 ? Math.floor(raw.attempts) : 0;
    const result = raw.result === 'won' || raw.result === 'lost' ? raw.result : null;
    const str = (v: unknown) => (typeof v === 'string' && v.length <= 32 ? v : undefined);
    return { ...spec, code: raw.code, attempts, result, title: str(raw.title), ex: str(raw.ex) };
  },
  save(run: ChallengeRun) {
    SafeStorage.write(KEY, run);
  },
  start(spec: ChallengeSpec & { title?: string; ex?: string }): ChallengeRun {
    const run: ChallengeRun = { lvl: spec.lvl, fails: spec.fails, target: spec.target, code: encodeChallenge(spec), attempts: 0, result: null, title: spec.title, ex: spec.ex };
    this.save(run);
    return run;
  },
};

/** The chat message a challenger sends: one funny line + the code + a tappable link. */
export interface MessageExtras {
  /** the dare line (FriendChallengeController.sendLine); default: the first send_challenge line */
  line?: string;
  /** the link to send (default: the bare ?c= link); challenge-codec.challengeUrl adds the title / excuse IDs */
  link?: string;
  /** "🔮 Báo Thủ Hệ Tâm Linh" */
  titleName?: string | null;
  /** a typical excuse of the sender, already in the right language */
  excuse?: string | null;
}

export function challengeMessage(spec: ChallengeSpec, lvlTitle: string, displayNo: number, x: MessageExtras = {}): { code: string; text: string; link: string } {
  const u = ui();
  const code = encodeChallenge(spec);
  const bank = CHALLENGE_LINES[getLang()].send_challenge;
  const line = x.line ?? renderLine((spec.fails > 0 ? bank.main : bank.zero ?? bank.main)[0], { lvl: lvlTitle, n: displayNo, fails: spec.fails, target: spec.target, game: u.gameTitle });
  const link = x.link ?? challengeLink(code);
  const ex = x.excuse ? (x.excuse.length > 90 ? `${x.excuse.slice(0, 89)}…` : x.excuse) : null;
  const out = [
    line,
    x.titleName ? fmt(u.chSignedBy, { t: x.titleName }) : null,
    ex ? `😤 “${ex}”` : null,
    fmt(u.challengeCode, { code }),
    `👉 ${link}`,
    u.hashtag,
  ];
  return { code, link, text: out.filter((l): l is string => !!l).join('\n') };
}
