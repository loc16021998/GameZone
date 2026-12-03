import { ui } from '../i18n';
import type { LevelReport } from '../systems/LevelReport';
import { el, onPress, onTap, tree } from './dom';
import { boyFace } from './boyFace';
import { buildReportCard } from './ReportCard';
import { shareTextFlow } from './ShareSheet';
import type { LevelSummary } from '../systems/LevelSummary';
import { shareButton, summaryActions, summaryBlock, wireShare } from './SummaryCard';

export interface WinInfo {
  title: string;
  badge: string | null;
  last: boolean;
  report: LevelReport;
  /** Locker "win reaction" stamp, null = none */
  stamp?: string | null;
  /** "Nhịp bất ngờ": a curiosity line above the Next button (teaser / bonus / finale) */
  teaser?: string | null;
  /** replaces "Next level" (e.g. "🎁 Wait… something is odd") */
  nextLabel?: string;
  /** level summary (status, Báo Thủ title, attempts, time) above the troll card */
  summary?: LevelSummary | null;
  /** quick share (📤 next to the primary button) */
  onShare?: (() => unknown) | null;
  /** "↻ Replay" (play this level again) */
  onReplay?: (() => void) | null;
}

/** State `win`: "Cleared!" ribbon + the level report card (shareable) + Next / Levels. */
export class WinOverlay {
  private root = el('div', 'overlay win-overlay hidden');
  private cleanup: (() => void)[] = [];

  constructor(private layer: HTMLElement) {
    layer.appendChild(this.root);
  }

  show(info: WinInfo, onNext: () => void, onLevels: () => void) {
    this.hide();
    const u = ui();
    const card = buildReportCard(info.report, this.layer);
    const ribbon = tree(el('div', 'win-ribbon'), el('b', '', info.title), info.badge ? el('span', '', info.badge) : null);
    if (info.stamp) card.el.appendChild(el('div', 'stamp win', info.stamp));
    const next = el('button', 'btn-retry win', info.nextLabel ?? (info.last ? `☰ ${u.selectLevel}` : u.nextLevel));
    const levels = el('button', 'btn-link', `☰ ${u.selectLevel}`);
    const share = info.onShare ? shareButton() : null;
    const replay = info.onReplay ? el('button', 'btn-link', u.sumReplay) : null;
    const links = tree(el('div', 'sum-links'), replay, info.last && !info.nextLabel ? null : levels);
    this.root.append(
      ribbon,
      ...(info.summary ? [summaryBlock(info.summary)] : []),
      card.el,
      ...(info.teaser ? [el('p', 'win-teaser', info.teaser)] : []),
      summaryActions(next, share),
      links,
    );
    this.root.classList.remove('hidden');

    const key = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat) (info.last && !info.nextLabel ? onLevels : onNext)();
    };
    window.addEventListener('keydown', key);
    this.cleanup.push(
      card.cleanup,
      onPress(next, info.last && !info.nextLabel ? onLevels : onNext, 250),
      onTap(levels, onLevels, 250),
      () => window.removeEventListener('keydown', key),
    );
    if (share && info.onShare) this.cleanup.push(wireShare(share, info.onShare));
    if (replay && info.onReplay) this.cleanup.push(onTap(replay, info.onReplay, 250));
  }

  /**
   * Simple celebration card for the warm-up hook and the daily challenge:
   * lines of text, a primary button, an optional share button.
   */
  showSpecial(
    info: { title: string; badge?: string | null; lines: string[]; primary: string; secondary?: string; share?: string; shareLabel?: string; mood?: 'happy' | 'smug' | 'cry'; stamp?: string | null },
    onPrimary: () => void,
    onSecondary: () => void,
  ) {
    this.hide();
    const u = ui();
    const face = boyFace(info.mood ?? 'happy', 100);
    const card = tree(el('div', 'card win special'), face.el);
    for (const l of info.lines) card.appendChild(el('p', 'special-line', l));
    if (info.badge) card.appendChild(el('div', 'dex-new', info.badge));
    if (info.stamp) card.appendChild(el('div', 'stamp win', info.stamp));
    const ribbon = tree(el('div', 'win-ribbon'), el('b', '', info.title));
    const primary = el('button', 'btn-retry win', info.primary);
    const share = info.share ? el('button', 'btn-share', info.shareLabel ?? u.dailyShare) : null;
    const secondary = el('button', 'btn-link', info.secondary ?? u.menuBtn);
    if (share) card.appendChild(share);
    this.root.append(ribbon, card, primary, secondary);
    this.root.classList.remove('hidden');
    this.cleanup.push(face.stop, onPress(primary, onPrimary, 300), onTap(secondary, onSecondary, 300));
    if (share && info.share) {
      const text = info.share;
      this.cleanup.push(onTap(share, () => shareTextFlow(this.layer, text)));
    }
  }

  hide() {
    for (const c of this.cleanup) c();
    this.cleanup = [];
    this.root.replaceChildren();
    this.root.classList.add('hidden');
  }
}
