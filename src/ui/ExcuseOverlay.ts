import type { Mood } from '../characters/Boy';
import { fmt, ui } from '../i18n';
import type { Rating } from '../systems/ExcuseDex';
import { boyFace } from './boyFace';
import { el, onPress, onTap, tree } from './dom';
import { ratingChip } from './ExcuseDexScreen';
import type { LevelSummary } from '../systems/LevelSummary';
import { shareButton, summaryActions, summaryBlock, wireShare } from './SummaryCard';

/** Short lock on "Retry" right after the excuse appears (150–250 ms recommended). */
export const RETRY_LOCK_MS = 220;

export interface ExcuseInfo {
  title: string;
  excuse: string;
  /** the kid's pity line (null below pity level 1) */
  pity: { title: string; line: string; hint?: boolean } | null;
  /** "Attempt #4 · 2 near misses" */
  streakLine: string;
  /** "So close!" retry hook: a sarcastic line + how far you got (0..1). null = normal retry. */
  nearHook: { line: string; pct: number } | null;
  failLine: string;
  /** active "Báo Thủ" title (icon + name), shown small on the meta line */
  badge?: string | null;
  near: boolean;
  mood: Mood;
  silliness: Rating;
  frustration: Rating;
  /** Shown when this excuse was just added to the ExcuseDex. */
  dexBadge: string | null;
  /** Optional extra row: "rank up → see your troll card", "challenge lost → confess"… */
  extra?: { line: string; button: string; onButton: () => void } | null;
  /** Locker "fail reaction": a rubber stamp slammed on the card ("TOANG"), null = none */
  stamp?: string | null;
  /** level summary (status, Báo Thủ title, stats); null = the plain card (first-run hook) */
  summary?: LevelSummary | null;
  /** quick share of the summary (a 📤 button next to Retry) */
  onShare?: (() => unknown) | null;
  /** label of that button (default "📤 Khoe"); the loss card uses "⚔️ Thách": the text is a friend challenge */
  shareLabel?: { text: string; aria: string } | null;
}

/**
 * State `fail_excuse`: the kid's excuse + a huge "Retry now" button.
 * Retry is armed after 150 ms and also works with Enter / Space on desktop.
 * The Retry button may *talk* (sass) but never moves: it is the player's lifeline.
 */
export class ExcuseOverlay {
  private root = el('div', 'overlay hidden');
  private cleanup: (() => void)[] = [];

  constructor(layer: HTMLElement) {
    layer.appendChild(this.root);
  }

  show(info: ExcuseInfo, onRetry: () => void, onLevels: () => void) {
    this.hide();
    const u = ui();
    const face = boyFace(info.mood);
    const card = tree(
      // scrollable: on a short phone a long excuse + pity + extra row may overflow; #stage * is touch-action: none,
      // so without it that overflow could not be scrolled by touch
      el('div', `card fail scrollable${info.near ? ' near' : ''}`),
      el('div', 'kicker', u.excuseTitle),
      el('h2', '', info.title),
      face.el,
      tree(el('blockquote'), el('p', '', `“${info.excuse}”`)),
      // the hint / the kid's pity right under the excuse: on a short phone the card scrolls, and a hint below the
      // ratings + summary was cut off (only its title showed)
      info.pity ? tree(el('div', info.pity.hint ? 'pity hinted' : 'pity'), el('b', '', info.pity.title), el('span', '', info.pity.line)) : null,
      tree(el('div', 'chips'), ratingChip('silly', info.silliness, true), ratingChip('frust', info.frustration, true)),
      info.dexBadge ? el('div', 'dex-new', info.dexBadge) : null,
      info.summary ? summaryBlock(info.summary) : null,
      // with a summary the title / attempt # live in it: the meta line keeps the mode's counter only
      el('div', 'meta', (info.summary ? [info.failLine] : [info.failLine, info.streakLine, info.badge]).filter(Boolean).join(' · ')),
    );
    if (info.stamp) card.appendChild(el('div', 'stamp', info.stamp));
    let extraBtn: HTMLElement | null = null;
    if (info.extra) {
      extraBtn = el('button', 'btn-share', info.extra.button);
      card.appendChild(tree(el('div', 'fail-extra'), el('b', '', info.extra.line), extraBtn));
    }
    const retry = el('button', info.nearHook ? 'btn-retry hot' : 'btn-retry', info.nearHook ? u.retryNear : u.retryNow);
    // the near-miss hook sits right above the button: the eye goes "93%… so close" → button
    const hook = info.nearHook ? this.nearHookBanner(info.nearHook) : null;
    Object.assign(retry.dataset, { troll: 'sass', trollKey: 'retry' });
    const levels = el('button', 'btn-link', `☰ ${u.selectLevel}`);
    Object.assign(levels.dataset, { troll: 'dodge sass', trollKey: 'levels' });
    const share = info.onShare ? shareButton(info.shareLabel) : null;
    this.root.append(card, ...(hook ? [hook] : []), summaryActions(retry, share), levels);
    this.root.classList.remove('hidden');

    const shownAt = performance.now();
    retry.classList.add('locked');
    const unlock = window.setTimeout(() => retry.classList.remove('locked'), RETRY_LOCK_MS);
    const key = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat && performance.now() - shownAt >= RETRY_LOCK_MS) onRetry();
    };
    window.addEventListener('keydown', key);
    this.cleanup.push(
      face.stop,
      // fires on finger DOWN: the fastest possible retry (armed 150 ms, once)
      // ~220 ms lock: you get to SEE why you lost before a still-tapping finger can restart
      onPress(retry, onRetry, RETRY_LOCK_MS),
      onTap(levels, onLevels, 150),
      () => window.removeEventListener('keydown', key),
      () => clearTimeout(unlock),
    );
    if (extraBtn && info.extra) this.cleanup.push(onTap(extraBtn, info.extra.onButton, 150));
    if (share && info.onShare) this.cleanup.push(wireShare(share, info.onShare));
  }

  /** A modal over the excuse card (the Troll Card): closed with it. */
  openModal(content: { el: HTMLElement; cleanup: () => void }) {
    const u = ui();
    const close = el('button', 'btn-link', u.close);
    const modal = tree(el('div', 'overlay modal'), content.el, close);
    this.root.appendChild(modal);
    let done = false;
    const shut = () => {
      if (done) return;
      done = true;
      offClose();
      content.cleanup();
      modal.remove();
    };
    const offClose = onTap(close, shut, 150);
    this.cleanup.push(shut);
  }

  private nearHookBanner(h: { line: string; pct: number }): HTMLElement {
    const u = ui();
    const pct = Math.min(99, Math.max(1, Math.round(h.pct * 100)));
    const fill = el('i');
    fill.style.width = `${pct}%`;
    return tree(
      el('div', 'near-hook'),
      el('b', '', `🤏 ${h.line}`),
      tree(el('div', 'nh-bar'), fill, el('span', 'nh-flag', '🏁')),
      el('small', '', fmt(u.nearHookPct, { p: pct })),
    );
  }

  hide() {
    for (const c of this.cleanup) c();
    this.cleanup = [];
    this.root.replaceChildren();
    this.root.classList.add('hidden');
  }
}
