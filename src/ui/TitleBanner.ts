/**
 * TitleBanner: the "new Báo Thủ title" banner (portrait, one hand).
 *
 *   ┌──────────────────────────────────────┐  top of the stage, inside the safe area, ≤ 2 lines of text
 *   │ 🔮  ⬆️ LÊN HẠNG 4/8                    │  NEVER takes a touch (pointer-events: none): the Retry button in the
 *   │     Danh hiệu mới: 'Báo Thủ Hệ Tâm…'  │  thumb zone below stays tappable while it shows
 *   │     +1 danh hiệu khác: 😱              │
 *   └──────────────────────────────────────┘
 * One banner at a time (a new one replaces the old), gone after `ms`; transform / opacity animation only.
 */
import type { BannerText } from '../systems/TitleAnnouncer';
import { el, tree } from './dom';

export const BANNER_MS = 3800;

export class TitleBanner {
  private node: HTMLElement | null = null;
  private timer: number | null = null;

  constructor(private layer: HTMLElement) {}

  get open() {
    return !!this.node;
  }

  show(t: BannerText, ms = BANNER_MS) {
    this.hide();
    const n = tree(
      el('div', 'title-banner'),
      el('span', 'tb-ic', t.icon),
      tree(el('div', 'tb-txt'), el('small', 'tb-kicker', t.kicker), el('p', 'tb-line', t.line), t.more ? el('small', 'tb-more', t.more) : null),
    );
    n.setAttribute('role', 'status');
    n.setAttribute('aria-live', 'polite');
    // the excuse card is open: the banner goes INSIDE it, under its title, and stays (it is cleared with the card).
    // Floating at the top it covered the card's big "SUÝT!!!" title on short phones.
    const card = this.layer.querySelector<HTMLElement>('.overlay:not(.hidden) > .card.fail');
    const head = card?.querySelector(':scope > h2');
    if (card && head) {
      n.classList.add('inline');
      head.after(n);
      this.node = n;
      return;
    }
    n.style.animationDuration = `${ms}ms`;
    this.layer.appendChild(n);
    this.node = n;
    this.timer = window.setTimeout(() => this.hide(), ms);
  }

  /** The player went straight back into the level: keep only the kicker line, a moment longer, then go. */
  shrink(ms = 1200) {
    if (!this.node) return;
    this.node.classList.add('compact');
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.hide(), ms);
  }

  hide() {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    this.node?.remove();
    this.node = null;
  }
}
