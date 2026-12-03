/**
 * "Thẻ Tổng Kết Màn Chơi" (DOM part), shared by the fail / near-miss card (ExcuseOverlay) and the
 * win card (WinOverlay):
 *
 *   ┌────────────────────────────────┐
 *   │ 😱 SUÝT THÀNH HUYỀN THOẠI        │  status pill (win / fail / near)
 *   │ 🔮 Báo Thủ Hệ Tâm Linh  [MỚI]   │  active "Báo Thủ" title (+ NEW when unlocked by this attempt)
 *   │ “excuse…”                       │  (optional: the fail card already shows it big)
 *   │ 🔁 Lần thử #4 · 😱 2 · 💀 9      │  short stats (time on a win)
 *   └────────────────────────────────┘
 *   [ ↻  Thử lại ngay           ] [📤]  action row: the primary button takes the width,
 *                                       Share is a separate 72 px square, 18 px apart
 *
 * Share is a TAP (down + up on the button, armed after SHARE_ARM_MS), the primary button reacts on
 * finger DOWN: a thumb hammering "Retry" can never open the share sheet by inertia.
 */
import { fmt, ui } from '../i18n';
import { OUTCOME_ICON, statusLabel, type LevelSummary } from '../systems/LevelSummary';
import { el, onTap, tree } from './dom';

/** Share stays inert this long after the card appears (Retry is armed at 220 ms) */
export const SHARE_ARM_MS = 600;

export function summaryBlock(s: LevelSummary, showExcuse = false): HTMLElement {
  const u = ui();
  const stat = (icon: string, txt: string, cls = '') => el('span', `sum-stat ${cls}`.trim(), `${icon} ${txt}`);
  const stats = tree(
    el('div', 'sum-stats'),
    stat('🔁', fmt(u.sumAttempt, { n: Math.max(1, s.attempts) }), 'attempt'),
    s.outcome === 'win' && s.time !== undefined ? stat('⏱', fmt(u.sumTime, { s: s.time.toFixed(1) }), 'time') : null,
    s.outcome !== 'win' || s.nearMisses > 0 ? stat('😱', fmt(u.sumNears, { n: s.nearMisses }), 'nears') : null,
    s.outcome !== 'win' ? stat('💀', fmt(u.sumFails, { n: s.fails }), 'fails') : null,
  );
  const title = s.title
    ? tree(el('div', `sum-title${s.newTitle ? ' fresh' : ''}`), el('span', 'st-ic', s.title.icon), el('b', '', s.title.name), s.newTitle ? el('em', 'sum-new', u.sumNew) : null)
    : el('div', 'sum-title none', u.sumNoTitle);
  return tree(
    el('div', `sum sum-${s.outcome}`),
    el('div', 'sum-status', `${OUTCOME_ICON[s.outcome]} ${statusLabel(s.outcome)}`),
    title,
    showExcuse && s.excuse ? el('p', 'sum-excuse', `“${s.excuse}”`) : null,
    stats,
  );
}

/** The square button next to the primary one: "📤 Khoe" by default, "⚔️ Thách" on a loss (the dare). */
export function shareButton(label?: { text: string; aria: string } | null): HTMLButtonElement {
  const u = ui();
  const b = el('button', `btn-sum-share${label ? ' dare' : ''}`, label?.text ?? u.sumShare);
  b.setAttribute('aria-label', label?.aria ?? u.sumShareAria);
  return b;
}

/** Primary (flex) + Share (fixed square), clearly separate hit-boxes. */
export function summaryActions(primary: HTMLElement, share: HTMLElement | null): HTMLElement {
  if (!share) return primary;
  return tree(el('div', 'sum-actions'), primary, share);
}

/** Wire a share button: tap only, armed late, ignored while a share is in flight. */
export function wireShare(btn: HTMLElement, onShare: () => unknown): () => void {
  let busy = false;
  return onTap(
    btn,
    async () => {
      if (busy) return;
      busy = true;
      btn.classList.add('busy');
      try {
        await onShare();
      } finally {
        busy = false;
        btn.classList.remove('busy');
      }
    },
    SHARE_ARM_MS,
  );
}
