import { fmt, getLang, ui } from '../i18n';
import { failBadge, type LevelCardData, type TitleSummary } from '../systems/LevelBoard';
import type { LevelReport } from '../systems/LevelReport';
import { el, onTap, tree } from './dom';
import { buildReportCard } from './ReportCard';

export interface LevelSelectHandlers {
  play(index: number): void;
  back(): void;
  report(index: number): LevelReport;
  /** the 8 titles (locker → Hall tab) */
  titles(): void;
  /** the Excuse Book */
  dex(): void;
  /** today's Daily Troll Challenge card */
  daily(): void;
  /** Dev/Test: open the playtest panel (also: 5 quick taps on the screen title) */
  stats(): void;
  /** Dev/Test: unlock every level for this session (memory only) / lock again */
  toggleUnlockAll(): void;
}

export interface LevelSelectHeader {
  totalFails: number;
  unluckiest: string | null;
  titles: TitleSummary;
  /** Dev/Test mode: shows the quick unlock + stats buttons */
  testMode: boolean;
  unlockedAll: boolean;
  /** the daily challenge entry: shown streak, done today, streak just broke */
  daily: { streak: number; done: boolean; broken: boolean };
}

/**
 * State `level_select` (mobile-first, one hand):
 *   ┌ Báo Thủ header ┐  active title, n / 8 + bar, next title to aim for, [🏅 Danh hiệu] [📖 Sổ bào chữa]
 *   │ summary bar    │  💀 total fails · unluckiest level · [📅 Hôm nay 🔥3 ●] (today's challenge)
 *   │ 2-column grid  │  number · state chip · title · "Thua: 7 lần" / "Chưa thua pha nào" · best time · bad-luck meter
 *   └ Back (bottom)  ┘  the thumb zone; the next level to play is scrolled into the lower half
 * Every card wears its bad luck openly: a background that heats up from calm green to cursed red.
 * 📊 opens the level report (shareable) in a modal. 5 quick taps on the title open the playtest panel.
 */
export class LevelSelect {
  private root = el('div', 'screen select hidden');
  private cleanup: (() => void)[] = [];
  private modalCleanup: (() => void) | null = null;

  constructor(private layer: HTMLElement, private h: LevelSelectHandlers) {
    layer.appendChild(this.root);
  }

  show(levels: LevelCardData[], head: LevelSelectHeader) {
    this.hide();
    const u = ui();
    const back = el('button', 'btn-back', u.back);
    this.cleanup.push(onTap(back, () => this.h.back()));

    const grid = el('div', 'level-grid scrollable');
    for (const lv of levels) grid.appendChild(this.card(lv));

    const title = el('h2', '', u.selectLevel);
    let taps: number[] = [];
    const secret = () => {
      const now = performance.now();
      taps = [...taps.filter((t) => now - t < 2500), now];
      if (taps.length >= 5) {
        taps = [];
        this.h.stats();
      }
    };
    title.addEventListener('pointerdown', secret);
    this.cleanup.push(() => title.removeEventListener('pointerdown', secret));

    // one-handed: the header stays on top, "Back" sits at the bottom in the thumb zone
    tree(
      this.root,
      tree(el('div', 'topbar'), title),
      this.titleZone(head.titles),
      // the dark summary bar: total fails · unluckiest level · 📅 today's challenge (right, full-width row = room)
      tree(
        el('div', 'select-summary'),
        tree(
          el('div', 'ss-txt'),
          el('b', '', fmt(u.totalFails, { n: head.totalFails })),
          head.unluckiest ? el('span', '', fmt(u.unluckiest, { title: head.unluckiest })) : null,
        ),
        this.dailyPill(head.daily),
      ),
      head.testMode ? this.testRow(head.unlockedAll) : null,
      grid,
      tree(el('div', 'bottom-bar'), back),
    );
    this.root.classList.remove('hidden');
    // bring the level to play next into the lower half of the list (where the thumb is), not off-screen
    const next = levels.findIndex((l) => l.state === 'open');
    const card = next >= 0 ? (grid.children[next] as HTMLElement | undefined) : undefined;
    if (card) grid.scrollTop = Math.max(0, card.offsetTop - grid.offsetTop - grid.clientHeight * 0.6);
  }

  private card(lv: LevelCardData): HTMLElement {
    const u = ui();
    const card = el('div', `lvc ${lv.state} nho${lv.nho}`);
    card.dataset.level = lv.id;
    const meter = el('div', 'nho mini');
    for (let k = 0; k < 5; k++) meter.appendChild(el('i', lv.fails > 0 && k <= lv.nho ? 'on' : ''));
    const chip = el('span', `lvc-state s-${lv.state}`, lv.state === 'cleared' ? u.lsCleared : lv.state === 'open' ? u.lsOpen : u.lsLocked);
    const play = el('button', 'lvc-play');
    tree(
      play,
      tree(el('div', 'lvc-top'), el('span', 'num', String(lv.index + 1)), el('span', 'mech', u.mechanics[lv.mechanic]?.split(' ')[0] ?? '')),
      el('b', 'lvc-title', lv.title),
      lv.state === 'locked'
        ? null
        : tree(
            el('div', 'lvc-stats'),
            el('span', `fails${lv.fails ? '' : ' zero'}`, `${lv.fails ? '💀' : '😇'} ${failBadge(lv.fails, { failsN: u.lsFailsN, failsZero: u.lsFailsZero })}`),
            lv.best !== undefined ? el('span', 'best', `⏱ ${lv.best.toFixed(1)}s`) : null,
          ),
      // the state chip sits at the bottom (the top-right corner belongs to the 📊 report button)
      tree(el('div', 'lvc-foot'), lv.state === 'locked' ? null : meter, chip),
    );
    play.setAttribute('aria-label', `${lv.index + 1}. ${lv.title} · ${chip.textContent}${lv.state === 'locked' ? '' : ` · ${failBadge(lv.fails, { failsN: u.lsFailsN, failsZero: u.lsFailsZero })}`}`);
    card.appendChild(play);
    if (lv.state !== 'locked') {
      this.cleanup.push(onTap(play, () => this.h.play(lv.index)));
      if (lv.fails > 0 || lv.state === 'cleared') {
        const rep = el('button', 'lvc-report', u.report);
        rep.setAttribute('aria-label', u.reportTitle);
        this.cleanup.push(onTap(rep, () => this.openReport(lv.index)));
        card.appendChild(rep);
      }
    }
    return card;
  }

  /** Compact "Báo Thủ" header: never taller than ~2 lines + one row of small buttons. */
  /** 📅 the daily challenge: streak + done-today at a glance (✅ done, ● still to play) */
  private dailyPill(daily: LevelSelectHeader['daily']): HTMLElement {
    const u = ui();
    const b = tree(
      el('button', `ls-pill ls-daily${daily.done ? ' done' : ''}${daily.broken ? ' broken' : ''}`),
      el('span', '', u.lsDailyBtn),
      daily.streak ? el('b', '', `🔥${daily.streak}`) : null,
      el('em', '', daily.done ? '✅' : '●'),
    );
    b.setAttribute('aria-label', `${u.dailyBtn} · ${fmt(u.dailyStreak, { n: daily.streak })}${daily.done ? ` · ${u.lsDailyDone}` : ''}`);
    this.cleanup.push(onTap(b, () => this.h.daily(), 150));
    return b;
  }

  private titleZone(t: TitleSummary): HTMLElement {
    const u = ui();
    const lang = getLang();
    const bar = el('i');
    bar.style.width = `${Math.round((t.owned / Math.max(1, t.total)) * 100)}%`;
    const titlesBtn = el('button', 'ls-pill', u.lsTitlesBtn);
    const dexBtn = el('button', 'ls-pill', u.lsDexBtn);
    this.cleanup.push(onTap(titlesBtn, () => this.h.titles(), 150), onTap(dexBtn, () => this.h.dex(), 150));
    return tree(
      el('div', 'ls-titles'),
      tree(
        el('div', 'lst-main'),
        el('span', 'lst-ic', t.active?.icon ?? '🥚'),
        tree(
          el('div', 'lst-txt'),
          el('b', t.active ? '' : 'none', t.active ? t.active.name[lang] : u.lsTitleNone),
          el('small', '', t.next ? fmt(u.lsTitleNext, { t: `${t.next.icon} ${t.next.name[lang]} (${t.next.need[lang]})` }) : u.lsTitleAll),
        ),
        tree(el('div', 'lst-count'), el('small', '', fmt(u.lsTitleCount, { n: t.owned, t: t.total })), tree(el('div', 'lst-bar'), bar)),
      ),
      tree(el('div', 'lst-actions'), titlesBtn, dexBtn),
    );
  }

  private testRow(unlockedAll: boolean): HTMLElement {
    const u = ui();
    const unlock = el('button', 'ls-pill test', unlockedAll ? u.lsLockAgain : u.lsUnlockAll);
    const stats = el('button', 'ls-pill test', u.lsStatsBtn);
    this.cleanup.push(onTap(unlock, () => this.h.toggleUnlockAll(), 150), onTap(stats, () => this.h.stats(), 150));
    return tree(el('div', 'ls-test'), el('small', '', u.lsTestOn), unlock, stats);
  }

  private openReport(i: number) {
    this.closeReport();
    const u = ui();
    const card = buildReportCard(this.h.report(i), this.layer);
    const play = el('button', 'btn-retry win', u.play1);
    const close = el('button', 'btn-link', u.close);
    const modal = tree(el('div', 'overlay modal'), card.el, play, close);
    this.root.appendChild(modal);
    const offs = [card.cleanup, onTap(play, () => this.h.play(i), 150), onTap(close, () => this.closeReport(), 150)];
    this.modalCleanup = () => {
      offs.forEach((f) => f());
      modal.remove();
    };
  }

  private closeReport() {
    this.modalCleanup?.();
    this.modalCleanup = null;
  }

  hide() {
    this.closeReport();
    for (const c of this.cleanup) c();
    this.cleanup = [];
    this.root.replaceChildren();
    this.root.classList.add('hidden');
  }
}
