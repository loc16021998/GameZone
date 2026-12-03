/**
 * Updater: new test builds reach players fast, but NEVER reload the page in the middle of a level.
 *
 * vite-plugin-pwa runs in 'prompt' mode: a new service worker installs in the background and WAITS.
 * The page decides when to switch (updateSW(true) → SKIP_WAITING → reload):
 *
 *   1. at launch (first BOOT_GRACE_MS) while still on a safe screen  → apply right away (the tester simply
 *      gets the newest build when opening the app; a fresh player is still on the boot/menu screen)
 *   2. the app goes to the background on a safe screen             → apply silently (the reload is unseen)
 *   3. on the menu                                                  → a small "🆕 New version · tap" pill
 *   never during: playing, the excuse card, the win card (progress of that moment would be lost)
 *
 * Installed PWAs can stay open for days: the worker is asked for updates every CHECK_MS and whenever the
 * app comes back to the foreground. Every dependency is injectable (unit-tested without a browser).
 */
export const SAFE_STATES: readonly string[] = ['boot', 'menu', 'level_select', 'excuse_dex', 'locker'];
export const canApplyUpdate = (state: string) => SAFE_STATES.includes(state);

export const BOOT_GRACE_MS = 10_000;
export const CHECK_MS = 30 * 60_000;

type Register = (o: {
  immediate?: boolean;
  onNeedRefresh?: () => void;
  onOfflineReady?: () => void;
  onRegisteredSW?: (url: string, reg: ServiceWorkerRegistration | undefined) => void;
  onRegisterError?: (e: unknown) => void;
}) => (reload?: boolean) => Promise<void>;

export interface UpdaterEnv {
  now: () => number;
  every: (fn: () => void, ms: number) => void;
  /** visibility: subscribe + current state */
  onVisibility: (fn: (hidden: boolean) => void) => void;
}

const browserEnv = (): UpdaterEnv => ({
  now: () => Date.now(),
  every: (fn, ms) => void setInterval(fn, ms),
  onVisibility: (fn) => document.addEventListener('visibilitychange', () => fn(document.hidden)),
});

export class Updater {
  /** a new build is installed and waiting */
  waiting = false;
  /** the switch was requested (the page is about to reload) */
  applied = false;
  /** the game works offline now (first install) */
  offlineReady = false;
  /** UI hook: waiting / offlineReady changed */
  onChange: () => void = () => {};
  private update: ((reload?: boolean) => Promise<void>) | null = null;
  private reg: ServiceWorkerRegistration | undefined;
  private startedAt = 0;
  private getState: () => string = () => 'boot';

  constructor(private env: UpdaterEnv | null = null) {}

  /** Register the service worker (main.ts, with virtual:pwa-register's registerSW). Never throws. */
  start(register: Register) {
    const env = (this.env ??= browserEnv());
    this.startedAt = env.now();
    try {
      this.update = register({
        immediate: true,
        onNeedRefresh: () => {
          this.waiting = true;
          this.onChange();
          this.maybeApply('found');
        },
        onOfflineReady: () => {
          this.offlineReady = true;
          this.onChange();
        },
        onRegisteredSW: (_url, reg) => {
          this.reg = reg;
        },
        onRegisterError: () => {
          /* no SW (http, private mode, old browser): the game simply runs online */
        },
      });
    } catch {
      this.update = null;
    }
    env.every(() => this.check(), CHECK_MS);
    env.onVisibility((hidden) => {
      if (hidden) this.maybeApply('hidden');
      else this.check();
    });
  }

  /** Where the player is (Game's FSM state); 'boot' until the game exists. */
  attach(getState: () => string) {
    this.getState = getState;
  }

  /** Ask the worker for a newer build (cheap: a conditional fetch of sw.js). */
  check() {
    try {
      void this.reg?.update().catch(() => {});
    } catch {
      /* offline */
    }
  }

  /**
   * Apply when the moment is right. `reason`:
   *   found   a new build just finished installing → only during the launch grace period
   *   hidden  the app went to the background
   *   enter   the game entered a new screen (called by Game) → only right after launch
   */
  maybeApply(reason: 'found' | 'hidden' | 'enter'): boolean {
    if (!this.waiting || this.applied || !this.update || !this.env) return false;
    if (!canApplyUpdate(this.getState())) return false;
    const early = this.env.now() - this.startedAt < BOOT_GRACE_MS;
    if (reason === 'hidden' || early) return this.apply();
    return false;
  }

  /** Switch to the new build now (the menu pill / maybeApply). Returns false if nothing is waiting. */
  apply(): boolean {
    if (!this.waiting || this.applied || !this.update) return false;
    if (!canApplyUpdate(this.getState())) return false;
    this.applied = true;
    void this.update(true).catch(() => {
      this.applied = false; // the reload failed: keep offering it
    });
    return true;
  }

  /** The menu pill is shown when a build waits and we are on a safe screen. */
  get offer(): boolean {
    return this.waiting && !this.applied && canApplyUpdate(this.getState());
  }
}

/** The app's single updater (main.ts starts it, Game attaches its state and shows the pill). */
export const updater = new Updater();
