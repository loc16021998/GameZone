import { ui } from '../i18n';
import { el, onTap, tree } from './dom';

/** HUD titles this long ("Màn 28 · …") get the smaller font */
export const HUD_LONG = 34;

/** Top bar during play (exit, title, time bar) + the instruction banner shown at level start. */
export class Hud {
  private root = el('div', 'hud hidden');
  private title = el('div', 'hud-title');
  private fill = el('i');
  private banner = el('div', 'banner hidden');

  private sound = el('button', 'hud-sound');
  /** "Bỏ qua ›" (warm-up only): straight to level 1. Never trolled, never moves. */
  private skip = el('button', 'hud-skip hidden');

  constructor(layer: HTMLElement, onExit: () => void, onToggleSound: () => void, onSkip: () => void = () => {}) {
    const x = el('button', 'hud-x', '✕');
    // TrollUILayer opt-in: the exit button dodges a little, smirks and mocks you for leaving
    Object.assign(x.dataset, { troll: 'dodge sass wobble', trollKey: 'exit', trollFace: '😏' });
    onTap(x, onExit);
    const bar = tree(el('div', 'hud-bar'), this.fill);
    const mid = tree(el('div', 'hud-mid'), this.title, bar);
    // title + time bar tremble when time is running out
    Object.assign(mid.dataset, { troll: 'wobble sass', trollKey: 'timer' });
    // quick mute, always reachable during play (never trolled)
    onTap(this.sound, onToggleSound);
    onTap(this.skip, onSkip, 300);
    tree(this.root, x, mid, this.sound, this.skip);
    layer.append(this.root, this.banner);
  }

  show(label: string, title: string, instruction: string, quick: boolean) {
    this.root.classList.remove('hidden');
    this.title.textContent = `${label} · ${title}`;
    // long titles: a slightly smaller HUD font (one line only: a 2nd line would push the HUD into the play area)
    this.title.classList.toggle('long', this.title.textContent.length >= HUD_LONG);
    // first entry: the FULL level title (the HUD may cut it with "…"), the instruction, a "tap to start" that fades in
    // once a tap can skip; a quick retry: the instruction only
    this.banner.replaceChildren(
      ...(quick ? [] : [el('small', 'banner-title', title)]),
      document.createTextNode(instruction),
      ...(quick ? [] : [el('small', 'banner-tap', ui().tapToStart)]),
    );
    this.banner.classList.remove('hidden', 'out');
    this.banner.classList.toggle('quick', quick);
    // restart the CSS animation
    void this.banner.offsetWidth;
    this.banner.classList.add('in');
    this.setTime(1);
  }

  /** Show the skip pill with this label, or hide it (null). */
  setSkip(label: string | null) {
    this.skip.classList.toggle('hidden', !label);
    this.skip.textContent = label ?? '';
  }

  setMuted(m: boolean) {
    this.sound.textContent = m ? '🔇' : '🔊';
  }

  hideBanner() {
    this.banner.classList.add('out');
  }

  private lastFrac = -1;

  /** Called every frame; only touches the DOM when the bar visibly changes. */
  setTime(frac: number) {
    const f = Math.max(0, Math.min(1, frac));
    if (Math.abs(f - this.lastFrac) < 0.002) return;
    this.lastFrac = f;
    this.fill.style.transform = `scaleX(${f})`;
    this.fill.classList.toggle('low', f < 0.25);
  }

  hide() {
    this.root.classList.add('hidden');
    this.banner.classList.add('hidden');
  }
}
