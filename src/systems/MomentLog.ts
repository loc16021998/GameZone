/**
 * "Khoảnh khắc cười": a short, funny diary of a run on one level, built from engine events only
 * (no level code needed). Each attempt contributes candidate moments with a "funniness" score;
 * the card shows the best few, in chronological order:
 *
 *   #1 · 0:01 — touched it too early  (fastest fail: 1.2 s 🏎️)
 *   #3 · 0:09 — spilled the pho  (so close: 92 % 😱)
 *   #4 · retried 0.3 s after losing 😤
 *   #6 · 0:12 — CLEARED 🎉
 */
import { fmt, ui } from '../i18n';

export type MomentKind = 'fail' | 'near' | 'fastest' | 'rage' | 'spam' | 'pity' | 'excuse' | 'win' | 'quit';

export interface Moment {
  kind: MomentKind;
  attempt: number;
  /** seconds into the attempt */
  t: number;
  text: string;
  score: number;
  seq: number;
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** "physics.cat" → the most specific human description from the Excuse Book labels. */
export function describeTag(tag: string): string {
  const tags = ui().dexWhenTags;
  let key = tag;
  while (!(key in tags) && key.includes('.')) key = key.slice(0, key.lastIndexOf('.'));
  return tags[key] ?? tags.any;
}

export class MomentLog {
  levelId = '';
  private moments: Moment[] = [];
  private seq = 0;
  private fastest = Infinity;
  private attempt = 0;
  private taps = 0;
  private rageLogged = false;
  private maxPity = 0;

  /** A new attempt on `levelId` (a different level starts a fresh diary). `attemptNo` overrides the count. */
  begin(levelId: string, attemptNo?: number) {
    if (levelId !== this.levelId) {
      this.levelId = levelId;
      this.moments = [];
      this.fastest = Infinity;
      this.attempt = 0;
      this.rageLogged = false;
      this.maxPity = 0;
    }
    this.attempt = attemptNo ?? this.attempt + 1;
    this.taps = 0;
  }

  tap() {
    this.taps++;
  }

  private add(kind: MomentKind, t: number, text: string, score: number) {
    this.moments.push({ kind, attempt: this.attempt, t, text, score, seq: this.seq++ });
    if (this.moments.length > 60) this.moments.splice(0, this.moments.length - 60);
  }

  fail(tag: string, t: number, closeness: number) {
    const u = ui();
    let extra = '';
    let score = this.attempt === 1 ? 3 : 1;
    if (closeness >= 0.8) {
      extra = fmt(u.momNear, { p: Math.round(closeness * 100) });
      score = 6 + closeness * 3;
    } else if (t < this.fastest && t < 2) {
      extra = fmt(u.momFastest, { s: Math.max(0.1, t).toFixed(1) });
      score = 5;
    }
    this.fastest = Math.min(this.fastest, t);
    this.add(closeness >= 0.8 ? 'near' : t < 2 ? 'fastest' : 'fail', t, `${describeTag(tag)}${extra ? `  ${extra}` : ''}`, score);
    // tapping like crazy in one attempt
    if (this.taps >= 15 && t > 0) this.add('spam', t, fmt(u.momSpam, { n: this.taps, s: t.toFixed(1) }), 4);
  }

  /** Retry pressed very soon after the excuse card appeared. */
  retry(msAfterCard: number) {
    if (msAfterCard < 600 && !this.rageLogged) {
      this.rageLogged = true;
      this.add('rage', 0, fmt(ui().momRage, { s: (msAfterCard / 1000).toFixed(1) }), 5);
    }
  }

  pity(level: number) {
    // each new pity level once: the kid getting sadder IS the story
    if (level > this.maxPity) {
      this.maxPity = level;
      this.add('pity', 0, ui().momPity[Math.min(level, 3) - 1], 3 + level);
    }
  }

  /** The silliest excuse of the run (tier 3 / near-miss excuses). */
  excuse(text: string, silly: boolean) {
    if (!silly) return;
    // keep only the latest silly excuse, so they never crowd out the real moments
    this.moments = this.moments.filter((m) => m.kind !== 'excuse');
    this.add('excuse', 0, `“${text}”`, 4);
  }

  win(t: number) {
    this.add('win', t, ui().momWin, 10);
  }

  /** The best `n` moments, in the order they happened, as display lines. */
  lines(n = 5): string[] {
    const best = [...this.moments].sort((a, b) => b.score - a.score).slice(0, n).sort((a, b) => a.seq - b.seq);
    return best.map((m) => (m.t > 0 ? `#${m.attempt} · ${mmss(m.t)} — ${m.text}` : `#${m.attempt} · ${m.text}`));
  }

  get attempts() {
    return this.attempt;
  }
}
