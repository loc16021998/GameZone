/**
 * "Add to Home Screen" helper.
 *   prompt : Android / desktop Chrome & Edge fired `beforeinstallprompt` → we show our own button
 *   ios    : iOS Safari has no prompt API → a one-line "Share → Add to Home Screen" chip
 *   none   : already installed, dismissed recently, or the browser can't install
 * Only ever shown on the title screen (never over the play area), dismissible for 7 days.
 */
import { SafeStorage } from './SafeStorage';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallMode = 'prompt' | 'ios' | 'none';

const DISMISS_KEY = 'binh-tinh-nao/install-dismissed';
const DISMISS_DAYS = 7;

export class Install {
  /** Called whenever the mode may have changed (prompt became available, app installed...). */
  onChange: () => void = () => {};
  private deferred: BeforeInstallPromptEvent | null = null;
  private installedNow = false;

  constructor() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); // keep Chrome's mini-infobar from covering the game; we show our own button
      this.deferred = e as BeforeInstallPromptEvent;
      this.onChange();
    });
    window.addEventListener('appinstalled', () => {
      this.deferred = null;
      this.installedNow = true;
      this.onChange();
    });
  }

  get standalone(): boolean {
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true
    );
  }

  private get isIOS(): boolean {
    const ua = navigator.userAgent;
    return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  private get dismissed(): boolean {
    const t = SafeStorage.read<unknown>(DISMISS_KEY);
    if (typeof t !== 'number' || !Number.isFinite(t)) return false;
    const age = Date.now() - t;
    // a timestamp in the future (clock moved back, tampered save) must not hide the install button forever
    return age >= 0 && age < DISMISS_DAYS * 864e5;
  }

  mode(): InstallMode {
    if (this.standalone || this.installedNow || this.dismissed) return 'none';
    if (this.deferred) return 'prompt';
    if (this.isIOS) return 'ios';
    return 'none';
  }

  /** Shows the browser's install dialog. Must run inside a tap. Resolves true if accepted. */
  async prompt(): Promise<boolean> {
    const e = this.deferred;
    if (!e) return false;
    this.deferred = null;
    await e.prompt();
    const { outcome } = await e.userChoice;
    this.onChange();
    return outcome === 'accepted';
  }

  dismiss() {
    SafeStorage.write(DISMISS_KEY, Date.now());
    this.onChange();
  }
}
