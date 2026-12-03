/**
 * "Chào Mừng Quay Lại" (portrait, one hand). When / which line / which action: systems/WelcomeBack.ts.
 *
 *   👋 CHÀO MỪNG QUAY LẠI · the kid's smug face
 *   "the teasing line" (by absence tier + daily streak + Báo Thủ title)
 *   Vắng mặt 3 ngày
 *   🎯 quick goal: today's challenge / the unfinished level / choose a level
 *   🔥 streak summary
 *   [▶ Vào Thử Thách Hôm Nay]          ← big, lower half (thumb zone)
 *   ☰ Chọn màn        Bỏ qua · Vào Menu
 */
import { ui } from '../i18n';
import type { AwayTier } from '../systems/WelcomeBack';
import { boyFace } from './boyFace';
import { el, onPress, onTap, tree } from './dom';

export interface WelcomeInfo {
  tier: AwayTier;
  line: string;
  away: string;
  goal: { title: string; sub: string };
  /** the daily streak in one line ("🔥 Chuỗi 3 ngày: xong hôm nay để lên 4") */
  context: string | null;
  /** the big button's label (daily / resume / choose a level) */
  primary: string;
  /** also offer the small "☰ Chọn màn" link (when the big button is not already that) */
  selectLink: boolean;
}

export interface WelcomeHandlers {
  primary(): void;
  select(): void;
  /** "Bỏ qua · Vào Menu" (the card just closes over the menu) */
  skip?(): void;
}

export class WelcomeCard {
  private root: HTMLElement | null = null;
  private offs: (() => void)[] = [];

  constructor(private layer: HTMLElement) {}

  get open() {
    return !!this.root;
  }

  show(info: WelcomeInfo, h: WelcomeHandlers) {
    this.close();
    const u = ui();
    const face = boyFace('smug', 84);
    const play = el('button', 'btn-retry hot', info.primary);
    const select = info.selectLink ? el('button', 'btn-link', u.wbSelectLink) : null;
    const skip = el('button', 'btn-link', u.wbSkip);
    this.root = tree(
      el('div', `overlay daily-card welcome-card wb-${info.tier}`),
      tree(
        el('div', 'card'),
        el('div', 'kicker', u.wbKicker),
        face.el,
        el('p', 'wb-line', `“${info.line}”`),
        el('small', 'wb-away', info.away),
        tree(el('div', 'wb-goal'), el('small', '', u.wbGoal), el('b', '', info.goal.title), el('span', '', info.goal.sub)),
        info.context ? el('small', 'wb-ctx', info.context) : null,
      ),
      play,
      tree(el('div', 'wb-links'), select, skip),
    );
    this.layer.appendChild(this.root);
    this.offs.push(
      face.stop,
      // 250 ms arming: the tap that resumed the app must not launch a level by accident
      onPress(play, () => {
        this.close();
        h.primary();
      }, 250),
      onTap(skip, () => {
        this.close();
        h.skip?.();
      }, 150),
    );
    if (select) {
      this.offs.push(
        onTap(select, () => {
          this.close();
          h.select();
        }, 150),
      );
    }
  }

  close() {
    for (const f of this.offs) f();
    this.offs = [];
    this.root?.remove();
    this.root = null;
  }
}
