/**
 * The Troll Card ("Thẻ Báo Thủ") (DOM): level, "báo thủ" rank, stats, the most painful excuse,
 * the run's funny moments, bad-luck meter, and the share actions:
 *   📸 image (PNG 1080×1920) · 📋 text · ⚔️ challenge a friend (code + link)
 * Used by the win overlay, the excuse overlay (rank-up chip) and the level-select report modal.
 */
import { fmt, ui } from '../i18n';
import { reportText, type LevelReport } from '../systems/LevelReport';
import { el, onTap, tree } from './dom';
import { ratingChip } from './ExcuseDexScreen';
import { copyFlow, shareImageFlow, shareTextFlow } from './ShareSheet';
import { renderReportImage } from './shareImage';

/** Short message at the top of the screen; several at once stack downwards. */
export function toast(layer: HTMLElement, msg: string, ms = 1800, cls = '') {
  const t = el('div', cls ? `toast ${cls}` : 'toast', msg);
  const stacked = layer.querySelectorAll('.toast').length;
  // a "new title" banner sits at the top: toasts line up BELOW it instead of hiding under it
  const banner = layer.querySelector<HTMLElement>(':scope > .title-banner');
  const base = banner ? Math.max(70, banner.offsetTop + banner.offsetHeight + 10) : 70;
  if (stacked || base !== 70) t.style.top = `${base + stacked * 44}px`;
  t.style.animationDuration = `${ms}ms`;
  layer.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

/**
 * Rewards ("🎁 Mở khóa: …", "🏛️ Kỷ lục nhỏ mới: …") while the fail (excuse) card is open: chips INSIDE the card, right
 * under its heading. As toasts at the top of the screen they covered the card's big "SUÝT!!!" title on short phones.
 * Returns false when no card is open (the caller then uses toasts).
 */
export function cardRewards(layer: HTMLElement, msgs: string[]): boolean {
  const card = layer.querySelector<HTMLElement>('.overlay:not(.hidden) > .card.fail');
  if (!card || !msgs.length) return !!card;
  let box = card.querySelector<HTMLElement>(':scope > .card-rewards');
  if (!box) {
    box = el('div', 'card-rewards');
    // under the title, after a "new title" banner placed there
    const head = card.querySelector(':scope > .title-banner') ?? card.querySelector(':scope > h2');
    if (head) head.after(box);
    else card.prepend(box);
  }
  for (const m of msgs) box.appendChild(el('span', 'card-reward', m));
  return true;
}

export function buildReportCard(r: LevelReport, toastLayer: HTMLElement): { el: HTMLElement; cleanup: () => void } {
  const u = ui();
  const tile = (icon: string, big: string, small: string) =>
    tree(el('div', 'stat'), el('span', 'ic', icon), el('b', '', big), el('small', '', small));
  const time = r.time !== undefined ? r.time.toFixed(1) : r.best !== undefined ? r.best.toFixed(1) : '–';

  const meter = el('div', `nho n${r.nho}`);
  for (let i = 0; i < 5; i++) meter.appendChild(el('i', i <= r.nho ? 'on' : ''));

  let moments: HTMLElement | null = null;
  if (r.moments.length) {
    const list = el('ol', 'moments-list');
    for (const m of r.moments.slice(0, 4)) list.appendChild(el('li', '', m));
    moments = tree(el('div', 'moments'), el('small', '', u.momTitle), list);
  }

  // one row of three: the card must fit a short phone without scrolling
  const shareBtn = el('button', 'btn-share', u.shareImageShort);
  const copyBtn = el('button', 'btn-share', u.copyTextShort);
  const challengeBtn = el('button', 'btn-share btn-challenge', u.challengeShort);
  challengeBtn.setAttribute('aria-label', u.challengeBtn);
  const card = tree(
    el('div', 'card report scrollable'),
    el('div', 'kicker', u.trollKicker),
    el('h2', '', u.reportTitle),
    tree(
      el('div', 'report-level'),
      el('span', '', `${fmt(u.level, { n: r.index + 1 })} · ${r.title}`),
      el('em', r.cleared ? 'ok' : 'no', r.cleared ? u.cleared1 : u.notCleared),
    ),
    el('div', `bao-title b${r.bao}`, u.baoTitles[r.bao]),
    tree(
      el('div', 'stats'),
      tile('💀', String(r.fails), u.rFailsShort),
      tile('⏱', time, r.time !== undefined ? u.rTime : u.rBest),
      tile('😱', String(r.nearMisses), u.rNearShort),
    ),
    tree(
      el('div', 'painful'),
      el('small', '', u.rPainful),
      el('p', '', r.painful ? `“${r.painful.text}”` : u.rNoPain),
      r.painful ? tree(el('div', 'chips'), ratingChip('silly', r.painful.silliness, true), ratingChip('frust', r.painful.frustration, true)) : null,
    ),
    moments,
    tree(el('div', 'nho-row'), el('span', '', `${u.nhoLabel}: ${u.nhoNames[r.nho]}`), meter),
    tree(el('div', 'share-row three'), shareBtn, copyBtn, challengeBtn),
  );

  // Pre-render the PNG now, so the share call happens synchronously inside the tap (iOS needs that).
  let blob: Blob | null = null;
  const ready = renderReportImage(r).then((b) => (blob = b)).catch(() => null);
  const text = reportText(r);
  const offs = [
    onTap(shareBtn, async () => shareImageFlow(toastLayer, blob ?? (await ready), `binh-tinh-${r.id}.png`, text)),
    onTap(copyBtn, () => copyFlow(toastLayer, text)),
    onTap(challengeBtn, () => shareTextFlow(toastLayer, r.challenge.text)),
  ];
  return { el: card, cleanup: () => offs.forEach((f) => f()) };
}
