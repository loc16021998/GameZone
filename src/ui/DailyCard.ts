/**
 * "Thử Thách Hôm Nay" card (modal over the menu / level select), portrait, one hand:
 *   kicker   📅 Thử Thách Hôm Nay · 01/12/2026 · D-20261201
 *   level + troll rule of the day
 *   🔥 streak (best) · ✅ done today / "chain broken" note
 *   ── Độ nhọ hôm nay ──  rank of the day · attempts / losses / near misses / traps · worst excuse · 📤
 *   countdown to tomorrow · [▶ Chơi thử thách] (bottom, thumb zone) · Close
 */
import { fmt, getLang, ui } from '../i18n';
import type { LevelDef } from '../levels/types';
import { BADGE_AT, type DailyPlan, type DailyStatus, msToTomorrow } from '../systems/Daily';
import { unluckRank } from '../systems/DailyUnluck';
import { el, onPress, onTap, tree } from './dom';

const hms = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
};

export interface DailyCardInfo {
  status: DailyStatus;
  /** highest badge earned (−1 = none) */
  badge: number;
  /** today's most painful excuse, in the player's language */
  worstExcuse: string | null;
  /** the welcome line for the streak day the player is on (systems/DailyChallengeLines) */
  line?: string | null;
  onPlay(): void;
  /** quick share of today's unluck summary (null = no share button) */
  onShare: (() => void) | null;
}

export class DailyCard {
  private root: HTMLElement | null = null;
  private offs: (() => void)[] = [];

  constructor(private layer: HTMLElement) {}

  get open() {
    return !!this.root;
  }

  show(plan: DailyPlan, def: LevelDef, info: DailyCardInfo) {
    this.close();
    const u = ui();
    const st = info.status;
    const day = st.day;
    const [y, m, d] = plan.date.split('-');
    const dateLabel = getLang() === 'vi' ? `${d}/${m}/${y}` : `${y}-${m}-${d}`;
    const nextBadge = BADGE_AT.find((n) => n > st.streak);

    const countdown = el('small', 'dc-next');
    const tick = () => (countdown.textContent = fmt(u.dailyNext, { t: hms(msToTomorrow()) }));
    tick();
    const timer = window.setInterval(tick, 1000);

    const play = el('button', 'btn-retry hot', st.cleared ? u.dailyReplay : u.dailyPlay);
    const close = el('button', 'btn-link', u.close);
    const share = info.onShare && day.attempts > 0 ? el('button', 'ls-pill du-share', u.duShare) : null;
    const rank = unluckRank(day);
    const cell = (v: number, label: string, cls = '') => tree(el('div', `du-cell${cls}`), el('b', '', String(v)), el('small', '', label));

    this.root = tree(
      el('div', 'overlay daily-card'),
      tree(
        el('div', 'card'),
        el('div', 'kicker', `${u.dailyToday} · ${dateLabel}`),
        el('h2', '', def.strings[getLang()].title),
        info.line ? el('p', 'dc-hello', info.line) : null,
        tree(el('div', 'dc-rule'), el('b', '', u.mutatorNames[plan.mutator]), el('span', '', u.mutatorDesc[plan.mutator])),
        el('p', 'dc-nomercy', `${u.noMercy} · ${plan.code}`),
        tree(
          el('div', 'dc-stats'),
          tree(el('div', 'dc-stat'), el('b', '', `🔥 ${st.streak}`), el('small', '', fmt(u.dailyBest, { n: st.bestStreak }))),
          tree(
            el('div', `dc-stat${st.cleared ? ' ok' : ''}`),
            el('b', '', st.cleared ? '✅' : `💀 ${st.bao}`),
            el('small', '', st.cleared ? fmt(u.dailyDoneIn, { a: day.daily.attemptsToClear, s: st.bestTime.toFixed(1) }) : fmt(u.dailyBao, { n: st.bao })),
          ),
        ),
        st.broken ? el('small', 'dc-broken', fmt(u.dailyBroken, { n: st.missedDays })) : null,
        !st.broken && !st.cleared && st.alive ? el('small', 'dc-goal', fmt(u.dailyKeep, { n: st.streak + 1 })) : null,
        info.badge >= 0 ? el('div', 'dex-new', u.dailyBadges[info.badge]) : null,
        nextBadge ? el('small', 'dc-goal dc-next-badge', `→ ${u.dailyBadges[BADGE_AT.indexOf(nextBadge as (typeof BADGE_AT)[number])]} (${nextBadge})`) : null,
        // ---- "Độ nhọ hôm nay"
        tree(
          el('div', `du-box r${rank}`),
          tree(el('div', 'du-head'), el('small', '', u.duTitle), el('b', 'du-rank', u.unluckRanks[rank]), share),
          day.attempts
            ? tree(
                el('div', 'du-grid'),
                cell(day.attempts, u.duAttempts),
                cell(day.fails, u.duFails),
                cell(day.near, u.duNear),
                cell(day.traps, u.duTraps),
              )
            : el('p', 'du-empty', u.duEmpty),
          info.worstExcuse ? el('p', 'du-quote', `😤 “${info.worstExcuse}”`) : null,
        ),
        countdown,
      ),
      play,
      close,
    );
    this.layer.appendChild(this.root);
    this.offs.push(
      () => clearInterval(timer),
      onPress(play, () => {
        this.close();
        info.onPlay();
      }, 150),
      onTap(close, () => this.close(), 150),
    );
    if (share && info.onShare) {
      const fn = info.onShare;
      this.offs.push(onTap(share, () => fn(), 150));
    }
  }

  close() {
    for (const f of this.offs) f();
    this.offs = [];
    this.root?.remove();
    this.root = null;
  }
}
