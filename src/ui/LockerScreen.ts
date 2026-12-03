/**
 * State `locker`: two tabs.
 *   🎁 Locker        cosmetic items by slot: tap an owned item to equip (fail / win reactions play
 *                    their sound as a preview); locked items show what unlocks them + progress
 *   🏛️ Hall of Shame the 8 "Báo Thủ" titles (tap an owned one to show it), then one card per
 *                    "painful loss" record: value, level, date, the excuse of that moment
 */
import type { Mood } from '../characters/Boy';
import { fmt, getLang, ui } from '../i18n';
import { HALL, HALL_CATS, type HallOfFame, type HallRecord } from '../systems/HallOfFame';
import { ITEMS, SLOTS, type Item, type Locker } from '../systems/Locker';
import { TITLES, type TitleId, type TitleStore } from '../systems/Titles';
import { boyFace } from './boyFace';
import { el, onTap, tree } from './dom';

export interface LockerHandlers {
  back(): void;
  /** equip (and preview) an owned item */
  equip(it: Item): void;
  levelTitle(id: string): string;
  excuseText(exId: string | undefined): string | null;
  titles: TitleStore;
  /** pick the title to show (re-renders the tab) */
  useTitle(id: TitleId): void;
}

export type LockerTab = 'locker' | 'hall';

function hallValue(cat: string, r: HallRecord): string {
  const v =
    cat === 'closest' ? Math.round(r.value * 100)
    : cat === 'rage' ? (r.value / 1000).toFixed(2)
    : cat === 'lastSecond' || cat === 'fastest' ? r.value.toFixed(2)
    : r.value;
  return fmt(ui().hallValues[cat], { v });
}

export class LockerScreen {
  private root = el('div', 'screen locker hidden');
  private cleanup: (() => void)[] = [];
  private tab: LockerTab = 'locker';
  private previewMood: Mood = 'smug';

  constructor(layer: HTMLElement, private locker: Locker, private hall: HallOfFame, private h: LockerHandlers) {
    layer.appendChild(this.root);
  }

  show(tab: LockerTab = this.tab) {
    this.hide();
    this.tab = tab;
    const u = ui();
    const back = el('button', 'btn-back', u.back);
    const tabs = el('div', 'lk-tabs');
    u.lockerTabs.forEach((label, i) => {
      const t: LockerTab = i === 0 ? 'locker' : 'hall';
      const b = el('button', t === tab ? 'on' : '', label);
      if (t === 'locker' && this.locker.freshCount) b.appendChild(el('i', 'new-dot'));
      this.cleanup.push(onTap(b, () => this.show(t)));
      tabs.appendChild(b);
    });
    this.cleanup.push(onTap(back, () => this.h.back()));
    tree(this.root, tree(el('div', 'topbar'), tabs), tab === 'locker' ? this.lockerTab() : this.hallTab(), tree(el('div', 'bottom-bar'), back));
    this.root.classList.remove('hidden');
    // looking at the locker = the "NEW" items have been seen (the dots stay for this visit)
    if (tab === 'locker') this.locker.markSeen();
  }

  private lockerTab(): HTMLElement {
    const u = ui();
    const lang = getLang();
    const fresh = new Set(this.locker.data.fresh);
    const face = boyFace(this.previewMood, 96);
    this.cleanup.push(face.stop);
    const head = tree(
      el('div', 'lk-head'),
      face.el,
      tree(
        el('div', 'lk-sum'),
        el('b', '', fmt(u.lockerOwned, { n: this.locker.ownedCount, t: ITEMS.length })),
        el('small', '', u.lockerNote),
      ),
    );
    const list = el('div', 'lk-list scrollable');
    for (const slot of SLOTS) {
      list.appendChild(el('h3', '', u.slotNames[slot]));
      const grid = el('div', 'lk-grid');
      const on = this.locker.equipped(slot).id;
      for (const it of ITEMS.filter((x) => x.slot === slot)) {
        const owned = this.locker.owns(it);
        const tile = el('button', `lk-item${owned ? '' : ' locked'}${it.id === on ? ' on' : ''}`);
        tile.appendChild(el('span', 'em', owned ? it.emoji : '🔒'));
        tile.appendChild(el('b', '', it.name[lang]));
        if (it.id === on) tile.appendChild(el('small', 'tag', u.lockerOn));
        else if (!owned && it.need) {
          const p = this.locker.progress(it);
          tile.appendChild(el('small', '', fmt(u.needNames[it.need.stat], { n: it.need.n })));
          if (p.need > 1) {
            const bar = tree(el('div', 'lk-bar'), el('i'));
            (bar.firstElementChild as HTMLElement).style.width = `${(p.have / p.need) * 100}%`;
            tile.append(bar, el('small', 'lk-num', `${p.have}/${p.need}`));
          }
        }
        if (fresh.has(it.id)) tile.appendChild(el('i', 'new-dot'));
        if (owned) {
          this.cleanup.push(onTap(tile, () => {
            if (it.mood) this.previewMood = it.mood;
            this.h.equip(it);
            const y = list.scrollTop;
            this.show('locker');
            this.root.querySelector('.lk-list')!.scrollTop = y;
          }));
        }
        grid.appendChild(tile);
      }
      list.appendChild(grid);
    }
    return tree(el('div', 'lk-body'), head, list);
  }

  private hallTab(): HTMLElement {
    const u = ui();
    const list = el('div', 'lk-list scrollable');
    list.appendChild(
      tree(el('div', 'hall-head'), el('b', '', u.hallTitle), el('small', '', `${u.hallNote} · ${fmt(u.hallCount, { n: this.hall.count, t: HALL_CATS.length })}`)),
    );
    const lang = getLang();
    list.appendChild(this.titlesBlock());
    for (const cat of HALL_CATS) {
      const r = this.hall.data.records[cat];
      const card = el('div', `hall-card${r ? '' : ' empty'}`);
      card.appendChild(tree(el('div', 'hc-top'), el('span', 'hc-ic', HALL[cat].icon), el('b', '', u.hallNames[cat])));
      if (r) {
        card.appendChild(el('div', 'hc-val', hallValue(cat, r)));
        const when = r.at ? new Date(r.at).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
        const modeIc = r.mode === 'daily' ? '📅 ' : r.mode === 'challenge' ? '⚔️ ' : '';
        card.appendChild(el('small', 'hc-meta', `${modeIc}${this.h.levelTitle(r.levelId)}${when ? ` · ${when}` : ''}`));
        const ex = this.h.excuseText(r.ex);
        if (ex) card.appendChild(el('p', 'hc-ex', `“${ex}”`));
      } else {
        card.append(el('div', 'hc-val', u.hallEmpty), el('small', 'hc-meta', u.hallHints[cat]));
      }
      list.appendChild(card);
    }
    return list;
  }

  /** The 8 titles: owned ones tappable (active one highlighted), locked ones show how to get them. */
  private titlesBlock(): HTMLElement {
    const u = ui();
    const lang = getLang();
    const store = this.h.titles;
    const box = tree(el('div', 'titles'), el('b', 'titles-head', fmt(u.titlesHeader, { n: store.unlocked.length, total: TITLES.length })));
    for (const t of TITLES) {
      const owned = store.has(t.id);
      const on = store.active?.id === t.id;
      const row = el('button', `title-row${owned ? '' : ' locked'}${on ? ' on' : ''}`);
      row.append(el('span', 'tr-ic', owned ? t.icon : '🔒'), tree(el('span', 'tr-txt'), el('b', '', t.name[lang] + (on ? ` ${u.titleActive}` : '')), el('small', '', t.need[lang])));
      if (owned && !on) {
        row.setAttribute('aria-label', `${t.name[lang]} · ${u.titleTapToUse}`);
        this.cleanup.push(onTap(row, () => this.h.useTitle(t.id)));
      } else row.disabled = !owned;
      box.appendChild(row);
    }
    return box;
  }

  hide() {
    for (const c of this.cleanup) c();
    this.cleanup = [];
    this.root.replaceChildren();
    this.root.classList.add('hidden');
  }
}
