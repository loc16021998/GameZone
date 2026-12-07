/**
 * "Thẻ Tổng Kết Màn Chơi" (Level Summary): the data shown on the fail / near-miss / win card, and the
 * short share text built from it. Pure (no DOM): the UI lives in ui/SummaryCard.ts, sharing in
 * ui/ShareSummaryController.ts.
 *
 *   outcome      win | fail | near  (near = lost by a hair → "Suýt thành huyền thoại")
 *   title        the active "Báo Thủ" title (systems/Titles.ts) + whether it was unlocked by THIS attempt
 *   excuse       the excuse of this loss; on a win, the most painful excuse of the level (if any)
 *   attempts     attempt # of the current streak on this level (normal mode), else the mode's counter
 *   nearMisses   near misses in this streak · time on a win
 *   challenge    code + link the share text dares a friend with (optional)
 */
import { fmt, ui } from '../i18n';
import type { UiStrings } from '../i18n/ui';
import { gameUrl } from './challenge-codec';

export type SummaryOutcome = 'win' | 'fail' | 'near';

export interface LevelSummary {
  outcome: SummaryOutcome;
  /** 1-based level number as shown in the game */
  levelNo: number;
  levelTitle: string;
  title: { icon: string; name: string } | null;
  /** the title was unlocked by this very attempt */
  newTitle: boolean;
  excuse: string | null;
  attempts: number;
  nearMisses: number;
  /** lifetime losses on this level */
  fails: number;
  /** seconds (wins) */
  time?: number;
  challenge?: { code: string; link: string } | null;
}

export const outcomeOf = (won: boolean, near: boolean): SummaryOutcome => (won ? 'win' : near ? 'near' : 'fail');

export const OUTCOME_ICON: Record<SummaryOutcome, string> = { win: '🏆', fail: '💀', near: '😱' };

export function statusLabel(o: SummaryOutcome, u: UiStrings = ui()): string {
  return o === 'win' ? u.sumWin : o === 'near' ? u.sumNear : u.sumFail;
}

/** an excuse longer than this is cut with "…" in the share text (chat previews stay short) */
export const EXCUSE_MAX = 110;

export function clip(s: string, max = EXCUSE_MAX): string {
  const t = s.trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

export interface SharePayload {
  /** share sheet title */
  title: string;
  /** the whole message (the link is inside, so apps that drop `url` still get it) */
  text: string;
}

/**
 * The short brag / dare message:
 *   🧘 Bình Tĩnh Nào, Cậu Bé!
 *   😱 Màn 18 · Cánh Cửa Của Sự Lễ Phép: Suýt thành huyền thoại (lần thử #4)
 *   🏅 Danh hiệu: 🔮 Báo Thủ Hệ Tâm Linh (mới mở!)
 *   😤 “Con chỉ định đi lấy cái bút thôi ạ.”
 *   ⚔️ Mã thách đấu: 7K2QX · Dám thử không? 👉 https://…
 *   #BinhTinhNaoCauBe
 */
export function buildSharePayload(s: LevelSummary, u: UiStrings = ui(), link: string = gameUrl()): SharePayload {
  const head = `${OUTCOME_ICON[s.outcome]} ${fmt(u.level, { n: s.levelNo })} · ${s.levelTitle}`;
  const result =
    s.outcome === 'win'
      ? fmt(u.shWin, { a: Math.max(1, s.attempts), t: s.time !== undefined ? s.time.toFixed(1) : '?' })
      : s.outcome === 'near'
        ? fmt(u.shNear, { a: Math.max(1, s.attempts) })
        : fmt(u.shFail, { a: Math.max(1, s.attempts), f: s.fails });
  const lines = [
    `🧘 ${u.gameTitle}`,
    `${head}: ${result}`,
    s.title ? `🏅 ${fmt(u.shTitle, { t: `${s.title.icon} ${s.title.name}` })}${s.newTitle ? ` ${u.shTitleNew}` : ''}` : null,
    s.excuse ? `😤 “${clip(s.excuse)}”` : null,
    s.challenge ? `⚔️ ${fmt(u.challengeCode, { code: s.challenge.code })} · ${fmt(u.shDare, { link: s.challenge.link })}` : link ? fmt(u.shPlay, { link }) : null,
    u.hashtag,
  ];
  return { title: u.gameTitle, text: lines.filter((l): l is string => !!l).join('\n') };
}
