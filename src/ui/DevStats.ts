/**
 * Hidden "Thống kê nội bộ (Dev/Test)" panel.
 * Open: 5 quick taps on the game title (menu) or on "Chọn màn" (level list), the 📊 button of the
 * level list in Test mode, or `?stats` in the URL.
 * Shows local PlayMetrics with a per-level verdict, so a playtest session tells you which levels
 * are too hard or too bland: totals (plays / wins / fails / near-miss rate / play time), the most failed
 * levels, and a clear rate per level. "Copy JSON" lets testers send their numbers back; "Reset test data"
 * (two taps) wipes every key of the game between two testers on the same phone.
 */
import { fmt, getLang, ui } from '../i18n';
import type { LevelDef } from '../levels/types';
import type { PlayMetrics, Verdict } from '../systems/PlayMetrics';
import { playtestSummary } from '../systems/LevelBoard';
import { el, onTap, tree } from './dom';
import { toast } from './ReportCard';
import { copyText } from './share';

const mmss = (s: number) => {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

export class DevStats {
  private root: HTMLElement | null = null;
  private offs: (() => void)[] = [];

  constructor(
    private layer: HTMLElement,
    private metrics: PlayMetrics,
    private levels: () => readonly LevelDef[],
    /** the on-device debug overlay switch (remembered on this device) */
    private debug: { on: () => boolean; toggle: () => void } | null = null,
    /** wipe every key of the game (returns how many), then the app reloads as a new device */
    private wipe: (() => number) | null = null,
  ) {}

  get open() {
    return !!this.root;
  }

  show() {
    this.close();
    const u = ui();
    const lang = getLang();
    const t = this.metrics.totals;
    const defs = this.levels();

    const sum = playtestSummary(this.metrics.data.levels, defs.map((d) => d.id));
    const tile = (big: string, small: string) => tree(el('div', 'ds-tile'), el('b', '', big), el('small', '', small));
    const summary = tree(
      el('div', 'ds-tiles'),
      tile(String(t.sessions), u.dsSessions),
      tile(String(t.attempts), u.dsPlays),
      tile(String(sum.wins), u.dsWins),
      tile(String(sum.fails), u.dsFailsT),
      tile(`${Math.round(t.winRate * 100)}%`, u.dsWinRate),
      tile(`${Math.round(sum.nearRate * 100)}%`, u.dsNearRate),
      tile(mmss(t.playTime), u.dsPlayTime),
      tile(mmss(t.appTime), u.dsAppTime),
      tile(String(t.quits), u.dsQuits),
      // KPI 1: the core loop (fail → retry right away)
      tile(`${Math.round(t.retryRate * 100)}%`, `${u.dsRetry} · ${fmt(u.dsRetryAvg, { s: (t.avgRetryMs / 1000).toFixed(1) })}`),
    );
    // KPI 2: how far players get, where they give up · KPI 3: do they come back
    const lv = this.metrics.data.levels;
    let reached = 0;
    let quitTop: { title: string; q: number } | null = null;
    defs.forEach((d, i) => {
      const l = lv[d.id];
      if (l?.attempts) reached = i + 1;
      if (l && l.quits > (quitTop?.q ?? 0)) quitTop = { title: `${i + 1}. ${d.strings[lang].title}`, q: l.quits };
    });
    const ret = this.metrics.data.returns;
    const wel = this.metrics.data.welcome;
    const kpis = tree(
      el('div', 'ds-kpis'),
      el('small', '', fmt(u.dsFunnel, { n: reached, t: defs.length, q: quitTop ? `${(quitTop as { title: string; q: number }).title} (${(quitTop as { title: string; q: number }).q})` : '–' })),
      el('small', '', fmt(u.dsReturns, { a: ret['lt6h'] ?? 0, b: ret['6h-2d'] ?? 0, c: ret['2-7d'] ?? 0, d: ret['7-30d'] ?? 0, e: ret['30d+'] ?? 0 })),
      el('small', '', fmt(u.dsWelcome, { s: wel.shown, p: wel.played })),
    );

    const titleOf = (id: string) => defs.find((d) => d.id === id)?.strings[lang].title ?? id;
    const top = tree(
      el('div', 'ds-top-failed'),
      el('b', '', u.dsTop),
      ...(sum.topFailed.length
        ? sum.topFailed.map((r, i) => el('small', `ds-top-row r${i}`, fmt(u.dsTopRow, { n: r.index >= 0 ? r.index + 1 : '–', title: titleOf(r.id), f: r.fails, c: Math.round(r.clearRate * 100) })))
        : [el('small', '', u.dsTopNone)]),
    );
    const badge: Record<Verdict, string> = { hard: u.dsHard, bland: u.dsBland, ok: u.dsOk, nodata: u.dsNoData };
    const list = el('div', 'ds-list scrollable');
    defs.forEach((def, i) => {
      const l = this.metrics.data.levels[def.id];
      const v = this.metrics.verdict(def.id, def.timeLimit);
      const title = `${i + 1}. ${def.strings[lang].title}`;
      const row = tree(el('div', `ds-row v-${v}`), tree(el('div', 'ds-head'), el('b', '', title), el('span', `ds-badge v-${v}`, badge[v])));
      if (l && l.attempts) {
        const avg = l.playTime / l.attempts;
        row.appendChild(
          el('small', '', fmt(u.dsRow, {
            a: l.attempts,
            w: Math.round((l.wins / l.attempts) * 100),
            f: l.fails,
            n: l.near,
            q: l.quits,
            avg: avg.toFixed(1),
            first: l.firstClearAt || '–',
          })),
        );
        const tags = this.metrics.topTags(def.id);
        if (tags.length) row.appendChild(el('small', 'ds-tags', `↳ ${tags.map(([k, n]) => `${k} ×${n}`).join(' · ')}`));
      }
      list.appendChild(row);
    });

    const copy = el('button', 'btn-share', u.dsCopy);
    const reset = el('button', 'btn-share', u.dsReset);
    const dbg = this.debug ? el('button', 'btn-share ds-debug', `🐞 Debug overlay: ${this.debug.on() ? 'ON' : 'OFF'}`) : null;
    const close = el('button', 'btn-back', `✕ ${u.close}`);
    const wipeBtn = this.wipe ? el('button', 'btn-share ds-wipe', u.dsWipe) : null;
    this.root = tree(
      el('div', 'overlay devstats'),
      tree(
        el('div', 'card ds-card'),
        tree(el('div', 'ds-top'), el('h2', '', u.dsTitle), close),
        el('p', 'ds-note', u.dsNote),
        summary,
        kpis,
        top,
        list,
        tree(el('div', 'share-row'), copy, reset),
        wipeBtn,
        dbg,
      ),
    );
    this.layer.appendChild(this.root);
    let resetArmed = false;
    // "Reset dữ liệu test": a 2nd tap within 3 s confirms; otherwise it disarms by itself
    let wipeArmedAt = 0;
    if (wipeBtn && this.wipe) {
      const wipe = this.wipe;
      this.offs.push(
        onTap(wipeBtn, () => {
          const now = performance.now();
          if (!wipeArmedAt || now - wipeArmedAt > 3000) {
            wipeArmedAt = now;
            wipeBtn.textContent = u.dsWipeConfirm;
            wipeBtn.classList.add('armed');
            return;
          }
          wipeArmedAt = 0;
          const n = wipe();
          wipeBtn.textContent = fmt(u.dsWiped, { n });
          wipeBtn.classList.remove('armed');
          wipeBtn.disabled = true;
        }, 300),
      );
    }
    this.offs.push(
      onTap(close, () => this.close()),
      ...(dbg && this.debug ? [onTap(dbg, () => {
        this.debug!.toggle();
        dbg.textContent = `🐞 Debug overlay: ${this.debug!.on() ? 'ON' : 'OFF'}`;
      })] : []),
      onTap(copy, async () => {
        const res = await copyText(this.metrics.export({ build: `${__APP_VERSION__} ${__BUILD_TIME__}`, levels_order: defs.map((d) => d.id) }));
        toast(this.layer, res === 'copied' ? u.copied : u.shareFailed);
      }),
      onTap(reset, () => {
        // two taps to confirm: this wipes the playtest data
        if (!resetArmed) {
          resetArmed = true;
          reset.textContent = u.dsResetConfirm;
          return;
        }
        this.metrics.reset();
        this.show();
      }),
    );
  }

  close() {
    for (const f of this.offs) f();
    this.offs = [];
    this.root?.remove();
    this.root = null;
  }
}
