/**
 * SoundFXEngine: every sound in the game is synthesized with the Web Audio API
 * (OscillatorNode + GainNode envelopes, BiquadFilterNode on a 1 s noise buffer).
 * No audio files, nothing to download, works offline.
 *
 *   FEEDBACK cues (core/Feedback.ts maps each to a sound + a vibration):
 *     tap_ui · reverse_trap · dodge_button · caught_sneak · physics_wobble · near_miss · fail_excuse · win_level
 *   engine / UI:  press, tap, slip, almost, clear, taunt, fail, win, gasp, whoosh, flip, tick
 *   levels:       flavour sounds (meow, chalk, alarm…)
 *   Locker:       cosmetic fail / win reactions
 *
 * Mobile autoplay policy (iOS Safari, Android Chrome): the AudioContext may only start inside a user
 * gesture. attachUnlock() listens to the first pointerdown / touchstart / touchend / click / keydown,
 * creates + resumes the context there, plays a silent 1-sample buffer (iOS "warm-up") and removes the
 * listeners once the context runs. iOS can later put it in 'interrupted' (a call, Siri): the next play()
 * or gesture resumes it.
 *
 * Restart / level change: newScene() fades the per-scene bus out in ~10 ms and gives the next scene a
 * fresh one, so the tails of the last attempt never pile up. MAX_VOICES caps simultaneous voices.
 *
 * Testable without a browser: the AudioContext class is injectable (null = no Web Audio at all:
 * every call becomes a safe no-op), and `history` lists what was actually synthesized.
 */
export const SFX = [
  // feedback cues
  'tap_ui', 'reverse_trap', 'dodge_button', 'caught_sneak', 'physics_wobble', 'near_miss', 'fail_excuse', 'win_level',
  // UI / engine
  'press', 'tap', 'slip', 'almost', 'clear', 'taunt', 'fail', 'win', 'gasp', 'whoosh', 'flip', 'tick',
  // levels
  'eek', 'boing', 'pop', 'chalk', 'ahem', 'sneeze', 'alarm', 'meow', 'buzz', 'ding', 'crash',
  'sparkle', 'shout', 'shutter', 'swat', 'purr', 'hiss', 'wind', 'beep', 'error',
  // Locker cosmetics (fail / win reactions)
  'trombone', 'rimshot', 'clap', 'drama', 'airhorn', 'shrug', 'kazoo',
] as const;
export type Sfx = (typeof SFX)[number];

/** UI sounds survive scene changes; everything else is cut on restart. */
const UI_SFX: ReadonlySet<Sfx> = new Set<Sfx>(['press', 'tap', 'tap_ui']);
/** Gestures that browsers accept for starting audio (touchend / click matter on older iOS). */
export const UNLOCK_EVENTS = ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'] as const;
const HISTORY = 40;

type AudioCtor = typeof AudioContext;

export interface SoundEnv {
  /** AudioContext class; null = no Web Audio (every call is a no-op). Default: window.AudioContext / webkitAudioContext */
  AudioContext?: AudioCtor | null;
  /** document for the background suspend (default: the global one, if any) */
  doc?: Pick<Document, 'addEventListener' | 'hidden'> | null;
}

function defaultAudioCtor(): AudioCtor | null {
  if (typeof window === 'undefined') return null;
  return window.AudioContext || (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext || null;
}
/** Hard cap on simultaneous voices: protects weak phones from runaway overlap. */
const MAX_VOICES = 32;

export interface PlayOpts {
  vol?: number;
  pitch?: number;
  /** start this many seconds later (sample-accurate, on the audio clock) */
  delay?: number;
}

export class SoundFXEngine {
  private ac: AudioContext | null = null;
  private readonly AC: AudioCtor | null;
  /** the last sounds actually synthesized (newest last): debug overlay + tests */
  readonly history: Sfx[] = [];
  /** when each sound was last synthesized (ms, performance clock): Feedback.win() uses it not to stack two fanfares */
  private playedAt = new Map<Sfx, number>();
  private clock: () => number = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  /** sounds requested but not played (muted / locked / voice cap) */
  dropped = 0;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private _muted = false;
  /** Per-scene bus: replaced on every restart so scheduled tails of the last attempt go silent. */
  private sceneBus: GainNode | null = null;
  private uiBus: GainNode | null = null;
  private bus: GainNode | null = null;
  private voices = 0;

  /** Number of oscillators / noise sources currently alive (shown by ?perf). */
  /** 'locked' until the first tap unlocks audio, then running / suspended */
  get ctxState(): string {
    return this.ac?.state ?? 'locked';
  }

  get activeVoices() {
    return this.voices;
  }

  /** Cut everything scheduled by the previous scene (restart / level change / menu). */
  newScene() {
    if (!this.ac || !this.master) return;
    const old = this.sceneBus;
    if (old) {
      old.gain.setTargetAtTime(0, this.ac.currentTime, 0.008);
      setTimeout(() => old.disconnect(), 60);
    }
    this.sceneBus = this.ac.createGain();
    this.sceneBus.connect(this.master);
  }

  constructor(env: SoundEnv = {}) {
    this.AC = env.AudioContext === undefined ? defaultAudioCtor() : env.AudioContext;
    const doc = env.doc === undefined ? (typeof document !== 'undefined' ? document : null) : env.doc;
    // Don't keep the audio device busy in the background.
    doc?.addEventListener('visibilitychange', () => {
      if (!this.ac) return;
      try {
        if (doc.hidden) void this.ac.suspend().catch(() => {});
        else void this.ac.resume().catch(() => {});
      } catch {
        /* ignore */
      }
    });
  }

  /** true when this browser has Web Audio at all */
  get available() {
    return this.AC !== null;
  }

  /**
   * Unlock on the first real gesture (iOS / Android autoplay policy). Listeners are passive + capture
   * and remove themselves once the context runs. Returns a disposer.
   */
  attachUnlock(target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> = window): () => void {
    const handler = () => {
      this.unlock();
      if (this.ac?.state === 'running') off();
    };
    const off = () => {
      for (const ev of UNLOCK_EVENTS) target.removeEventListener(ev, handler, true);
    };
    for (const ev of UNLOCK_EVENTS) target.addEventListener(ev, handler, { capture: true, passive: true });
    return off;
  }

  get muted() {
    return this._muted;
  }

  set muted(m: boolean) {
    this._muted = m;
    if (this.master && this.ac) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ac.currentTime, 0.02);
  }

  /** Must be called from a user gesture (browsers block audio before that). Safe to call often. */
  unlock() {
    if (!this.ac) {
      const AC = this.AC;
      if (!AC) return;
      try {
        this.ac = new AC();
      } catch {
        return; // too many contexts / blocked: stay silent, never crash
      }
      this.master = this.ac.createGain();
      this.master.gain.value = this._muted ? 0 : 0.55;
      this.master.connect(this.ac.destination);
      this.uiBus = this.ac.createGain();
      this.uiBus.connect(this.master);
      this.sceneBus = this.ac.createGain();
      this.sceneBus.connect(this.master);
      const len = this.ac.sampleRate;
      this.noiseBuf = this.ac.createBuffer(1, len, this.ac.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = this.rand() * 2 - 1;
    }
    if (this.ac.state !== 'running') {
      try {
        void this.ac.resume().catch(() => {});
        // iOS: a sound started inside the gesture really unlocks the output
        const b = this.ac.createBufferSource();
        b.buffer = this.ac.createBuffer(1, 1, this.ac.sampleRate);
        b.connect(this.ac.destination);
        b.start(0);
      } catch {
        /* ignore */
      }
    }
  }

  /** Cut every sound of the current scene now (fast restart / leaving a level). */
  stopAll() {
    this.newScene();
  }

  /** Play a sound. Returns false when nothing was synthesized (muted, locked, no Web Audio, voice cap). */
  play(name: Sfx, o: PlayOpts = {}): boolean {
    if (!this.ac || this._muted) return this.drop();
    if (this.ac.state !== 'running') {
      // 'suspended' / iOS 'interrupted': try to come back for the next sound, drop this one
      try {
        void this.ac.resume().catch(() => {});
      } catch {
        /* ignore */
      }
      return this.drop();
    }
    if (this.voices >= MAX_VOICES) return this.drop(); // drop rather than pile up
    try {
      this.synth(name, o);
    } catch {
      return this.drop(); // a node the browser refuses: stay silent, never crash the game
    }
    this.history.push(name);
    if (this.history.length > HISTORY) this.history.shift();
    this.playedAt.set(name, this.clock());
    return true;
  }

  /** was one of `names` actually played (not dropped / muted) in the last `ms` milliseconds? */
  playedWithin(names: readonly Sfx[], ms: number): boolean {
    const now = this.clock();
    return names.some((n) => {
      const t = this.playedAt.get(n);
      return t !== undefined && now - t < ms;
    });
  }

  /** tests: drive the clock */
  setClock(fn: () => number) {
    this.clock = fn;
  }

  /** private PRNG: the audio engine never consumes gameplay randomness (Math.random stays the levels' own) */
  private seed = 0x2f6b1d3;
  private rand() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  private drop(): false {
    this.dropped++;
    return false;
  }

  private synth(name: Sfx, o: PlayOpts) {
    this.bus = UI_SFX.has(name) ? this.uiBus : this.sceneBus;
    const v = o.vol ?? 1;
    const p = o.pitch ?? 1;
    const D = Math.max(0, o.delay ?? 0);
    const T = (f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0) => this.tone(f0, f1, dur, type, vol, delay + D);
    const N = (dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, delay = 0) => this.noise(dur, vol, type, f0, f1, delay + D);
    switch (name) {
      // ---- feedback cues (core/Feedback.ts)
      case 'tap_ui': // short, dry click: starts at currentTime, 35 ms
        T(1100 * p, 1500 * p, 0.035, 'square', 0.07 * v); T(2600, 2600, 0.012, 'sine', 0.05 * v);
        break;
      case 'reverse_trap': // "boing-back": up, then bounced the wrong way + one off-beat blip
        T(300 * p, 900 * p, 0.09, 'triangle', 0.24 * v); T(900 * p, 240 * p, 0.17, 'triangle', 0.24 * v, 0.1);
        N(0.12, 0.1 * v, 'bandpass', 600, 2000, 0.02); T(520 * p, 520 * p, 0.05, 'square', 0.07 * v, 0.33);
        break;
      case 'dodge_button': // a quick "whip" past the finger
        N(0.11, 0.26 * v, 'bandpass', 1200 * p, 4800 * p); T(800 * p, 1900 * p, 0.08, 'sine', 0.1 * v);
        break;
      case 'caught_sneak': // startle sting, then the pitch drops fast: "busted"
        T(1500 * p, 1800 * p, 0.06, 'square', 0.1 * v); N(0.08, 0.16 * v, 'highpass', 2500, 4000);
        T(1200 * p, 170 * p, 0.32, 'sawtooth', 0.12 * v, 0.06);
        break;
      case 'physics_wobble': // tipping back and forth, then a soft thud
        [330, 270, 350, 250, 300].forEach((f, i) => T(f * p, f * p * 0.96, 0.07, 'triangle', 0.16 * v, i * 0.065));
        T(140, 55, 0.15, 'sine', 0.32 * v, 0.33); N(0.1, 0.18 * v, 'lowpass', 900, 200, 0.33);
        break;
      case 'near_miss': // held tension, then the pitch slides down + a breath
        T(660, 700, 0.25, 'triangle', 0.17 * v); T(700, 320, 0.6, 'triangle', 0.19 * v, 0.24);
        N(0.4, 0.11 * v, 'bandpass', 1000, 2400, 0.05);
        break;
      case 'fail_excuse': // a soft "wah wah": triangle (not sawtooth), under 1 s
        T(392, 370, 0.16, 'triangle', 0.17 * v); T(349, 330, 0.16, 'triangle', 0.17 * v, 0.18); T(311, 220, 0.42, 'triangle', 0.17 * v, 0.36);
        break;
      case 'win_level': // short happy run + sparkle
        [523, 659, 784, 1047].forEach((f, i) => T(f, f, i === 3 ? 0.3 : 0.1, 'square', 0.1 * v, i * 0.08));
        [1568, 2093].forEach((f, i) => T(f, f, 0.15, 'sine', 0.08 * v, 0.38 + i * 0.06));
        break;
      // ---- engine / UI
      case 'press': T(900 * p, 1250 * p, 0.05, 'square', 0.1 * v); T(2400, 2400, 0.015, 'sine', 0.06 * v); break;
      case 'tap': T(700 * p, 500 * p, 0.06, 'square', 0.12 * v); break;
      case 'slip': // slide whistle down + scuff: "trượt ngã"
        T(1400 * p, 220 * p, 0.42, 'sine', 0.25 * v); N(0.25, 0.25 * v, 'bandpass', 900, 300, 0.05); T(110, 60, 0.18, 'square', 0.25 * v, 0.4); break;
      case 'almost': // "ooh... aww": suýt ăn
        T(420 * p, 880 * p, 0.28, 'triangle', 0.22 * v); T(880 * p, 300 * p, 0.55, 'triangle', 0.22 * v, 0.3); break;
      case 'clear': // level cleared fanfare
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => T(f, f, i >= 4 ? 0.3 : 0.11, 'square', 0.11 * v, i * 0.09));
        T(1568, 1568, 0.4, 'sine', 0.08 * v, 0.5);
        break;
      case 'taunt': // "nyah-nyah" sarcastic jingle
        [784, 659, 880, 784, 659].forEach((f, i) => T(f * p, f * p, 0.09, 'square', 0.08 * v, i * 0.12)); break;
      case 'fail':
        T(392, 370, 0.18, 'sawtooth', 0.14 * v);
        T(370, 349, 0.18, 'sawtooth', 0.14 * v, 0.2);
        T(349, 233, 0.5, 'sawtooth', 0.14 * v, 0.4);
        break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => T(f, f, i === 3 ? 0.35 : 0.14, 'square', 0.12 * v, i * 0.1)); break;
      case 'gasp': N(0.45, 0.25 * v, 'bandpass', 1100, 2600); T(330, 620, 0.6, 'sine', 0.15 * v); break;
      case 'whoosh': N(0.25, 0.3 * v, 'bandpass', 400, 2500); break;
      case 'flip': T(600 * p, 1300 * p, 0.08, 'triangle', 0.2 * v); break;
      case 'tick': T(1500 * p, 1500 * p, 0.025, 'sine', 0.15 * v); break;
      // ---- levels
      case 'eek': T(900 * p, 1800 * p, 0.14, 'sine', 0.35 * v); T(1800 * p, 1400 * p, 0.08, 'sine', 0.2 * v, 0.13); break;
      case 'boing': T(180 * p, 520 * p, 0.22, 'triangle', 0.4 * v); T(520 * p, 300 * p, 0.15, 'triangle', 0.25 * v, 0.2); break;
      case 'pop': T(500 * p, 90 * p, 0.09, 'sine', 0.5 * v); break;
      case 'chalk': N(0.05, 0.22 * v, 'highpass', 3000 * p, 5000 * p); break;
      case 'ahem': T(170 * p, 140 * p, 0.12, 'square', 0.18 * v); T(150 * p, 105 * p, 0.17, 'square', 0.18 * v, 0.16); break;
      case 'sneeze': N(0.15, 0.15 * v, 'bandpass', 800, 2500); N(0.3, 0.45 * v, 'bandpass', 3200, 600, 0.3); break;
      case 'alarm': T(1300 * p, 1300 * p, 0.07, 'square', 0.15 * v); T(1300 * p, 1300 * p, 0.07, 'square', 0.15 * v, 0.1); break;
      case 'meow': T(600, 900, 0.12, 'sine', 0.3 * v); T(900, 480, 0.28, 'sine', 0.3 * v, 0.12); break;
      case 'buzz': T(210 * p, 235 * p, 0.12, 'sawtooth', 0.06 * v); break;
      case 'ding': T(1320, 1320, 0.5, 'sine', 0.28 * v); T(1760, 1760, 0.4, 'sine', 0.18 * v, 0.08); break;
      case 'crash': N(0.5, 0.5 * v, 'lowpass', 2500, 200); T(120, 40, 0.3, 'square', 0.25 * v); break;
      case 'sparkle': [1568, 2093, 2637].forEach((f, i) => T(f, f, 0.12, 'sine', 0.15 * v, i * 0.06)); break;
      case 'shout': T(220, 340, 0.35, 'sawtooth', 0.25 * v); T(340, 200, 0.3, 'sawtooth', 0.2 * v, 0.3); break;
      case 'shutter': N(0.03, 0.4 * v, 'highpass', 2000, 4000); N(0.05, 0.3 * v, 'bandpass', 1500, 800, 0.06); break;
      case 'swat': N(0.12, 0.5 * v, 'lowpass', 3000, 400); T(160, 60, 0.12, 'square', 0.3 * v); break;
      case 'purr': for (let i = 0; i < 4; i++) T(48 * p, 42 * p, 0.09, 'sawtooth', 0.18 * v, i * 0.11); break;
      case 'hiss': N(0.5, 0.35 * v, 'highpass', 3500, 6000); break;
      case 'wind': N(0.8, 0.25 * v, 'bandpass', 300, 900); break;
      case 'beep': T(1000 * p, 1000 * p, 0.06, 'sine', 0.2 * v); break;
      // ---- Locker reactions: short, a little ridiculous, never louder than the level sounds
      case 'trombone': // "wah wah wah waaah"
        [392, 370, 349].forEach((f, i) => T(f, f * 0.97, 0.26, 'sawtooth', 0.1 * v, i * 0.3));
        T(330, 290, 0.75, 'sawtooth', 0.1 * v, 0.9);
        break;
      case 'rimshot': // "ba-dum-tss"
        T(220, 160, 0.09, 'triangle', 0.35 * v); T(180, 120, 0.12, 'triangle', 0.35 * v, 0.16); N(0.45, 0.22 * v, 'highpass', 6000, 9000, 0.34);
        break;
      case 'clap': // slow sarcastic clap
        for (let i = 0; i < 3; i++) N(0.08, 0.4 * v, 'bandpass', 1500, 1200, i * 0.45);
        break;
      case 'drama': // "dun dun DUNNN"
        T(147, 147, 0.18, 'square', 0.13 * v); T(139, 139, 0.18, 'square', 0.13 * v, 0.25); T(110, 104, 0.8, 'sawtooth', 0.15 * v, 0.5); N(0.6, 0.12 * v, 'lowpass', 800, 200, 0.5);
        break;
      case 'airhorn':
        for (let i = 0; i < 3; i++) { const l = i === 2 ? 0.6 : 0.16; T(466, 466, l, 'sawtooth', 0.09 * v, i * 0.22); T(587, 587, l, 'sawtooth', 0.08 * v, i * 0.22); }
        break;
      case 'shrug': // "meh"
        T(392, 440, 0.15, 'triangle', 0.25 * v); T(440, 330, 0.3, 'triangle', 0.25 * v, 0.18);
        break;
      case 'kazoo':
        [523, 523, 659, 784].forEach((f, i) => T(f, f * 1.01, i === 3 ? 0.4 : 0.12, 'sawtooth', 0.08 * v, i * 0.14));
        break;
      case 'error': T(220, 200, 0.12, 'square', 0.15 * v); T(180, 160, 0.16, 'square', 0.15 * v, 0.14); break;
      default: {
        const never: never = name;
        throw new Error(`unknown sfx ${String(never)}`);
      }
    }
  }

  private tone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
    const ac = this.ac!;
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.bus ?? this.master!);
    this.track(osc, g);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private noise(dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, delay = 0) {
    const ac = this.ac!;
    const t = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.bus ?? this.master!);
    this.track(src, g, f);
    src.start(t, this.rand() * 0.5);
    src.stop(t + dur + 0.03);
  }

  /** Count the voice and fully disconnect its nodes when it ends (no lingering graph). */
  private track(src: AudioScheduledSourceNode, ...nodes: AudioNode[]) {
    this.voices++;
    src.onended = () => {
      this.voices--;
      src.disconnect();
      for (const n of nodes) n.disconnect();
    };
  }
}

/** The game's single sound engine (the older name is kept for every import site). */
export { SoundFXEngine as SoundFX };
