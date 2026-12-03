/**
 * FriendChallengeController: which line the friend-challenge flow shows at each step
 * (unit-tested in tests/challenge-lines.test.ts).
 *
 *   step                         group                     variant
 *   A sends a dare               send_challenge            fails > 0 → main · 0 → zero
 *   B opens the link / the card  receive_challenge_hook    fails > 0 → main · 0 → zero
 *   B finishes (settle)          challengeOutcome(…) by FAILS (systems/challenge-codec.ts):
 *     'outplayed'                beat_challenger           diff = theirs − mine > 0 → main · both flawless → zero
 *     'same_club'                both_failed_tie           mine > theirs → main (diff = mine − theirs)
 *                                                          mine = theirs → zero (exact tie)
 *                                                          mine < theirs but out of tries → out
 *     'pending'                  (no line: B is still playing)
 *
 * Lines never repeat back-to-back within a pool (LineRotator); `rng` / `index` make tests deterministic.
 */
import { CHALLENGE_LINES, type ChallengeLineGroup, type LineBankGroups, type LineVariant } from '../data/challengeLines';
import type { Lang } from '../i18n';
import { challengeOutcome, type ChallengeOutcome } from './challenge-codec';
import { LineRotator, pickLine, type LineMemory, type LineVars, type PickOptions } from './ChallengeLines';

const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);

export interface SettleInput {
  won: boolean;
  receiverFails: number;
  challengerFails: number;
  attempts: number;
  target: number;
  /** the challenger's title ("🔮 Báo Thủ Hệ Tâm Linh") or a generic "bạn ấy" */
  who?: string | null;
}

export interface Settled {
  outcome: ChallengeOutcome;
  group: ChallengeLineGroup | null;
  variant: LineVariant | null;
  diff: number;
  line: string | null;
}

export class FriendChallengeController {
  constructor(
    private o: {
      lang: () => Lang;
      rng?: () => number;
      memory?: LineMemory | null;
      lines?: Record<Lang, LineBankGroups>;
    },
  ) {}

  static withStorage(lang: () => Lang): FriendChallengeController {
    return new FriendChallengeController({ lang, memory: new LineRotator(true) });
  }

  /** Render one line of a group / variant (falls back to `main` when that variant has no lines). */
  line(group: ChallengeLineGroup, variant: LineVariant, vars: LineVars, opts: Pick<PickOptions, 'index' | 'rng'> = {}): string {
    const lang = this.o.lang();
    const bank = (this.o.lines ?? CHALLENGE_LINES)[lang][group];
    const pool = bank[variant]?.length ? bank[variant]! : bank.main;
    const v: LineVariant = bank[variant]?.length ? variant : 'main';
    return pickLine(pool, vars, { rng: opts.rng ?? this.o.rng, index: opts.index, memory: this.o.memory ?? null, poolKey: `${lang}:${group}:${v}` }).text;
  }

  /** The dare A sends (level, fails, target…). */
  sendLine(v: { lvl: string; n: number; fails: number; target: number; game: string }, opts?: Pick<PickOptions, 'index' | 'rng'>): string {
    return this.line('send_challenge', int(v.fails) > 0 ? 'main' : 'zero', { ...v, fails: int(v.fails), target: Math.max(1, int(v.target)) }, opts);
  }

  /** The jab on the card B opens. */
  receiveHook(v: { fails: number; target: number }, opts?: Pick<PickOptions, 'index' | 'rng'>): string {
    return this.line('receive_challenge_hook', int(v.fails) > 0 ? 'main' : 'zero', { fails: int(v.fails), target: Math.max(1, int(v.target)) }, opts);
  }

  /** B's verdict + the line that goes with it (null while B is still trying). */
  settle(r: SettleInput, opts?: Pick<PickOptions, 'index' | 'rng'>): Settled {
    const mine = int(r.receiverFails);
    const theirs = int(r.challengerFails);
    const outcome = challengeOutcome({ won: r.won, receiverFails: mine, challengerFails: theirs, attempts: int(r.attempts), target: Math.max(1, int(r.target)) });
    const vars = { fails: theirs, mine, target: Math.max(1, int(r.target)), who: r.who ?? null };
    if (outcome === 'outplayed') {
      const diff = Math.max(0, theirs - mine);
      const variant: LineVariant = diff > 0 ? 'main' : 'zero';
      return { outcome, group: 'beat_challenger', variant, diff, line: this.line('beat_challenger', variant, { ...vars, diff }, opts) };
    }
    if (outcome === 'same_club') {
      const diff = Math.max(0, mine - theirs);
      const variant: LineVariant = mine > theirs ? 'main' : mine === theirs ? 'zero' : 'out';
      return { outcome, group: 'both_failed_tie', variant, diff, line: this.line('both_failed_tie', variant, { ...vars, diff }, opts) };
    }
    return { outcome, group: null, variant: null, diff: 0, line: null };
  }
}
