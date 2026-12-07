/**
 * "Báo cáo pha xử lý đi vào lòng đất": per-level summary used by the win card,
 * the level-select report modal and the share image/text.
 */
import type { Excuse } from '../data/excuses';
import { ALL_EXCUSES } from '../data/excuseBank';
import { fmt, ui, type Lang } from '../i18n';
import { ExcuseDex, excuseId, type Rating } from './ExcuseDex';
import { gameUrl } from './challenge-codec';

/** Bad-luck ("độ nhọ") scale, from the number of fails on a level. */
export type NhoLevel = 0 | 1 | 2 | 3 | 4;

export function nhoLevel(fails: number): NhoLevel {
  return fails === 0 ? 0 : fails <= 2 ? 1 : fails <= 5 ? 2 : fails <= 10 ? 3 : 4;
}

/**
 * "Báo thủ" rank (0..5) from lifetime fails on a level: the title on the Troll Card.
 * Crossing a threshold mid-streak shows a "rank up" chip on the excuse card.
 */
export const BAO_AT = [1, 5, 10, 20, 35] as const;
export type BaoLevel = 0 | 1 | 2 | 3 | 4 | 5;
export const baoLevel = (fails: number) => BAO_AT.filter((t) => fails >= t).length as BaoLevel;

export interface LevelReport {
  index: number;
  id: string;
  title: string;
  mechanic: string;
  cleared: boolean;
  /** time of the run that just finished (win card only) */
  time?: number;
  best?: number;
  fails: number;
  nearMisses: number;
  nho: NhoLevel;
  bao: BaoLevel;
  /** "Khoảnh khắc cười" lines of this session's run on the level (may be empty) */
  moments: string[];
  /** a ready-to-send friend challenge built from this report */
  challenge: { code: string; target: number; text: string; link?: string };
  painful?: { text: string; silliness: Rating; frustration: Rating };
}

/** Pain score for "the excuse that hurt the most": how close you were + how silly it got. */
export function painScore(e: Excuse, closeness: number, near: boolean): number {
  const tier = e.tier === 'close' ? 3 : e.tier;
  return closeness + (near ? 0.25 : 0) + tier * 0.03;
}

export function findExcuse(id: string): Excuse | undefined {
  return ALL_EXCUSES.find((e) => excuseId(e) === id);
}

export function painfulFor(exId: string | undefined, lang: Lang, dex: ExcuseDex): LevelReport['painful'] {
  const e = exId ? findExcuse(exId) : undefined;
  if (!e) return undefined;
  return { text: e[lang], silliness: ExcuseDex.silliness(e), frustration: ExcuseDex.frustration(e, dex.get(e)) };
}

/** Compact share text (fits a chat message). */
export function reportText(r: LevelReport): string {
  const u = ui();
  const bar = '■'.repeat(r.nho + 1) + '□'.repeat(4 - r.nho);
  const stats = [
    `💀 ${fmt(u.rFails, { n: r.fails })}`,
    r.time !== undefined ? `⏱ ${r.time.toFixed(1)}s` : r.best !== undefined ? `⏱ ${r.best.toFixed(1)}s` : null,
    r.nearMisses ? `😱 ${fmt(u.rNear, { n: r.nearMisses })}` : null,
  ].filter(Boolean);
  const lines = [
    `🧘 ${u.gameTitle}`,
    `📋 ${u.reportTitle}`,
    `${fmt(u.level, { n: r.index + 1 })} · ${r.title} ${r.cleared ? '✅' : '❌'}`,
    stats.join(' · '),
    r.painful ? `😤 “${r.painful.text}”` : null,
    `${u.nhoLabel}: ${bar} ${u.nhoNames[r.nho]}`,
    `🏅 ${u.baoLabel}: ${u.baoTitles[r.bao]}`,
    ...(r.moments.length ? ['', u.momTitle, ...r.moments.slice(0, 4).map((m) => `• ${m}`), ''] : []),
    fmt(u.challengeCode, { code: r.challenge.code }),
    // the link alone on its line: tappable in every chat app (the dare link if there is one, else the game)
    (r.challenge.link || gameUrl()) ? `👉 ${r.challenge.link || gameUrl()}` : null,
    u.hashtag,
  ];
  // keep the intentional blank lines around the moments block, drop the missing optional ones
  return lines.filter((l) => l !== null).join('\n');
}
