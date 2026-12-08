import { SoundFX } from './SoundFX';
import { Haptics } from './Haptics';
import { Feedback } from './Feedback';
import { bootParams, bootRoute } from './BootRoute';
import { updater } from './Updater';
import { levelCards, resetTestData, titleSummary, GAME_PREFIX } from '../systems/LevelBoard';
import { SafeStorage } from './SafeStorage';
import { Clock } from './Clock';
import { C, pick } from './draw';
import { GameStateMachine, type PlayMode, type StatePayloads } from './GameStateMachine';
import { Input, type Vec } from './Input';
import { LevelTimer } from './LevelTimer';
import { Progress } from './Progress';
import { Renderer } from './Renderer';
import { drawBoy, type Mood } from '../characters/Boy';
import { resolveEffects, type ResolvedEffects } from '../config/effects';
import { fmt, getLang, setLang, ui, type Lang } from '../i18n';
import { levelRegistry } from '../levels/LevelRegistry';
import type { FailReason, LevelDef } from '../levels/types';
import hookLevel from '../levels/special/hook';
import { DailyStore, MUTATOR_FX, planFor, today, type DailyPlan } from '../systems/Daily';
import { DailyCard } from '../ui/DailyCard';
import { ExcuseDex, excuseId } from '../systems/ExcuseDex';
import { BAO_AT, baoLevel, nhoLevel, painfulFor, painScore, type LevelReport } from '../systems/LevelReport';
import { MomentLog } from '../systems/MomentLog';
import { judgeLoss } from '../systems/NearMiss';
import {
  ChallengeStore,
  challengeLink,
  challengeMessage,
  encodeChallenge,
  levelNumber,
  suggestTarget,
  type ChallengeRun,
  type ChallengeSpec,
} from '../systems/Challenge';
import { ChallengeCard } from '../ui/ChallengeCard';
import { Locker, look, type Item, type LockerStats } from '../systems/Locker';
import { FOOLED_TAG, HallOfFame, type HallCat } from '../systems/HallOfFame';
import { LockerScreen } from '../ui/LockerScreen';
import { BONUS_LEVELS } from '../levels/special/bonus';
import { Rhythm, type Beat } from '../systems/Rhythm';
import { WelcomeCard } from '../ui/WelcomeCard';
import { TitleBanner } from '../ui/TitleBanner';
import { announceTitles, bannerText, mergeAnnouncements, type TitleAnnouncement } from '../systems/TitleAnnouncer';
import { DebugFlag, DebugOverlay } from '../ui/DebugOverlay';
import { awayParts, evaluateWelcome, pickWelcomeLine, streakMood, welcomeAction, WelcomeStore, type DailyView } from '../systems/WelcomeBack';
import { findExcuse } from '../systems/LevelReport';
import { closeShareSheet, shareTextFlow } from '../ui/ShareSheet';
import { ExcuseSystem, hintFor, hintThresholds, tierFor } from '../systems/ExcuseSystem';
import { collectTitleStats, FINALE_LEVEL, TitleStore, TITLES } from '../systems/Titles';
import { challengeOutcome, challengeUrl, dailyUrl, fromParams, parseChallengeInput, resolveChallengeLevel, sanitizeExtras, type ChallengePayload } from '../systems/challenge-codec';
import { FriendChallengeController } from '../systems/FriendChallengeController';
import { buildSharePayload, outcomeOf, type LevelSummary } from '../systems/LevelSummary';
import { buildDaySharePayload, unluckRank } from '../systems/DailyUnluck';
import { summaryShareFlow } from '../ui/ShareSheet';
import { StreakTracker } from '../systems/StreakTracker';
import { Juice } from '../systems/Juice';
import { LevelManager } from '../systems/LevelManager';
import { NearMissDirector } from '../systems/NearMissDirector';
import { TrollUILayer } from '../systems/TrollUILayer';
import { ExcuseDexScreen } from '../ui/ExcuseDexScreen';
import { ExcuseOverlay, type ExcuseInfo } from '../ui/ExcuseOverlay';
import { Hud } from '../ui/Hud';
import { LevelSelect } from '../ui/LevelSelect';
import { TitleScreen } from '../ui/TitleScreen';
import { WinOverlay } from '../ui/WinOverlay';
import { ScreenTransition } from '../ui/Transition';
import { browserTransitionEnv, TransitionController, type TransitionVariant } from './TransitionController';
import { mountTouchDebug } from '../ui/TouchDebug';
import { PerfOverlay } from '../ui/PerfOverlay';
import { DevStats } from '../ui/DevStats';
import { buildReportCard, cardRewards, toast } from '../ui/ReportCard';
import { Install } from './Install';
import { PlayMetrics } from '../systems/PlayMetrics';
import { canSkipIntro, introSeconds } from './introTiming';
import { decideWhatsNew, rememberIfNewPlayer, WhatsNewStore } from '../systems/WhatsNew';
import { DailyChallengeLines, streakDay } from '../systems/DailyChallengeLines';

/** Sub-phases inside the `playing` state. */
type Phase = 'intro' | 'live' | 'ending';
type Ending =
  | { kind: 'win'; payload: StatePayloads['win'] }
  | { kind: 'fail'; payload: StatePayloads['fail_excuse'] };

// the instruction banner: 2–3.2 s by text length (a tap skips it after 0.8 s), 0.3 s on a retry: core/introTiming.ts
const END_BEAT = 0.55; // pause before the excuse overlay (normal fail)
const HOOK_END_BEAT = 0.35; // warm-up: the kid's dazed look, then straight to the excuse
const END_WIN = 1.0;
/** Fixed simulation step: logic runs identically on 60 / 90 / 120 Hz screens. */
const STEP = 1 / 120;
/** Longest frame we accept: a tab switch / screen lock / long GC never makes the game jump ahead. */
const MAX_FRAME = 0.1;
const MAX_STEPS = 12;
const LANDSCAPE_PHONE = '(orientation: landscape) and (max-height: 500px)';

export class Game {
  private r: Renderer;
  private input: Input;
  private audio = new SoundFX();
  private haptics = new Haptics();
  /** one call = sound + vibration (core/Feedback.ts) */
  private feedback = new Feedback(this.audio, this.haptics);
  private clock = new Clock();
  private fx = new Juice();
  private progress = new Progress();
  private dex = new ExcuseDex();
  private excuses = new ExcuseSystem();
  private streak = new StreakTracker();
  private metrics = new PlayMetrics();
  private install = new Install();
  private devStats!: DevStats;
  /** an attempt is running and has not been recorded yet */
  private attemptOpen = false;
  /** what is being played: a registry level, the first-launch hook, or today's challenge */
  private mode: PlayMode = 'normal';
  private def: LevelDef = hookLevel as unknown as LevelDef;
  private daily = new DailyStore();
  private plan: DailyPlan | null = null;
  private dailyCard!: DailyCard;
  /** warm-up fails this session (the hook never touches saved progress) */
  private hookFails = 0;
  /** "Khoảnh khắc cười" diary of the current level run */
  private moments = new MomentLog();
  /** the friend challenge being played (mode 'challenge') */
  private challenge: ChallengeRun | null = null;
  private challengeCard!: ChallengeCard;
  /** the friend-challenge lines (send / receive hook / beat / tie), never the same twice in a row */
  private dares = FriendChallengeController.withStorage(getLang);
  private excuseShownAt = 0;
  /** cosmetics (purely for fun) + the hall of shame */
  private locker = new Locker(() => this.dex.found);
  private hall = new HallOfFame();
  /** "Báo Thủ" titles (systems/Titles.ts) */
  private titles = new TitleStore();
  /** Dev/Test mode (?dev, ?stats, the debug overlay, or the playtest panel opened once this session) */
  private testMode = (() => {
    const q = new URLSearchParams(location.search);
    return q.has('dev') || q.has('stats') || DebugFlag.on;
  })();
  /** Dev/Test quick unlock of every level: memory only, the saved progress is never changed */
  private testUnlockAll = false;
  /** where the Excuse Book / locker go back to (the screen they were opened from) */
  private subBack: 'menu' | 'level_select' = 'menu';
  /** the next attempt is started by the Retry button (→ "Chiến Thần Gỡ Gạc") */
  private viaRetry = false;
  private attemptViaRetry = false;
  /** a title was unlocked by the attempt that just ended (summary card: NEW chip) */
  private titleJustUnlocked = false;
  /** the streak of the attempt that just won (the tracker resets on a win) */
  private winStreak = { attempts: 1, near: 0 };
  private lockerScreen!: LockerScreen;
  /** taps during the live phase of the current attempt */
  private attemptTaps = 0;
  /** unlocks / new records waiting for the next card or menu (never shown over gameplay) */
  private pendingRewards: string[] = [];
  /** surprise beats between levels (teaser / upside-down bonus / gift / finale) */
  private rhythm = new Rhythm();
  /** the beat earned by the level just cleared (read by the win card) */
  private beat: Beat | null = null;
  private giftItem: Item | null = null;
  private bonusIdx = 0;
  private bonusOk = false;
  private welcomeCard!: WelcomeCard;
  /** "new Báo Thủ title" banner (top, never takes a touch) + what it will announce at the next card */
  private titleBanner!: TitleBanner;
  private pendingTitle: TitleAnnouncement | null = null;
  /** the welcome card shows at most once per session */
  private welcomed = false;
  private welcomeStore = new WelcomeStore();
  private whatsNew = new WhatsNewStore();
  /** Daily Troll Challenge lines: welcome (by streak day), tease (a lost daily attempt), victory */
  private dailyLines = new DailyChallengeLines({ lang: () => getLang() });
  /** on-device debug overlay (?debug or the switch in the hidden stats panel) */
  private debugOverlay: DebugOverlay | null = null;
  private pity = 0;
  private timer = new LevelTimer();
  private lm: LevelManager;
  private fsm: GameStateMachine;
  /** where the player is (the updater only reloads on safe screens) */
  get state(): string {
    return this.fsm?.state ?? 'boot';
  }
  private troll: TrollUILayer;
  private director: NearMissDirector;
  private effects: ResolvedEffects = resolveEffects();

  private hud: Hud;
  private title: TitleScreen;
  private select: LevelSelect;
  private dexScreen: ExcuseDexScreen;
  private excuseUI: ExcuseOverlay;
  private winUI: WinOverlay;
  /** scene transitions (instant_retry / enter_level / near_miss_shock / level_clear): visual only, never take a touch */
  private transitions: TransitionController;
  /** set by "Next level" right before entering it: the next enterPlaying plays level_clear instead of enter_level */
  private nextTransition: 'level_clear' | null = null;
  private lastTap = { x: 50, y: 50 };
  /** buttons currently showing the pressed state */
  private pressed = new Set<Element>();
  /** ?fx=off also turns the touch ripple off */
  private noFx = new URLSearchParams(location.search).get('fx') === 'off';

  private idx = 0;
  private phase: Phase = 'intro';
  private phaseT = 0;
  /** the instruction banner of this attempt: its full length, and whether it was a quick (retry) one */
  private introTotal = 0;
  private introQuick = false;
  private ending: Ending | null = null;
  private restartRequestedAt = 0;
  private timerPoked = false;
  private last = 0;
  private acc = 0;
  private paused = false;
  private stage: HTMLElement;
  private uiLayer: HTMLElement;
  private timers = new Set<number>();
  private resizeT = 0;
  private needsRelayout = false;
  private perf: PerfOverlay | null = null;
  private menuMood: Mood = 'neutral';

  constructor(app: HTMLElement, stage: HTMLElement) {
    this.stage = stage;
    const canvas = stage.querySelector('canvas')!;
    const world = stage.querySelector<HTMLElement>('#world-layer')!;
    const uiLayer = stage.querySelector<HTMLElement>('#ui-layer')!;
    this.uiLayer = uiLayer;
    this.r = new Renderer(app, stage, canvas, world, uiLayer);
    this.input = new Input(stage, (cx, cy) => {
      const p = this.r.toVirtual(cx, cy);
      return this.r.mirror ? { x: this.r.W - p.x, y: p.y } : p;
    });
    // iOS Safari / Android Chrome autoplay policy: start audio on the very first gesture, anywhere
    this.audio.attachUnlock(window);
    // "Chạm để bắt đầu": a tap (finger lifted) on the play area ends the instruction banner early
    stage.addEventListener('pointerup', (e) => {
      if (this.fsm.state !== 'playing' || this.phase !== 'intro' || this.input.cancelled) return;
      if ((e.target as Element).closest?.('button, .overlay:not(.hidden)')) return;
      if (canSkipIntro(this.introTotal - this.phaseT, this.introQuick)) this.phaseT = 0;
    });
    stage.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      const r = stage.getBoundingClientRect();
      this.lastTap = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
      // INSTANT FEEDBACK, same frame as the finger: buttons sink (.pressing), taps on the play area ripple
      const btn = (e.target as Element).closest?.('button');
      if (btn) {
        btn.classList.add('pressing');
        this.pressed.add(btn);
      }
      if (this.fsm.state === 'playing' && this.phase === 'live') {
        this.moments.tap();
        this.attemptTaps++;
        if (!btn && !this.noFx) {
          const p = this.r.toVirtual(e.clientX, e.clientY);
          this.fx.ripple(this.r.mirror ? this.r.W - p.x : p.x, p.y);
        }
      }
    }, { capture: true });
    // release anywhere (or a system gesture / app switch) un-presses every button
    const unpress = () => {
      for (const b of this.pressed) b.classList.remove('pressing');
      this.pressed.clear();
    };
    window.addEventListener('pointerup', unpress, { capture: true, passive: true });
    window.addEventListener('pointercancel', unpress, { capture: true, passive: true });
    window.addEventListener('blur', unpress);
    // every UI button: click sound + light tick of vibration
    uiLayer.addEventListener('pointerdown', (e) => {
      if ((e.target as Element).closest?.('button')) {
        this.feedback.cue('tap_ui');
      }
    }, { capture: true });

    setLang(this.progress.data.lang);
    this.audio.muted = this.progress.data.muted;
    // 🔇 = fully silent: the sound button also silences vibration (📳 still switches vibration alone)
    this.haptics.silenced = this.audio.muted;
    this.haptics.enabled = this.progress.data.haptics;

    this.lm = new LevelManager(this.r.worldInner, {
      input: this.input,
      audio: this.audio,
      haptics: this.haptics,
      feedback: this.feedback,
      fx: this.fx,
      size: () => ({ W: this.r.W, H: this.r.H }),
    });
    this.troll = new TrollUILayer(uiLayer, () => this.r.scale, (key) => ui().troll[key] ?? ui().troll.generic);
    this.director = new NearMissDirector({
      clock: this.clock, renderer: this.r, fx: this.fx, audio: this.audio, stage, layer: uiLayer,
    });

    this.hud = new Hud(uiLayer, () => this.exitLevel(), () => this.toggleSound(), () => this.skipHook());
    this.hud.setMuted(this.audio.muted);
    this.title = new TitleScreen(uiLayer, {
      play: () => this.fsm.go('playing', { index: this.progress.nextIndex(levelRegistry.ids()) }),
      select: () => this.fsm.go('level_select'),
      dex: () => this.fsm.go('excuse_dex'),
      dexPercent: () => this.dex.percent,
      lang: (l) => this.setLanguage(l),
      toggleSound: () => {
        this.toggleSound();
        this.showTitle();
      },
      toggleHaptics: () => {
        this.haptics.enabled = !this.haptics.enabled;
        this.progress.setHaptics(this.haptics.enabled);
        this.haptics.fire('bump');
        this.showTitle();
      },
      hapticsSupported: this.haptics.supported,
      install: async () => {
        const ok = await this.install.prompt();
        if (ok) toast(uiLayer, ui().installed);
      },
      dismissInstall: () => this.install.dismiss(),
      secret: () => this.openStats(),
      daily: () => this.openDaily(),
      dailyInfo: () => {
        const st = this.daily.status(today());
        return { streak: st.streak, done: st.cleared };
      },
      locker: () => this.fsm.go('locker'),
      lockerFresh: () => this.locker.freshCount,
      updateReady: () => updater.offer,
      applyUpdate: () => updater.apply(),
      activeTitle: () => this.titleBadge(),
      challenge: () => this.challengeCard.showEntry((code) => (this.openChallenge(code) ? null : ui().chInvalid)),
    });
    this.select = new LevelSelect(uiLayer, {
      play: (i) => this.fsm.go('playing', { index: i }),
      back: () => this.fsm.go('menu'),
      report: (i) => this.report(i),
      titles: () => this.fsm.go('locker', { tab: 'hall' }),
      dex: () => this.fsm.go('excuse_dex'),
      stats: () => this.openStats(),
      daily: () => this.openDaily(),
      toggleUnlockAll: () => {
        this.testUnlockAll = !this.testUnlockAll;
        this.showLevelSelect();
      },
    });
    this.dexScreen = new ExcuseDexScreen(uiLayer, this.dex, () => this.fsm.go(this.subBack));
    this.excuseUI = new ExcuseOverlay(uiLayer);
    this.winUI = new WinOverlay(uiLayer);
    this.transitions = new TransitionController(
      new ScreenTransition(uiLayer),
      browserTransitionEnv({ sfx: (s) => void this.audio.play(s), haptic: (h) => void this.haptics.fire(h) }),
    );
    this.devStats = new DevStats(uiLayer, this.metrics, () => levelRegistry.list(), {
      on: () => !!this.debugOverlay,
      toggle: () => this.setDebug(!this.debugOverlay),
    }, () => this.wipeTestData());
    if (DebugFlag.on) this.setDebug(true, false);
    this.dailyCard = new DailyCard(uiLayer);
    this.challengeCard = new ChallengeCard(uiLayer);
    this.welcomeCard = new WelcomeCard(uiLayer);
    this.titleBanner = new TitleBanner(uiLayer);
    look.hat = this.locker.hat();
    this.lockerScreen = new LockerScreen(uiLayer, this.locker, this.hall, {
      back: () => this.fsm.go(this.subBack),
      equip: (it) => this.equip(it),
      levelTitle: (id) => (id === hookLevel.id ? ui().hookLabel : levelRegistry.list().find((d) => d.id === id)?.strings[getLang()].title ?? id),
      excuseText: (exId) => (exId ? findExcuse(exId)?.[getLang()] ?? null : null),
      titles: this.titles,
      useTitle: (id) => {
        if (this.titles.setActive(id)) this.audio.play('pop');
        this.lockerScreen.show('hall');
      },
    });
    this.install.onChange = () => this.fsm.state === 'menu' && this.showTitle();
    updater.onChange = () => this.fsm.state === 'menu' && this.showTitle();
    // closing / switching away from the app mid-level counts as a quit in the playtest stats
    window.addEventListener('pagehide', () => this.closeAttempt());
    if (new URLSearchParams(location.search).has('touch')) mountTouchDebug();

    this.fsm = new GameStateMachine({
      menu: {
        enter: () => this.enterMenuLike(() => {
          this.subBack = 'menu';
          this.showTitle();
          this.flushRewards();
          // "Có gì mới" after an update: a little later, so a WelcomeBack / challenge card opened at boot goes first
          this.later(700, () => this.maybeWhatsNew());
        }),
        exit: () => this.title.hide(),
      },
      level_select: {
        enter: () => this.enterMenuLike(() => {
          this.subBack = 'level_select';
          this.showLevelSelect();
        }),
        exit: () => this.select.hide(),
      },
      excuse_dex: {
        enter: () => this.enterMenuLike(() => this.dexScreen.show()),
        exit: () => this.dexScreen.hide(),
      },
      locker: {
        enter: (p) => this.enterMenuLike(() => this.lockerScreen.show(p?.tab ?? 'locker')),
        exit: () => this.lockerScreen.hide(),
      },
      playing: {
        enter: (p) => this.enterPlaying(p.index, !!p.quick, !!p.relayout, p.mode ?? 'normal'),
        update: (realDt, dt) => this.updatePlaying(realDt, dt),
      },
      fail_excuse: {
        enter: (p) => this.enterFail(p),
        exit: () => this.excuseUI.hide(),
      },
      win: {
        enter: (p) => this.enterWin(p),
        exit: () => this.winUI.hide(),
      },
    });

    // viewport changes: resize the canvas immediately, rebuild the level once things settle
    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('orientationchange', () => window.setTimeout(() => this.onResize(), 350));
    window.visualViewport?.addEventListener('resize', () => this.onResize());
    // auto-pause: tab hidden, screen locked, or phone turned to landscape (rotate overlay shown)
    document.addEventListener('visibilitychange', () => this.updatePause());
    window.matchMedia?.(LANDSCAPE_PHONE).addEventListener?.('change', () => this.updatePause());
    this.updatePause();
    if (new URLSearchParams(location.search).has('perf')) {
      // dev only (?perf): lets automated tests clear a level instantly to check what happens AFTER a win
      (window as unknown as { __dev?: unknown }).__dev = {
        win: () => this.lm.inst && this.phase === 'live' && this.onLevelWin(),
        /** lose the current attempt with a given reason tag (daily summary / excuse flow tests) */
        lose: (tag = 'decoy', closeness = 0.3) => this.lm.inst && this.phase === 'live' && this.onLevelLose({ tag, closeness }),
        /** the running level's own debug() (drive a level with real touches in a browser test) */
        dbg: () => this.lm.inst?.debug?.() ?? null,
        /** everything a fresh attempt must reset (fast-retry loop test) */
        snap: () => ({
          state: `${this.fsm.state}/${this.phase}`,
          transition: this.transitions.phase,
          transitions: this.transitions.log.map((l) => `${l.kind}:${l.ms}`),
          timeScale: +this.clock.timeScale.toFixed(3),
          speed: this.clock.base,
          camera: this.r.cameraCss,
          fx: this.fx.active,
          slowmo: this.director.running,
          timerLeft: +this.timer.remaining.toFixed(2),
          timerLimit: this.timer.limit,
          timerRunning: this.timer.isRunning,
          inputDown: this.input.down,
          ending: !!this.ending,
          levelsMounted: this.r.worldInner.childElementCount,
          jolt: this.stage.classList.contains('jolt'),
          nearBanner: !!document.querySelector('.near-banner:not(.hidden)'),
          dazed: !!document.querySelector('.dazed'),
          talking: document.querySelectorAll('[data-sass]').length,
          moved: [...document.querySelectorAll<HTMLElement>('[data-troll]')].filter((e) => e.style.transform).length,
          pressing: document.querySelectorAll('.pressing').length,
          toasts: document.querySelectorAll('.toast').length,
          overlays: document.querySelectorAll('#ui-layer > .overlay:not(.hidden)').length,
          hudLow: !!document.querySelector('.hud-bar i.low'),
          timeBar: (document.querySelector('.hud-bar i') as HTMLElement | null)?.style.transform ?? '',
          mirror: this.r.mirror,
          dim: this.r.dim,
          laterTimers: this.timers.size,
          voices: this.audio.activeVoices,
          audio: this.audio.ctxState,
          sounds: this.audio.history.slice(-8),
          dropped: this.audio.dropped,
          cues: this.feedback.log.slice(-6),
          haptic: this.haptics.last,
        }),
      };
      this.perf = new PerfOverlay(() => ({
        state: `${this.fsm.state}/${this.phase}`,
        voices: this.audio.activeVoices,
        cue: this.feedback.log.at(-1) ?? '-',
        haptic: this.haptics.last ?? '-',
        levels: this.r.worldInner.childElementCount,
        dpr: this.r.dpr,
        paused: this.paused ? 'yes' : 'no',
        pity: this.pity,
        attempt: this.streak.attemptCount,
        ...(this.lm.inst?.debug?.() ?? {}),
      }));
    }
    setInterval(() => (this.menuMood = pick<Mood>(['neutral', 'smug', 'nervous', 'happy', 'focus'])), 1800);

    // Dev shortcuts: ?all unlocks every level, ?level=2 jumps straight into level 2, ?fx=off disables effects.
    // the hash may carry a challenge too (#c=…): some chat apps strip query strings from previews
    const params = bootParams(location.search, location.hash);
    // a brand-new player (about to play the warm-up): nothing is "new" to them, remember this version now
    rememberIfNewPlayer(this.whatsNew, this.progress.data.onboarded, __APP_VERSION__);
    if (params.has('all')) this.progress.unlockAll(levelRegistry.count);
    const route = bootRoute(params, { onboarded: this.progress.data.onboarded, levelCount: levelRegistry.count });
    if (route.kind === 'level') this.fsm.go('playing', { index: route.index });
    else if (route.kind === 'daily') this.fsm.go('playing', { index: 0, mode: 'daily' });
    // a friend's challenge link (?c=BT-6-12-5-K3): straight to the challenge card, even for a new player
    else if (route.kind === 'challenge') {
      this.fsm.go('menu');
      if (!this.openChallenge(fromParams(params) ?? route.code)) toast(uiLayer, ui().chInvalid);
      // drop the challenge from the address bar (query + hash): a reload or a home-screen install shouldn't re-prompt
      // keep every other parameter exactly as written (URLSearchParams would turn ?perf into ?perf=)
      const qs = location.search.replace(/^\?/, '').split('&').filter((kv) => kv && !/^(c|challenge|t|x)(=|$)/.test(kv)).join('&');
      const hash = /(^#|&)(c|challenge)=/.test(location.hash) ? '' : location.hash;
      try {
        history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}${hash}`);
      } catch {
        /* sandboxed iframes */
      }
    }
    // COLD START: a brand-new player skips the menu entirely and is in a funny situation within a second
    else if (route.kind === 'hook') this.fsm.go('playing', { index: 0, mode: 'hook' });
    else {
      this.fsm.go('menu');
      const fake = Number(params.get('away')); // dev: ?away=72 → pretend 72 h away
      this.maybeWelcome(fake > 0 ? fake * 3600e3 : this.metrics.awayMs, Date.now(), fake > 0);
    }
    this.metrics.onReturn = (ms) => this.fsm.state === 'menu' && this.maybeWelcome(ms);
    if (params.has('stats')) this.devStats.show();
    if (params.has('locker') || params.has('hall')) this.fsm.go('locker', { tab: params.has('hall') ? 'hall' : 'locker' });

    requestAnimationFrame(this.frame);
  }

  // ------------------------------------------------------------------ states

  /** Shared setup for menu-like states: tear down any running level. */
  private enterMenuLike(show: () => void) {
    this.transitions.cancel();
    this.nextTransition = null;
    this.closeAttempt();
    this.clearTimers();
    this.audio.newScene();
    this.haptics.cancel();
    this.lm.stop();
    this.hud.hide();
    this.dailyCard.close();
    this.challengeCard.close();
    this.welcomeCard.close();
    closeShareSheet();
    this.setMutators(null);
    this.mode = 'normal';
    this.resetFx();
    this.effects = resolveEffects();
    this.troll.configure(this.effects.trollUI);
    show();
    // a new test build waiting: right after launch it is applied here (safe screen), later the menu offers it
    updater.maybeApply('enter');
  }

  private showLevelSelect() {
    const lang = getLang();
    const defs = levelRegistry.list();
    const p = this.progress;
    const cards = levelCards(
      defs.map((d) => ({ id: d.id, mechanic: d.mechanic, title: d.strings[lang].title })),
      { isCleared: (id) => p.isCleared(id), isUnlocked: (i) => p.isUnlocked(i), fails: (id) => p.fails(id), best: (id) => p.data.best[id] },
      this.testUnlockAll,
    );
    // the level that has humiliated the player the most
    const worst = cards.reduce<(typeof cards)[number] | null>((w, c) => (c.fails > (w?.fails ?? 0) ? c : w), null);
    this.select.show(cards, {
      totalFails: p.totalFails,
      unluckiest: worst?.title ?? null,
      titles: titleSummary(this.titles.unlocked, this.titles.active),
      testMode: this.testMode,
      unlockedAll: this.testUnlockAll,
      daily: (() => {
        const st = this.daily.status(today());
        return { streak: st.streak, done: st.cleared, broken: st.broken };
      })(),
    });
  }

  /** Build the "pha xử lý đi vào lòng đất" report for a level. */
  private report(index: number, time?: number): LevelReport {
    const def = levelRegistry.at(index)!;
    const lang = getLang();
    const fails = this.progress.fails(def.id);
    const title = def.strings[lang].title;
    const spec: ChallengeSpec = { lvl: levelNumber(def.id), fails, target: suggestTarget(fails) };
    const msg = this.challengeMsg(spec, title, index + 1, this.progress.data.painful[def.id]?.ex);
    return {
      index,
      id: def.id,
      title,
      mechanic: def.mechanic,
      cleared: this.progress.isCleared(def.id),
      time,
      best: this.progress.data.best[def.id],
      fails,
      nearMisses: this.progress.data.near[def.id] ?? 0,
      nho: nhoLevel(fails),
      bao: baoLevel(fails),
      moments: this.moments.levelId === def.id ? this.moments.lines(3) : [],
      challenge: { code: msg.code, target: spec.target, text: msg.text, link: msg.link },
      painful: painfulFor(this.progress.data.painful[def.id]?.ex, lang, this.dex),
    };
  }

  private enterPlaying(index: number, quick: boolean, relayout = false, mode: PlayMode = 'normal') {
    this.mode = mode;
    closeShareSheet();
    // the play screen stays clean: no leftover toast (unlocks, "copied!") from the card before
    for (const t of this.uiLayer.querySelectorAll('.toast')) t.remove();
    if (mode === 'daily') {
      this.plan = planFor(today(), levelRegistry.count);
      index = this.plan.levelIndex;
    }
    const ch = mode === 'challenge' ? this.challenge : null;
    if (mode === 'challenge') {
      const i = ch ? this.challengeIndex(ch) : -1;
      if (i < 0) {
        this.fsm.go('menu');
        return;
      }
      index = i;
    }
    const def = mode === 'hook' ? (hookLevel as unknown as LevelDef) : mode === 'bonus' ? BONUS_LEVELS[this.bonusIdx] : levelRegistry.at(index)!;
    this.def = def;
    this.idx = index;
    // a clean slate: no sound tails, pending timers or vibration from the previous attempt
    this.clearTimers();
    this.audio.newScene();
    this.haptics.cancel();
    this.needsRelayout = false;
    this.resetFx();
    this.input.reset();
    this.ending = null;
    this.timerPoked = false;
    // daily challenge: the troll rule of the day (speed / time / mirror / dim)
    const rule = mode === 'daily' && this.plan ? MUTATOR_FX[this.plan.mutator] : null;
    this.setMutators(rule);
    const timeLimit = def.timeLimit * (rule?.time ?? 1);
    this.timer.reset(timeLimit);
    this.effects = resolveEffects(def.effects);
    this.troll.configure(this.effects.trollUI);
    // a challenge attempt is spent the moment the level starts (quitting doesn't refund it)
    if (ch && !relayout) {
      ch.attempts++;
      ChallengeStore.save(ch);
    }
    const fails =
      mode === 'hook' ? this.hookFails
      : mode === 'daily' ? this.daily.status(today()).bao
      : ch ? ch.attempts - 1
      : this.progress.fails(def.id);
    // streak + pity: decides the silent mercy for THIS attempt (see levels/balance.ts).
    // A relayout restart keeps the same attempt: no extra "attempt #", same pity.
    this.attemptOpen = true;
    if (!relayout) {
      this.attemptTaps = 0;
      this.attemptViaRetry = this.viaRetry;
    }
    this.viaRetry = false;
    if (!relayout) {
      if (mode === 'normal') {
        this.streak.begin(def.id);
        this.pity = this.streak.pity(fails);
      } else {
        // daily = no mercy at all (one step HARDER); challenge = fair, the same level for everyone;
        // the warm-up is tuned by hand
        this.pity = mode === 'daily' ? -1 : 0;
      }
      if (mode === 'normal' || mode === 'challenge') this.moments.begin(ch ? `ch:${def.id}` : def.id, ch?.attempts);
    }
    this.lm.start(def, fails, this.pity, {
      win: (focus) => this.onLevelWin(focus),
      lose: (reason) => this.onLevelLose(reason),
    }, timeLimit);
    const s = def.strings[getLang()];
    const u = ui();
    const label =
      mode === 'hook' ? u.hookLabel
      : mode === 'daily' ? u.dailyLabel
      : mode === 'bonus' ? u.bonusLabel
      : ch ? fmt(ch.attempts <= ch.target ? u.chLabel : u.chOver, { a: ch.attempts, t: ch.target })
      : fmt(u.level, { n: index + 1 });
    const instruction = mode === 'daily' && this.plan ? `${u.mutatorNames[this.plan.mutator]} · ${s.instruction}` : s.instruction;
    this.hud.show(label, s.title, instruction, quick);
    this.hud.setSkip(mode === 'hook' ? ui().hookSkip : null);
    this.phase = 'intro';
    this.introQuick = quick;
    this.introTotal = this.phaseT = introSeconds(instruction, quick);
    if (mode === 'normal' && fails >= 3 && Math.random() < 0.5) this.troll.poke('exit', 1.8);
    // a title banner still showing (fast "Thử lại ngay"): it shrinks to one line and leaves, the level stays clear
    this.titleBanner.shrink();
    // after audio.newScene() above, so the transition's whoosh is not cut; a relayout keeps the same attempt: no transition
    const pending = this.nextTransition;
    this.nextTransition = null;
    if (!relayout) this.playEnterTransition(quick, mode, index, pending);
  }

  /** quick → instant_retry (snaps onto the finger) · Next → level_clear · otherwise enter_level with a short label. */
  private playEnterTransition(quick: boolean, mode: PlayMode, index: number, pending: 'level_clear' | null) {
    if (quick) {
      this.transitions.play('instant_retry', { x: this.lastTap.x, y: this.lastTap.y });
      return;
    }
    const u = ui();
    const id = this.def.id;
    const n = index + 1;
    const variant: TransitionVariant =
      mode === 'hook' ? 'hook'
      : mode === 'daily' ? 'daily'
      : mode === 'challenge' ? 'challenge'
      : mode === 'bonus' ? 'bonus'
      : /finale/.test(id) ? 'finale'
      : /boss/.test(id) ? 'boss'
      : 'normal';
    const label =
      variant === 'hook' ? u.hookLabel
      : variant === 'daily' ? u.dailyLabel
      : variant === 'challenge' ? u.trChallenge
      : variant === 'bonus' ? u.bonusLabel
      : variant === 'boss' ? fmt(u.trBoss, { n })
      : variant === 'finale' ? u.trFinale
      : fmt(u.level, { n });
    // the boss / finale keep their heavier entrance even when reached with "Next"
    if (pending === 'level_clear' && variant !== 'boss' && variant !== 'finale') this.transitions.play('level_clear', { label: `✨ ${label} ▶`, variant });
    else this.transitions.play('enter_level', { label, variant });
  }

  private updatePlaying(realDt: number, dt: number) {
    switch (this.phase) {
      case 'intro':
        this.phaseT -= realDt;
        if (this.phaseT <= 0) {
          this.phase = 'live';
          this.lm.active = true;
          this.timer.start();
          this.hud.hideBanner();
          if (this.restartRequestedAt && import.meta.env.DEV) {
            console.debug(`[restart] tap → playable in ${Math.round(performance.now() - this.restartRequestedAt)} ms`);
          }
          this.restartRequestedAt = 0;
        }
        break;
      case 'live': {
        this.timer.tick(dt);
        this.lm.update(dt);
        const pressure = this.timer.fraction < 0.25;
        this.troll.setTension(pressure);
        if (pressure && !this.timerPoked) {
          this.timerPoked = true;
          this.troll.poke('timer', 1.4);
        }
        if (this.phase === 'live' && this.timer.expired) this.lm.timeout();
        break;
      }
      case 'ending':
        // the level keeps animating (in slow-mo during a near-miss moment) before the overlay
        this.lm.update(dt);
        if (this.director.running) {
          if (this.director.update(realDt)) this.finishEnding();
        } else {
          this.phaseT -= realDt;
          if (this.phaseT <= 0) this.finishEnding();
        }
        break;
    }
  }

  private onLevelLose(reason: FailReason) {
    if (this.phase !== 'live') return;
    if (this.mode === 'bonus') return this.endBonus(false);
    const id = this.def.id;
    const closeness = reason.closeness ?? 0;
    // near (slow-mo) + nearHook ("Gỡ gạc ngay"): one pure rule, unit-tested in tests/levels-gameplay.test.ts
    const { near, nearHook } = judgeLoss({
      closeness,
      timedOut: this.lm.timedOut,
      remaining: this.timer.remaining,
      limit: this.timer.limit,
      cfg: this.effects.nearMiss,
    });
    let fails: number;
    if (this.mode === 'normal') {
      fails = this.progress.recordFail(id);
      if (near) this.progress.recordNear(id);
      this.streak.fail(near);
      this.titles.recordStreak(this.streak.failCount);
    } else if (this.mode === 'hook') {
      fails = ++this.hookFails;
    } else if (this.mode === 'challenge' && this.challenge) {
      const ch = this.challenge;
      fails = ch.attempts;
      if (ch.result === null && ch.attempts >= ch.target) {
        ch.result = 'lost';
        ChallengeStore.save(ch);
      }
    } else {
      fails = this.daily.recordFail(this.dayKey(), near);
    }
    // "độ nhọ hôm nay": every finished attempt of the day (all modes but the warm-up)
    if (this.mode !== 'hook') this.daily.recordPlay(this.dayKey(), { won: false, near, trap: FOOLED_TAG.test(reason.tag), tag: reason.tag });
    if (this.mode === 'normal' || this.mode === 'challenge') this.moments.fail(reason.tag, this.timer.elapsed, closeness);
    if (this.mode !== 'hook') {
      // "silly failure achievements" for the locker
      const t = this.timer.elapsed;
      this.reward(this.locker.bump({
        fails: 1,
        near: near ? 1 : 0,
        fast: t < 0.6 ? 1 : 0,
        lastSecond: !this.lm.timedOut && this.timer.remaining < 0.5 ? 1 : 0,
        spam: this.attemptTaps >= 15 ? 1 : 0,
        fooled: FOOLED_TAG.test(reason.tag) ? 1 : 0,
      }));
    }
    if (this.attemptOpen) this.metrics.record(this.metricsId(), 'fail', this.timer.elapsed, reason.tag, near);
    this.attemptOpen = false;
    this.beginEnding({ kind: 'fail', payload: { reason, near, fails, nearHook } });
    // fell for a fake / decoy → a "giggle" pattern; so close → the long near-miss buzz
    this.feedback.loss(reason.tag, near, FOOLED_TAG.test(reason.tag));
    if (near) {
      this.transitions.play('near_miss_shock');
      this.director.play('fail', reason.focus ?? { x: this.r.W / 2, y: this.r.H / 2 }, this.effects.nearMiss);
    } else {
      this.fx.shake(6, 0.25);
      // the warm-up keeps its whole loop under 10 s: a short dazed beat (~0.35 s), then the excuse
      this.phaseT = this.mode === 'hook' ? HOOK_END_BEAT : END_BEAT;
    }
  }

  private onLevelWin(focus?: Vec) {
    if (this.phase !== 'live') return;
    if (this.mode === 'bonus') return this.endBonus(true, focus);
    const def = this.def;
    const time = this.timer.elapsed;
    let newBest = false;
    let daily: StatePayloads['win']['daily'];
    const add: Partial<LockerStats> = { wins: this.mode === 'hook' ? 0 : 1 };
    this.beat = null;
    this.giftItem = null;
    if (this.mode === 'normal') {
      const failsBefore = this.progress.fails(def.id);
      const firstClear = !this.progress.isCleared(def.id);
      if (firstClear && failsBefore >= 8) add.stubborn = 1;
      if (firstClear && this.hall.recordStubborn(failsBefore, def.id)) this.rewardRecord('stubborn');
      // the grand finale gives its title: the 🏆 accessory in the locker. By id, not "the last level":
      // the extra pack (41–45) comes AFTER the finale and must not steal it
      if (def.id === FINALE_LEVEL) add.finale = 1;
      newBest = this.progress.recordWin(def.id, this.idx, time, levelRegistry.count);
      this.winStreak = { attempts: Math.max(1, this.streak.attemptCount), near: this.streak.nearMissCount };
      this.streak.win();
      // "Nhịp bất ngờ": every 2–3 levels, something new between this level and the next
      if (firstClear) this.beat = this.rhythm.take(this.idx + 1);
      if (this.beat?.kind === 'gift') this.giftItem = this.locker.bump({ gifts: 1 })[0] ?? null;
    } else if (this.mode === 'hook') {
      this.progress.setOnboarded();
    } else if (this.mode === 'challenge' && this.challenge) {
      // a win after running out of tries still counts as cleared… just "late"
      if (this.challenge.result === null) this.challenge.result = 'won';
      ChallengeStore.save(this.challenge);
    } else {
      daily = this.daily.recordWin(this.dayKey(), time);
    }
    if (this.mode !== 'hook') this.daily.recordPlay(this.dayKey(), { won: true });
    if (this.mode === 'daily' || this.mode === 'challenge') add.special = 1;
    this.reward(this.locker.bump(add));
    if (this.mode !== 'hook') {
      if (this.attemptViaRetry) this.titles.recordRetryWin();
      this.checkTitles();
    }
    if (this.mode === 'normal' || this.mode === 'challenge') this.moments.win(time);
    if (this.attemptOpen) this.metrics.record(this.metricsId(), 'win', time);
    this.attemptOpen = false;
    this.beginEnding({ kind: 'win', payload: { time, newBest, daily } });
    const at = focus ?? { x: this.r.W / 2, y: this.r.H / 2 };
    this.feedback.win(); // win_level (silent if the level just played its own fanfare: no doubled jingle)
    this.fx.confetti(at.x, at.y);
    const nm = this.effects.nearMiss;
    const clutch = nm.enabled && nm.clutchWin && !def.surviveToWin && this.timer.fraction < nm.clutchFrac;
    if (clutch) this.director.play('clutch', at, nm);
    else this.phaseT = END_WIN;
  }

  private beginEnding(e: Ending) {
    this.ending = e;
    this.phase = 'ending';
    this.lm.active = false;
    this.timer.stop();
    this.troll.setTension(false);
  }

  private finishEnding() {
    const e = this.ending;
    if (!e) return;
    this.ending = null;
    this.director.cancel();
    if (e.kind === 'win') this.fsm.go('win', e.payload);
    else this.fsm.go('fail_excuse', e.payload);
  }

  private enterFail(p: StatePayloads['fail_excuse']) {
    const def = this.def;
    const u = ui();
    const tier = tierFor(p.fails);
    const closeness = p.reason.closeness ?? 0;
    // the level's id + mechanic pick the multi_phase_boss / timing_rhythm excuse groups
    const excuse = this.excuses.pick(p.reason.tag, p.fails, p.near, (e) => this.dex.has(e), { id: def.id, mechanic: def.mechanic });
    const { isNew, entry } = this.dex.record(excuse, closeness, def.id);
    if (this.mode !== 'hook') {
      if (isNew) this.reward(this.locker.check()); // "find N excuses" unlocks
      const broke = this.hall.recordFail({
        levelId: def.id,
        mode: this.mode === 'daily' ? 'daily' : this.mode === 'challenge' ? 'challenge' : 'normal',
        tag: p.reason.tag,
        elapsed: this.timer.elapsed,
        remaining: this.lm.timedOut ? Infinity : this.timer.remaining,
        closeness,
        taps: this.attemptTaps,
        streak: this.mode === 'normal' ? this.streak.failCount : 0,
        ex: excuseId(excuse),
      });
      for (const cat of broke) this.rewardRecord(cat);
      this.checkTitles();
    }
    const failFx = this.mode === 'hook' ? null : this.locker.equipped('fail');
    const faceMood = this.mode === 'hook' ? null : this.locker.equipped('face').mood;
    const kidPity = this.mode === 'normal' ? this.pityLine(def.pity?.[getLang()]) : null;
    // the level's progressive hint (3 / 6 / 10 fails, bosses 2 / 4 / 7): it shares the pity box (the card keeps at most
    // 2 extra blocks), the kid's pity title on top when there is one
    const hint = this.mode === 'normal' ? hintFor(def.strings[getLang()].hints, p.fails, hintThresholds(def.id)) : null;
    // (one 💡 only: in the title when it is "💡 Gợi ý nhỏ", in front of the clue under the kid's pity title)
    // the daily: no hint, no mercy, a teasing line in that box instead ({fails} = today's daily losses)
    const dailyTease = this.mode === 'daily' ? { title: u.dailyToday, line: this.dailyLines.tease({ fails: p.fails, streak: this.daily.status(this.dayKey()).streak }) } : null;
    const pity = hint ? (kidPity ? { title: kidPity.title, line: `💡 ${hint}`, hint: true } : { title: u.hintTitle, line: hint, hint: true }) : kidPity ?? dailyTease;
    const pityShown = !!kidPity;
    if (this.mode === 'normal') this.progress.recordPainful(def.id, excuseId(excuse), painScore(excuse, closeness, p.near));
    if (this.mode !== 'hook') this.daily.recordExcuse(this.dayKey(), excuseId(excuse), painScore(excuse, closeness, p.near));
    if (this.mode === 'normal' || this.mode === 'challenge') {
      if (this.mode === 'normal') this.moments.pity(this.streak.pity(this.progress.fails(def.id)));
      this.moments.excuse(excuse[getLang()], excuse.tier === 3 || excuse.tier === 'close');
    }
    this.excuseShownAt = performance.now();
    const ch = this.mode === 'challenge' ? this.challenge : null;
    // calm card: at most 2 extra blocks (near-miss hook / pity / extra row), priority in that order
    const extra = this.failExtra(p.fails, !!pity || p.nearHook !== null);
    const failSummary =
      this.mode === 'hook'
        ? null
        : this.summary(false, p.near, {
            excuse: excuse[getLang()],
            attempts: this.mode === 'normal' ? this.streak.attemptCount : p.fails,
            nearMisses: this.mode === 'normal' ? this.streak.nearMissCount : p.near ? 1 : 0,
            fails: p.fails,
          });
    this.excuseUI.show(
      {
        title: p.near ? u.nearTitle : pick(u.failTitles),
        excuse: excuse[getLang()],
        pity,
        streakLine: this.mode === 'normal' ? fmt(u.streakLine, { a: this.streak.attemptCount, n: this.streak.nearMissCount }) : '',
        failLine:
          this.mode === 'hook' ? u.hookFailLine
          : this.mode === 'daily' ? fmt(u.dailyBao, { n: p.fails })
          : ch ? (ch.attempts < ch.target ? (ch.target - ch.attempts === 1 ? u.chLast : fmt(u.chLeft, { n: ch.target - ch.attempts })) : '')
          : fmt(u.failCount, { n: p.fails }),
        extra,
        badge: this.mode === 'hook' ? null : this.titleBadge(),
        summary: failSummary,
        onShare: failSummary ? () => summaryShareFlow(this.uiLayer, buildSharePayload(failSummary)) : null,
        shareLabel: failSummary?.challenge ? { text: u.friendChallenge, aria: u.friendChallengeAria } : null,
        nearHook: p.nearHook !== null ? { line: pick(u.nearHookLines), pct: p.nearHook } : null,
        near: p.near,
        mood: faceMood ?? (p.near ? 'dazed' : tier === 1 ? 'nervous' : tier === 2 ? 'smug' : 'cry'),
        stamp: failFx?.stamp?.[getLang()] ?? null,
        silliness: ExcuseDex.silliness(excuse),
        frustration: ExcuseDex.frustration(excuse, entry),
        dexBadge: isNew ? fmt(u.dexNew, { n: this.dex.found, total: this.dex.total }) : null,
      },
      () => this.restart(),
      () => this.exitLevel(),
    );
    // one voice at a time: when the kid is already giving a pity line, the Retry button stays quiet
    if (this.mode === 'normal' && p.fails >= 4 && !pityShown && !p.nearHook && !extra && Math.random() < 0.5) this.troll.poke('retry', 1.6);
    // sarcastic jingle once the kid starts making excuses in earnest
    // the equipped fail reaction replaces the default jingle
    const fxSound = failFx?.sfx;
    if (fxSound) this.later(380, () => this.audio.play(fxSound));
    else if (tier >= 2 && !p.near) this.later(380, () => this.audio.play('taunt'));
    this.flushRewards();
  }

  private enterWin(p: StatePayloads['win']) {
    const u = ui();
    const winFx = this.mode === 'hook' ? null : this.locker.equipped('win');
    const stamp = winFx?.stamp?.[getLang()] ?? null;
    const winSound = winFx?.sfx;
    if (winSound) this.later(250, () => this.audio.play(winSound));
    this.later(150, () => this.flushRewards());
    if (this.mode === 'hook') {
      this.winUI.showSpecial(
        { title: u.hookWinTitle, lines: [u.hookWin1, u.hookWin2], primary: u.hookNext },
        () => this.fsm.state === 'win' && this.fsm.go('playing', { index: 0 }),
        () => this.fsm.go('menu'),
      );
      return;
    }
    if (this.mode === 'daily' && this.plan) {
      const st = this.daily.status(this.plan.date);
      const d = p.daily;
      const lvl = this.def.strings[getLang()].title;
      const [, m, dd] = this.plan.date.split('-');
      this.winUI.showSpecial(
        {
          title: u.dailyWinTitle,
          stamp,
          lines: [
            this.dailyLines.victory({ streak: st.streak, fails: st.bao }),
            fmt(u.dailyWinStreak, { n: st.streak }),
            fmt(u.dailyWinBao, { n: st.bao }),
            fmt(u.duRankLine, { r: u.unluckRanks[unluckRank(st.day)] }),
            ...(d && !d.firstToday ? [u.dailyWinAgain] : []),
          ],
          badge: d?.newBadge != null ? fmt(u.dailyNewBadge, { b: u.dailyBadges[d.newBadge] }) : null,
          primary: u.menuBtn,
          secondary: u.selectLevel,
          share: fmt(u.dailyShareText, { d: getLang() === 'vi' ? `${dd}/${m}` : `${m}/${dd}`, lvl, mut: u.mutatorNames[this.plan.mutator], n: st.bao, s: st.streak }) + `\n${u.hashtag}`,
        },
        () => this.fsm.state === 'win' && this.fsm.go('menu'),
        () => this.fsm.go('level_select'),
      );
      return;
    }
    if (this.mode === 'challenge' && this.challenge) {
      const ch = this.challenge;
      const won = ch.result === 'won';
      const lvl = this.def.strings[getLang()].title;
      const myFails = ch.attempts - 1;
      // the counter-challenge: my own result becomes the bar for the next friend
      const back = { lvl: ch.lvl, fails: myFails, target: suggestTarget(myFails) };
      const msg = this.challengeMsg(back, lvl, this.idx + 1);
      // the verdict by FAILS: fewer than the challenger → "Vượt Mặt Báo Thủ", else "same club"
      const who = this.challengerTitle(sanitizeExtras(ch).title) ?? u.chWho;
      const settled = this.dares.settle({ won: true, receiverFails: myFails, challengerFails: ch.fails, attempts: ch.attempts, target: ch.target, who });
      const verdict = settled.outcome;
      const brag = won ? `${fmt(u.chWinText, { lvl, n: this.idx + 1, a: ch.attempts, t: ch.target, t2: back.target })}\n` : '';
      this.winUI.showSpecial(
        {
          title: won ? u.chWinTitle : u.chWinLate,
          stamp,
          mood: won ? 'happy' : 'smug',
          lines: [
            fmt(u.chWinLine, { a: ch.attempts, t: ch.target }),
            fmt(u.chWinVs, { f: ch.fails, x: myFails }),
            settled.line ?? u.chSameClub,
            ...this.moments.lines(3).slice(-1),
          ],
          badge: verdict === 'outplayed' ? u.chOutplayed : null,
          primary: u.menuBtn,
          secondary: u.selectLevel,
          share: verdict === 'outplayed' ? `${brag}${this.momentsBlock(`ch:${this.def.id}`)}${msg.text}` : `${fmt(u.chSameClubText, { lvl, n: this.idx + 1, x: myFails })}\n${settled.line ? `${settled.line}\n` : ''}${msg.text}`,
          shareLabel: verdict === 'outplayed' ? u.chWinShare : u.chSameClubBtn,
        },
        () => this.fsm.state === 'win' && this.fsm.go('menu'),
        () => this.fsm.go('level_select'),
      );
      return;
    }
    if (this.mode === 'bonus') {
      const ok = this.bonusOk;
      this.winUI.showSpecial(
        {
          title: ok ? u.bonusWinTitle : u.bonusMissTitle,
          mood: ok ? 'happy' : 'smug',
          lines: [ok ? u.bonusWin1 : u.bonusMiss1, u.bonusLine2],
          primary: fmt(u.bonusContinue, { n: this.idx + 1 }),
          secondary: u.selectLevel,
        },
        () => {
          if (this.fsm.state !== 'win') return;
          this.nextTransition = 'level_clear';
          this.fsm.go('playing', { index: this.idx });
        },
        () => this.fsm.go('level_select'),
      );
      return;
    }
    const last = this.idx >= levelRegistry.count - 1;
    const beat = this.beat;
    const lang = getLang();
    const nextTitle = levelRegistry.at(this.idx + 1)?.strings[lang].title ?? '';
    const teaser =
      beat?.kind === 'teaser' && nextTitle ? fmt(pick(u.teaserLines), { t: nextTitle })
      : beat?.kind === 'bonus' ? u.bonusTeaser
      : beat?.kind === 'finale' ? this.finaleLine()
      : null;
    const report = this.report(this.idx, p.time);
    const winSummary = this.summary(true, false, {
      excuse: report.painful?.text ?? null,
      attempts: this.winStreak.attempts,
      nearMisses: this.winStreak.near,
      fails: report.fails,
      time: p.time,
    });
    const badges = [p.newBest ? `⭐ ${u.newBest}` : null, this.giftItem ? fmt(u.giftBadge, { item: `${this.giftItem.emoji} ${this.giftItem.name[lang]}` }) : null].filter(Boolean);
    this.winUI.show(
      {
        title: pick(u.winTitles),
        stamp,
        badge: badges.length ? badges.join(' · ') : null,
        last,
        teaser,
        nextLabel: beat?.kind === 'bonus' && !last ? u.bonusNext : undefined,
        report,
        summary: winSummary,
        onShare: () => summaryShareFlow(this.uiLayer, buildSharePayload(winSummary)),
        onReplay: () => {
          if (this.fsm.state !== 'win') return;
          this.fsm.go('playing', { index: this.idx, quick: true });
        },
      },
      () => {
        if (this.fsm.state !== 'win') return; // spam-proof
        this.nextTransition = 'level_clear';
        if (beat?.kind === 'bonus' && beat.bonus !== undefined) {
          // the surprise round sits between this level and the next one
          this.bonusIdx = beat.bonus;
          this.beat = null;
          this.fsm.go('playing', { index: this.idx + 1, mode: 'bonus' });
        } else {
          this.fsm.go('playing', { index: this.idx + 1 });
        }
      },
      () => this.fsm.go('level_select'),
    );
  }

  /** Bonus rounds always end on a friendly card (no fail count, no excuse). */
  private endBonus(ok: boolean, focus?: Vec) {
    this.bonusOk = ok;
    if (ok) {
      this.reward(this.locker.bump({ bonus: 1 }));
      this.checkTitles();
    }
    if (this.attemptOpen) this.metrics.record('bonus', ok ? 'win' : 'fail', this.timer.elapsed, ok ? undefined : 'bonus.timeout');
    this.attemptOpen = false;
    this.beginEnding({ kind: 'win', payload: { time: this.timer.elapsed, newBest: false } });
    const at = focus ?? { x: this.r.W / 2, y: this.r.H / 2 };
    this.audio.play(ok ? 'clear' : 'almost');
    if (ok) this.fx.confetti(at.x, at.y);
    this.phaseT = END_WIN;
  }

  /**
   * "Chào mừng quay lại" (systems/WelcomeBack.ts decides): once per session, never twice within 4 h, only on a
   * quiet menu. The big button = today's Daily Troll Challenge if not done, else the unfinished level, else
   * the level select. `?away=72` (dev) pretends 72 h away and ignores the "recently shown" guard.
   */
  /** once per version, for players who played an older one: a 3-line toast at the top (never over the buttons) */
  private maybeWhatsNew() {
    // a card is up: try again next time the menu opens (nothing is marked as seen)
    if (this.fsm.state !== 'menu' || this.challengeCard.open || this.dailyCard.open || this.welcomeCard.open) return;
    const d = decideWhatsNew({ current: __APP_VERSION__, seen: this.whatsNew.seen, onboarded: this.progress.data.onboarded });
    if (d.markSeen) this.whatsNew.markSeen(__APP_VERSION__);
    if (d.show && d.note) toast(this.uiLayer, d.note.text[getLang()].join('\n'), 5200, 'whats-new');
  }

  private maybeWelcome(awayMs: number | null, nowMs = Date.now(), dev = false) {
    if (this.fsm.state !== 'menu' || this.challengeCard.open || this.dailyCard.open || this.welcomeCard.open) return;
    const d = evaluateWelcome({
      nowMs,
      lastSeenAt: awayMs === null ? null : nowMs - awayMs,
      onboarded: this.progress.data.onboarded,
      shownThisSession: this.welcomed,
      lastShownAt: dev ? 0 : this.welcomeStore.lastShownAt,
    });
    if (!d.show) return;
    this.welcomed = true;
    this.welcomeStore.markShown(nowMs);
    const u = ui();
    const lang = getLang();
    const ap = awayParts(d.awayMs);
    const away = fmt(u.wbAway, { t: fmt(ap.unit === 'hours' ? u.wbHours : u.wbDays, { n: ap.n }) });

    const date = today();
    const st = this.daily.status(date);
    const dv: DailyView = { cleared: st.cleared, streak: st.streak, alive: st.alive, broken: st.broken, lostStreak: st.broken ? this.daily.streakState.currentStreak : 0 };
    const mood = streakMood(dv);
    const ids = levelRegistry.ids();
    const next = this.progress.nextIndex(ids);
    const resume = { index: this.progress.isCleared(ids[next]) ? null : next, fails: this.progress.fails(ids[next]) };
    const action = welcomeAction(dv, resume);
    const title = this.titles.active?.name[lang] ?? null;
    const line = pickWelcomeLine(d.tier, { mood, streak: st.streak, lostStreak: dv.lostStreak, title }, u.wbLines).text;
    const context =
      mood === 'pending' ? fmt(u.wbCtxPending, { n: st.streak, m: st.streak + 1 })
      : mood === 'broken' ? fmt(u.wbCtxBroken, { n: dv.lostStreak })
      : mood === 'done' ? fmt(u.wbCtxDone, { n: st.streak })
      : u.wbCtxNone;

    let goal: { title: string; sub: string };
    let primary: string;
    let go: () => void;
    if (action.kind === 'daily') {
      const plan = planFor(date, levelRegistry.count);
      const def = levelRegistry.at(plan.levelIndex)!;
      goal = { title: fmt(u.wbGoalDaily, { lvl: `${def.strings[lang].title} ${u.mutatorNames[plan.mutator]}` }), sub: u.mutatorDesc[plan.mutator] };
      primary = u.wbBtnDaily;
      go = () => this.fsm.go('playing', { index: plan.levelIndex, mode: 'daily' });
    } else if (action.kind === 'resume') {
      const i = action.index;
      goal = { title: fmt(u.wbGoalNext, { n: i + 1, lvl: levelRegistry.at(i)!.strings[lang].title }), sub: fmt(u.wbResumeSub, { f: this.progress.fails(ids[i]) }) };
      primary = u.wbBtnResume;
      go = () => this.fsm.go('playing', { index: i });
    } else {
      goal = { title: u.selectLevel, sub: u.wbSelectSub };
      primary = u.wbBtnSelect;
      go = () => this.fsm.go('level_select');
    }
    this.metrics.welcome('shown');
    this.welcomeCard.show(
      { tier: d.tier, line, away, goal, context, primary, selectLink: action.kind !== 'select' },
      {
        primary: () => {
          this.metrics.welcome('played');
          this.metrics.touch();
          if (this.fsm.state === 'menu') go();
        },
        select: () => {
          this.metrics.touch();
          if (this.fsm.state === 'menu') this.fsm.go('level_select');
        },
        skip: () => this.metrics.touch(),
      },
    );
  }

  /**
   * The optional extra row on the excuse card:
   *   normal: lifetime fails just crossed a "báo thủ" rank (5 / 10 / 20 / 35) → "see your troll card"
   *   challenge: the last try was just lost → "confess to your friend"
   */
  private failExtra(fails: number, busy: boolean): ExcuseInfo['extra'] {
    const u = ui();
    const lang = getLang();
    const ch = this.challenge;
    if (this.mode === 'challenge' && ch) {
      // "Cùng một hội Báo Thủ": shown on the loss that makes it so (as many fails as the challenger, or out of tries)
      const now = challengeOutcome({ won: false, receiverFails: ch.attempts, challengerFails: ch.fails, attempts: ch.attempts, target: ch.target });
      const before = challengeOutcome({ won: false, receiverFails: ch.attempts - 1, challengerFails: ch.fails, attempts: ch.attempts - 1, target: ch.target });
      if (now === 'same_club' && before !== 'same_club') {
        const title = this.def.strings[lang].title;
        const mine = { lvl: ch.lvl, fails: ch.attempts, target: suggestTarget(ch.attempts) };
        const msg = this.challengeMsg(mine, title, this.idx + 1);

        // both_failed_tie: exact tie / more fails / out of tries (FriendChallengeController picks the variant)
        const tie = this.dares.settle({ won: false, receiverFails: ch.attempts, challengerFails: ch.fails, attempts: ch.attempts, target: ch.target });
        const line = tie.line ?? u.chSameClub;
        const text = `${fmt(u.chSameClubText, { lvl: title, n: this.idx + 1, x: ch.attempts })}\n${line}\n${this.momentsBlock(`ch:${this.def.id}`)}${msg.text}`;
        return { line, button: u.chSameClubBtn, onButton: () => shareTextFlow(this.uiLayer, text) };
      }
    }
    if (this.mode === 'normal' && (BAO_AT as readonly number[]).includes(fails) && fails >= 5) {
      if (busy) {
        // the card already has a pity line / near-miss hook: just a toast, the card stays readable
        this.pendingRewards.unshift(fmt(u.baoUp, { t: u.baoTitles[baoLevel(fails)] }));
        return null;
      }
      return {
        line: fmt(u.baoUp, { t: u.baoTitles[baoLevel(fails)] }),
        button: u.baoView,
        onButton: () => this.excuseUI.openModal(buildReportCard(this.report(this.idx), this.uiLayer)),
      };
    }
    return null;
  }

  /** Top funny moments as text lines for a share message ('' when there are none). */
  private momentsBlock(levelKey: string): string {
    if (this.moments.levelId !== levelKey) return '';
    const lines = this.moments.lines(3);
    return lines.length ? `${ui().momTitle}\n${lines.map((l) => `• ${l}`).join('\n')}\n` : '';
  }

  /** Re-evaluate the "Báo Thủ" titles from every store; new ones go first in the reward toasts. */
  private checkTitles() {
    const st = this.locker.data.stats;
    const before = [...this.titles.unlocked];
    const got = this.titles.update(
      collectTitleStats(this.titles, {
        locker: st,
        currentStreak: this.mode === 'normal' ? this.streak.failCount : 0,
        hallStreak: this.hall.data.records.streak?.value ?? 0,
        excusesFound: this.dex.found,
        isCleared: (id) => this.progress.isCleared(id),
        dailyBestStreak: this.daily.bestStreak,
      }),
    );
    this.titleJustUnlocked = got.length > 0;
    // one banner per step, even if several titles (a jump) or several checks happen before the card shows
    this.pendingTitle = mergeAnnouncements(this.pendingTitle, announceTitles(before, this.titles.unlocked));
  }

  /** The level summary card's data (normal / daily / challenge modes). */
  private summary(won: boolean, near: boolean, s: { excuse: string | null; attempts: number; nearMisses: number; fails: number; time?: number }): LevelSummary {
    const lang = getLang();
    const t = this.titles.active;
    // the dare: normal mode → the level's challenge code + link (the same one the troll card shares)
    const ch = this.mode === 'normal' ? this.report(this.idx).challenge : null;
    return {
      outcome: outcomeOf(won, near),
      levelNo: this.idx + 1,
      levelTitle: this.def.strings[lang].title,
      title: t ? { icon: t.icon, name: t.name[lang] } : null,
      newTitle: this.titleJustUnlocked,
      excuse: s.excuse,
      attempts: Math.max(1, s.attempts),
      nearMisses: s.nearMisses,
      fails: s.fails,
      time: s.time,
      challenge: ch ? { code: ch.code, link: ch.link ?? challengeLink(ch.code) } : null,
    };
  }

  /** "Hết 40 màn!" after the grand finale (+ the extra pack still waiting, if this build has one). */
  private finaleLine(): string {
    const u = ui();
    const n = levelRegistry.indexOf(FINALE_LEVEL) + 1 || levelRegistry.count;
    const more = levelRegistry.count - n;
    return fmt(u.finaleLine, { n }) + (more > 0 ? ` ${fmt(u.finaleMore, { m: more })}` : '');
  }

  /** "🔮 Báo Thủ Hệ Tâm Linh" (or null before the first title). */
  private titleBadge(): string | null {
    const t = this.titles.active;
    return t ? `${t.icon} ${t.name[getLang()]}` : null;
  }

  /** Queue "🎁 Unlocked: …" toasts for the next card / menu. */
  private reward(items: Item[]) {
    const u = ui();
    for (const it of items) this.pendingRewards.push(fmt(u.unlockToast, { item: `${it.emoji} ${it.name[getLang()]}` }));
  }

  private rewardRecord(cat: HallCat) {
    const u = ui();
    const msg = fmt(u.hallToast, { name: u.hallNames[cat] });
    if (!this.pendingRewards.includes(msg)) this.pendingRewards.push(msg);
  }

  /**
   * Show queued rewards as stacked toasts: at most 2 at once (the 2nd one summarizes the rest);
   * everything stays marked NEW in the locker anyway.
   */
  private flushRewards() {
    const t = this.pendingTitle;
    this.pendingTitle = null;
    if (t) {
      this.titleBanner.show(bannerText(t, getLang(), ui()));
      // a small sparkle AFTER the loss / win sounds (one voice at a time); no vibration on top of the fail buzz
      this.later(650, () => this.audio.play('sparkle'));
    }
    const all = this.pendingRewards;
    this.pendingRewards = [];
    const list = all.length > 2 ? [all[0], fmt(ui().moreRewards, { n: all.length - 1 })] : all;
    // on the excuse card: chips inside the card (a toast at the top covered its title on short phones)
    if (!cardRewards(this.uiLayer, list)) for (const m of list) toast(this.uiLayer, m, 2600);
  }

  private equip(it: Item) {
    if (!this.locker.equip(it.id)) return;
    look.hat = this.locker.hat();
    this.audio.play(it.sfx ?? 'pop');
    this.haptics.fire('tap');
  }

  /** "Chế độ thương hại hài hước": the kid's half-joking nudge once the streak hurts enough. */
  private pityLine(lines: [string, string, string] | undefined): { title: string; line: string } | null {
    const lvl = this.streak.pity(this.progress.fails(this.streak.levelId));
    if (!lvl || !lines) return null;
    return { title: ui().pityTitles[lvl - 1], line: lines[lvl - 1] };
  }

  /** "Retry now": dispose + rebuild the level synchronously, then a 0.3 s intro. */
  private restart() {
    // Spam-proof: only valid from the excuse screen. A second tap / Enter in the same instant,
    // or a tap that lands after the level already restarted, is ignored.
    if (this.fsm.state !== 'fail_excuse') return;
    this.restartRequestedAt = performance.now();
    const retryMs = this.restartRequestedAt - this.excuseShownAt;
    this.metrics.retry(this.metricsId(), retryMs);
    if (this.mode === 'normal' || this.mode === 'challenge') this.moments.retry(retryMs);
    // rage retries: counted now, announced on the NEXT card (never over gameplay)
    if (this.mode !== 'hook' && retryMs < 600) {
      this.reward(this.locker.bump({ rage: 1 }));
      if (this.hall.recordRage(retryMs, this.def.id, this.mode === 'daily' ? 'daily' : this.mode === 'challenge' ? 'challenge' : 'normal')) this.rewardRecord('rage');
    }
    this.viaRetry = true;
    this.fsm.go('playing', { index: this.idx, quick: true, mode: this.mode });
  }

  // ------------------------------------------------------------------ misc

  /** The playtest panel (5 taps on a screen title, ?stats, or the Test row): also switches Test mode on. */
  private openStats() {
    this.testMode = true;
    this.devStats.show();
  }

  /** "Reset dữ liệu test": every key of the game, memory copies too, then a clean reload (new player). */
  private wipeTestData(): number {
    const n = resetTestData();
    SafeStorage.clearMemory(GAME_PREFIX);
    window.setTimeout(() => location.reload(), 700);
    return n;
  }

  private setDebug(on: boolean, remember = true) {
    if (remember) DebugFlag.set(on);
    if (!on) {
      this.debugOverlay?.destroy();
      this.debugOverlay = null;
      return;
    }
    this.debugOverlay ??= new DebugOverlay(() => ({
      state: `${this.fsm?.state ?? '-'}/${this.phase}`,
      mode: this.mode,
      level: this.def.id,
      dpr: this.r.dpr,
      scale: this.r.scale,
      vw: this.r.W,
      vh: this.r.H,
      audio: this.audio.ctxState,
      voices: this.audio.activeVoices,
      toVirtual: (x, y) => this.r.toVirtual(x, y),
    }));
  }

  private setLanguage(l: Lang) {
    setLang(l);
    this.progress.setLang(l);
    this.showTitle();
  }

  private showTitle() {
    const engaged = Object.keys(this.progress.data.best).length >= 2 || this.progress.data.unlocked >= 3;
    this.title.show(this.audio.muted, this.haptics.enabled, this.progress.persistent, engaged ? this.install.mode() : 'none');
  }

  private toggleSound() {
    this.audio.muted = !this.audio.muted;
    this.progress.setMuted(this.audio.muted);
    this.hud.setMuted(this.audio.muted);
    this.haptics.silenced = this.audio.muted;
    if (this.audio.muted) this.haptics.cancel();
    else this.audio.play('press');
  }

  /** Levels lay themselves out from W/H at creation, so a size change mid-level restarts it (not counted as a fail). */
  private onResize() {
    this.updatePause();
    const oldH = this.r.H;
    this.r.resize(); // cheap: canvas + layers follow the viewport right away
    if (this.r.H !== oldH) this.needsRelayout = true;
    // debounce: rotating / address-bar animations fire many resize events; rebuild the level once
    clearTimeout(this.resizeT);
    this.resizeT = window.setTimeout(() => {
      if (!this.needsRelayout || this.paused) return;
      this.needsRelayout = false;
      if (this.fsm.state === 'playing' && this.phase !== 'ending') {
        this.fsm.go('playing', { index: this.idx, quick: true, relayout: true, mode: this.mode });
      }
    }, 150);
  }

  private updatePause() {
    const landscape = window.matchMedia?.(LANDSCAPE_PHONE).matches ?? false;
    const p = document.hidden || landscape;
    if (p === this.paused) return;
    this.paused = p;
    this.stage.classList.toggle('paused', p);
    if (p) {
      this.input.release(); // a finger can't stay "held" across a pause
      this.haptics.cancel();
    } else {
      this.last = 0; // first frame after resume has dt = 0
      this.acc = 0;
      if (this.needsRelayout) this.onResize();
    }
  }

  /** Player left a level mid-attempt (✕ / menu): record it as a quit. */
  private closeAttempt() {
    if (!this.attemptOpen) return;
    this.attemptOpen = false;
    // under 1 s of real play = just browsing levels, not a rage-quit
    if (this.timer.elapsed >= 1) this.metrics.record(this.metricsId(), 'quit', this.timer.elapsed);
  }

  /** PlayMetrics key: daily runs are grouped under "daily" so they don't skew the level stats. */
  private metricsId() {
    return this.mode === 'daily' || this.mode === 'challenge' || this.mode === 'bonus' ? this.mode : this.def.id;
  }

  /** "Bỏ qua ›" on the warm-up: onboarded, straight into level 1 (no menu in between). */
  private skipHook() {
    if (this.mode !== 'hook' || (this.fsm.state !== 'playing' && this.fsm.state !== 'fail_excuse')) return;
    this.progress.setOnboarded();
    this.closeAttempt();
    this.fsm.go('playing', { index: 0 });
  }

  /** ✕ / "Levels" from inside a level. Leaving the warm-up counts as onboarded. */
  private exitLevel() {
    if (this.mode === 'hook') this.progress.setOnboarded();
    // the button says '☰ Chọn màn': every mode keeps that promise (the 📅 entry is there to replay the daily);
    // only the warm-up goes to the menu (a brand-new player has nothing to choose yet)
    this.fsm.go(this.mode === 'hook' ? 'menu' : 'level_select');
  }

  /** Registry index of a challenge's level (by folder number), -1 if this build doesn't have it. */
  private challengeIndex(spec: ChallengeSpec): number {
    return levelRegistry.ids().findIndex((id) => levelNumber(id) === spec.lvl);
  }

  /**
   * A challenge code / link → the intro card. Returns false for an invalid code.
   * Re-opening the same unfinished challenge resumes it (the tries already spent stay spent).
   */
  /**
   * A challenge from a link (?c= / ?challenge= / #c=, with the optional title / excuse IDs) or from the code box
   * (a bare code, a link, or a whole pasted chat message). False = invalid / tampered / level not in this build.
   */
  private openChallenge(input: string | ChallengePayload | null): boolean {
    const p = input === null ? null : typeof input === 'string' ? parseChallengeInput(input) : input;
    const lvl = p ? resolveChallengeLevel(p, levelRegistry.ids()) : null;
    if (!p || !lvl) return false;
    const index = lvl.levelIndex;
    const code = encodeChallenge(p);
    const saved = ChallengeStore.load();
    const resume = saved && saved.code === code && saved.result === null && saved.attempts > 0 ? saved : null;
    const def = levelRegistry.at(index)!;
    const extras = sanitizeExtras(p);
    this.challengeCard.showIntro(
      p,
      index + 1,
      def.strings[getLang()].title,
      resume,
      {
        from: this.challengerTitle(extras.title),
        excuse: this.excuseText(extras.ex),
        taunt: this.dares.receiveHook(p),
        reroll: () => this.dares.receiveHook(p),
      },
      () => {
        this.challenge = resume ?? ChallengeStore.start({ ...p, ...extras });
        if (this.fsm.can('playing')) this.fsm.go('playing', { index, mode: 'challenge' });
      },
    );
    return true;
  }

  /** "🔮 Báo Thủ Hệ Tâm Linh" for a title ID from a link (unknown → null). */
  private challengerTitle(id: string | undefined): string | null {
    const t = id ? TITLES.find((x) => x.id === id) : undefined;
    return t ? `${t.icon} ${t.name[getLang()]}` : null;
  }

  private excuseText(id: string | undefined): string | null {
    const e = id ? findExcuse(id) : undefined;
    return e ? e[getLang()] : null;
  }

  /** An outgoing challenge message signed with my active title (+ an excuse), with a link carrying both IDs. */
  private challengeMsg(spec: ChallengeSpec, lvlTitle: string, displayNo: number, exId?: string) {
    const t = this.titles.active;
    const ex = sanitizeExtras({ title: t?.id, ex: exId });
    return challengeMessage(spec, lvlTitle, displayNo, {
      line: this.dares.sendLine({ lvl: lvlTitle, n: displayNo, fails: spec.fails, target: spec.target, game: ui().gameTitle }),
      link: challengeUrl({ ...spec, ...ex }),
      titleName: this.challengerTitle(ex.title),
      excuse: this.excuseText(ex.ex),
    });
  }

  private openDaily() {
    const plan = planFor(today(), levelRegistry.count);
    const def = levelRegistry.at(plan.levelIndex)!;
    const st = this.daily.status(plan.date);
    const ex = st.day.worst ? findExcuse(st.day.worst.ex) : undefined;
    this.dailyCard.show(plan, def, {
      status: st,
      badge: this.daily.badge(),
      worstExcuse: ex ? ex[getLang()] : null,
      line: this.dailyLines.welcome(streakDay(st)),
      onPlay: () => this.fsm.go('playing', { index: plan.levelIndex, mode: 'daily' }),
      onShare: () => this.shareDay(plan.date),
    });
  }

  /** The day an event belongs to: the daily challenge's own date (started at 23:59 → still that day), else today. */
  private dayKey(): string {
    return this.mode === 'daily' && this.plan ? this.plan.date : today();
  }

  /** Quick share of a day's "độ nhọ" summary (daily card). */
  private shareDay(date: string) {
    const st = this.daily.status(date);
    const [, m, dd] = date.split('-');
    const lang = getLang();
    const ex = st.day.worst ? findExcuse(st.day.worst.ex) : undefined;
    void summaryShareFlow(this.uiLayer, buildDaySharePayload({ day: st.day, dateLabel: lang === 'vi' ? `${dd}/${m}` : `${m}/${dd}`, streak: st.streak, excuse: ex ? ex[lang] : null, link: dailyUrl() }, ui()));
  }

  /** Apply (or clear) the daily troll rule at engine level: speed, mirror, dim. */
  private setMutators(rule: { speed: number; mirror: boolean; dim: boolean } | null) {
    this.clock.base = rule?.speed ?? 1;
    this.r.mirror = rule?.mirror ?? false;
    this.r.dim = rule?.dim ?? false;
  }

  /** setTimeout that is cancelled automatically on every scene change. */
  private later(ms: number, fn: () => void) {
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, ms);
    this.timers.add(id);
  }

  private clearTimers() {
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
  }

  private resetFx() {
    this.director.cancel();
    this.fx.clear();
    this.clock.setScale(1, true);
    this.r.resetCamera(true);
    this.troll.setTension(false);
    // no leftover from the last attempt: talking / dodging buttons, a stuck pressed state
    this.troll.calm();
    for (const b of this.pressed) b.classList.remove('pressing');
    this.pressed.clear();
  }

  // ------------------------------------------------------------------ loop

  /**
   * One rAF frame = N fixed logic steps (accumulator) + exactly one render.
   * Logic never depends on the display refresh rate; rendering never runs logic.
   */
  private frame = (ts: number) => {
    requestAnimationFrame(this.frame);
    const t0 = performance.now();
    let realDt = this.last ? (ts - this.last) / 1000 : 0;
    this.last = ts;
    if (realDt > MAX_FRAME) realDt = MAX_FRAME;
    this.transitions.tick();

    if (!this.paused) {
      this.acc += realDt;
      let steps = 0;
      while (this.acc >= STEP && steps < MAX_STEPS) {
        this.step(STEP);
        this.acc -= STEP;
        steps++;
      }
      if (steps === MAX_STEPS) this.acc = 0; // device too slow: drop time instead of spiralling
    }
    const t1 = performance.now();

    // ---- per-frame, visual only
    this.fx.updateShake(realDt);
    this.troll.update(realDt);
    this.r.updateCamera(realDt, this.fx.offset);
    this.r.sampleFrame(realDt);
    if (this.fsm.state === 'playing') this.hud.setTime(this.timer.fraction);

    const g = this.r.begin();
    const st = this.fsm.state;
    if (st === 'menu' || st === 'level_select' || st === 'excuse_dex') this.drawBackdrop(g, ts / 1000, st === 'menu');
    else {
      this.lm.render(g);
      this.r.drawDim(ts / 1000);
    }
    this.fx.render(g);
    this.r.end();
    this.perf?.frame(realDt, t1 - t0, performance.now() - t1);
    this.debugOverlay?.frame(realDt);
  };

  /** One fixed logic step. h = real seconds, dt = slow-mo scaled seconds. */
  private step(h: number) {
    const dt = this.clock.tick(h);
    this.input.update(h);
    this.fsm.update(h, dt);
    this.fx.update(dt);
  }

  private drawBackdrop(g: CanvasRenderingContext2D, t: number, withKid: boolean) {
    const { W, H } = this.r;
    // centre the kid in the free space; a bit bigger on tall phones
    const cy = H * (H > 700 ? 0.4 : 0.34);
    const kidScale = 1 + Math.max(0, H - 640) / 500;
    g.save();
    g.translate(W / 2, cy);
    g.rotate(t * 0.15);
    g.fillStyle = 'rgba(255,207,92,0.25)';
    for (let i = 0; i < 12; i++) {
      g.rotate(Math.PI / 6);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-34, -H);
      g.lineTo(34, -H);
      g.fill();
    }
    g.restore();
    if (!withKid) return;
    g.fillStyle = C.yellow;
    g.beginPath();
    g.arc(W / 2, cy, 92 * kidScale + Math.sin(t * 2) * 4, 0, Math.PI * 2);
    g.fill();
    const gaze = this.input.down ? { x: this.input.x, y: this.input.y } : { x: W / 2 + Math.sin(t) * 80, y: H };
    drawBoy(g, W / 2, cy + 4, kidScale, this.menuMood, { t, look: gaze, hat: look.hat });
  }
}
