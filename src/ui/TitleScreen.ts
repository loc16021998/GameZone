import { getLang, LANGS, ui, type Lang } from '../i18n';
import { el, onTap, tree } from './dom';

export interface TitleHandlers {
  play(): void;
  select(): void;
  dex(): void;
  dexPercent(): number;
  lang(l: Lang): void;
  toggleSound(): void;
  toggleHaptics(): void;
  hapticsSupported: boolean;
  install(): void;
  dismissInstall(): void;
  /** the hidden dev stats panel (5 taps on the title) */
  secret(): void;
  daily(): void;
  dailyInfo(): { streak: number; done: boolean };
  /** "Got a challenge code?" */
  challenge(): void;
  locker(): void;
  /** unlocked-but-unseen items: a "NEW" dot on the locker button */
  lockerFresh(): number;
  /** the active "Báo Thủ" title (icon + name), null = none yet */
  activeTitle(): string | null;
  /** a new test build is installed and waiting (core/Updater.ts) */
  updateReady(): boolean;
  applyUpdate(): void;
}

/** State `menu`: title, big PLAY button, level select, language + sound toggles. The kid is drawn on the canvas behind. */
export class TitleScreen {
  private root = el('div', 'screen title hidden');
  private cleanup: (() => void)[] = [];

  constructor(layer: HTMLElement, private h: TitleHandlers) {
    layer.appendChild(this.root);
  }

  show(muted: boolean, haptics = true, persistent = true, installMode: 'prompt' | 'ios' | 'none' = 'none') {
    this.hide();
    const u = ui();
    const langs = el('div', 'lang');
    for (const l of LANGS) {
      const b = el('button', l === getLang() ? 'on' : '', l.toUpperCase());
      this.cleanup.push(onTap(b, () => this.h.lang(l)));
      langs.appendChild(b);
    }
    const sound = el('button', 'icon-btn', muted ? '🔇' : '🔊');
    sound.setAttribute('aria-label', u.sound);
    // dimmed when vibration is off OR the game is muted (🔇 silences vibration too)
    const vib = el('button', `icon-btn${haptics && !muted ? '' : ' off'}`, '📳');
    vib.setAttribute('aria-label', u.haptics);
    if (!this.h.hapticsSupported) vib.classList.add('hidden');
    const play = el('button', 'btn-primary', u.play);
    const select = el('button', 'btn-secondary', u.selectLevel);
    const di = this.h.dailyInfo();
    const daily = tree(
      el('button', `btn-daily${di.done ? ' done' : ''}`),
      el('span', '', u.dailyBtn),
      el('b', 'flame', di.streak ? `🔥${di.streak}` : ''),
      el('em', '', di.done ? '✅' : '●'),
    );
    const dex = el('button', 'btn-secondary', `${u.dexButton} · ${this.h.dexPercent()}%`);
    const code = el('button', 'btn-link ch-link', u.chHave);
    const locker = el('button', 'btn-secondary btn-locker', u.lockerBtn);
    if (this.h.lockerFresh()) locker.appendChild(el('i', 'new-dot'));
    this.cleanup.push(
      onTap(sound, () => this.h.toggleSound()),
      onTap(vib, () => this.h.toggleHaptics()),
      onTap(play, () => this.h.play()),
      onTap(select, () => this.h.select()),
      onTap(daily, () => this.h.daily()),
      onTap(dex, () => this.h.dex()),
      onTap(code, () => this.h.challenge()),
      onTap(locker, () => this.h.locker()),
    );
    // 5 quick taps on the title open the hidden dev stats
    const title = el('h1', '', u.gameTitle);
    let taps: number[] = [];
    const secret = () => {
      const now = performance.now();
      taps = [...taps.filter((t) => now - t < 2500), now];
      if (taps.length >= 5) {
        taps = [];
        this.h.secret();
      }
    };
    title.addEventListener('pointerdown', secret);
    this.cleanup.push(() => title.removeEventListener('pointerdown', secret));
    tree(
      this.root,
      tree(el('div', 'topbar'), langs, tree(el('div', 'row-icons'), vib, sound)),
      tree(el('header'), title, el('p', 'tagline', u.tagline), this.titleChip()),
      el('div', 'spacer'),
      // one-handed: the most used action (PLAY) is the lowest big button, right where the thumb rests
      tree(el('div', 'actions'), code, locker, tree(el('div', 'row'), select, dex), daily, play),
      persistent ? null : el('p', 'no-save', u.noSave),
      this.updatePill(),
      el('p', 'build-tag', `v${__APP_VERSION__} · ${__BUILD_TIME__}`),
      this.installSlot(installMode),
    );
    this.root.classList.remove('hidden');
  }

  /** "🆕 Bản mới · chạm để cập nhật": never forced, never over the play area. */
  private updatePill(): HTMLElement | null {
    if (!this.h.updateReady()) return null;
    const b = el('button', 'update-pill', ui().updateReady);
    this.cleanup.push(onTap(b, () => this.h.applyUpdate(), 300));
    return b;
  }

  /** Small chip with the active title (none before the first loss). Tapping it opens the locker. */
  private titleChip(): HTMLElement | null {
    const t = this.h.activeTitle();
    if (!t) return null;
    const chip = el('button', 'title-chip', t);
    chip.setAttribute('aria-label', `${ui().titleLabel}: ${t}`);
    this.cleanup.push(onTap(chip, () => this.h.locker()));
    return chip;
  }

  /** Compact install row at the bottom of the menu: never over the play area. */
  private installSlot(mode: 'prompt' | 'ios' | 'none'): HTMLElement | null {
    if (mode === 'none') return null;
    const u = ui();
    const row = el('div', `install-row ${mode}`);
    const main = mode === 'prompt' ? el('button', 'install-btn', u.installBtn) : el('span', 'install-ios', u.installIos);
    const hideBtn = el('button', 'install-hide', '✕');
    hideBtn.setAttribute('aria-label', u.dismiss);
    if (mode === 'prompt') this.cleanup.push(onTap(main, () => this.h.install()));
    this.cleanup.push(onTap(hideBtn, () => this.h.dismissInstall()));
    return tree(row, main, hideBtn);
  }

  hide() {
    for (const c of this.cleanup) c();
    this.cleanup = [];
    this.root.replaceChildren();
    this.root.classList.add('hidden');
  }
}
