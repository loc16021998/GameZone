import type { Excuse } from '../data/excuses';
import { ALL_EXCUSES, isBankExcuse } from '../data/excuseBank';
import { fmt, getLang, ui } from '../i18n';
import { ExcuseDex, type Rating } from '../systems/ExcuseDex';
import { el, onTap, tree } from './dom';

/** "🤪 Độ lầy ●●○ Đổ thừa" style chip. */
export function ratingChip(kind: 'silly' | 'frust', r: Rating, compact = false): HTMLElement {
  const u = ui();
  const icon = kind === 'silly' ? '🤪' : '😤';
  const names = kind === 'silly' ? u.sillyNames : u.frustNames;
  return tree(
    el('span', `chip ${kind} r${r}`),
    el('span', '', `${icon} ${kind === 'silly' ? u.silly : u.frust} `),
    el('b', '', '●'.repeat(r) + '○'.repeat(3 - r)),
    compact ? null : el('span', '', ` ${names[r - 1]}`),
  );
}

function whenText(e: Excuse): string {
  const u = ui();
  if (isBankExcuse(e)) return fmt(u.bankWhen, { ctx: e.tags.map((t) => u.bankCtx[t] ?? t).join(' · ') });
  const tags = u.dexWhenTags;
  // most specific known description: "physics.cat" → "physics" → "any"
  let key = e.tag;
  while (!(key in tags) && key.includes('.')) key = key.slice(0, key.lastIndexOf('.'));
  const when = tags[key] ?? tags.any;
  return fmt(u.dexWhen, { when }) + (e.tier === 'close' ? ` ${u.dexNear}` : '');
}

/** State `excuse_dex`: collection %, then every excuse grouped by tier (unknown ones show a hint). */
export class ExcuseDexScreen {
  private root = el('div', 'screen dex hidden');
  private cleanup: (() => void)[] = [];

  constructor(layer: HTMLElement, private dex: ExcuseDex, private onBack: () => void) {
    layer.appendChild(this.root);
  }

  show() {
    this.hide();
    const u = ui();
    const lang = getLang();
    const back = el('button', 'btn-back', u.back);
    this.cleanup.push(onTap(back, this.onBack));

    const pct = this.dex.percent;
    const bar = tree(el('div', 'dex-bar'), el('i'));
    (bar.firstElementChild as HTMLElement).style.width = `${pct}%`;
    const summary = tree(
      el('div', 'dex-summary'),
      el('div', 'dex-pct', `${pct}%`),
      tree(el('div', 'dex-sum-txt'), el('b', '', fmt(u.dexProgress, { n: this.dex.found, total: this.dex.total, p: pct })), bar),
    );

    const list = el('div', 'dex-list scrollable');
    for (const tier of [1, 2, 3, 'close'] as const) {
      const items = ALL_EXCUSES.filter((e) => e.tier === tier);
      const got = items.filter((e) => this.dex.has(e)).length;
      list.appendChild(el('h3', '', `${u.dexSections[String(tier)]} · ${got}/${items.length}`));
      for (const e of items) {
        const entry = this.dex.get(e);
        const item = el('div', `dex-item${entry ? '' : ' locked'}`);
        if (entry) {
          tree(
            item,
            el('p', '', `“${e[lang]}”`),
            tree(
              el('div', 'chips'),
              ratingChip('silly', ExcuseDex.silliness(e)),
              ratingChip('frust', ExcuseDex.frustration(e, entry)),
              el('span', 'times', fmt(u.dexTimes, { n: entry.n })),
            ),
          );
        } else {
          tree(item, el('p', '', u.dexLocked), el('small', '', whenText(e)));
        }
        list.appendChild(item);
      }
    }

    tree(this.root, tree(el('div', 'topbar'), el('h2', '', u.dexTitle)), summary, list, tree(el('div', 'bottom-bar'), back));
    this.root.classList.remove('hidden');
  }

  hide() {
    for (const c of this.cleanup) c();
    this.cleanup = [];
    this.root.replaceChildren();
    this.root.classList.add('hidden');
  }
}
