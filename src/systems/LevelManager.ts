import type { SoundFX } from '../core/SoundFX';
import type { Haptics } from '../core/Haptics';
import type { Feedback } from '../core/Feedback';
import type { Input, PointerEvt, Vec } from '../core/Input';
import type { Juice } from './Juice';
import { getLang } from '../i18n';
import type { FailReason, LevelContext, LevelDef, LevelInstance } from '../levels/types';
import { applyMercy } from '../levels/balance';

export interface LevelServices {
  input: Input;
  audio: SoundFX;
  haptics: Haptics;
  /** sound + vibration per trick / event (core/Feedback.ts) */
  feedback: Feedback;
  fx: Juice;
  size: () => { W: number; H: number };
}

export interface LevelHandlers {
  win(focus?: Vec): void;
  lose(reason: FailReason): void;
}

/**
 * Creates / destroys level instances and builds their LevelContext.
 * Everything a level registers (DOM, input listeners) is tracked here and
 * torn down on stop(), which is what makes restarts instant and leak-free.
 */
export class LevelManager {
  def: LevelDef | null = null;
  inst: LevelInstance | null = null;
  /** Input handlers only fire while active (not during intro / result). */
  active = false;
  over = false;
  /** the attempt ended because the time limit ran out */
  timedOut = false;
  time = 0;

  private disposers: (() => void)[] = [];
  private root: HTMLDivElement | null = null;
  private handlers: LevelHandlers | null = null;

  constructor(private layer: HTMLElement, private svc: LevelServices) {}

  /** Knob values used by the current attempt (after mercy), for ?perf / debugging. */
  tune: Record<string, number> = {};

  start(def: LevelDef, failCount: number, pity: number, handlers: LevelHandlers, timeLimit = def.timeLimit) {
    this.stop();
    this.def = def;
    this.handlers = handlers;
    this.over = false;
    this.timedOut = false;
    this.active = false;
    this.time = 0;
    this.root = document.createElement('div');
    this.root.className = `level-root level-${def.id}`;
    this.layer.appendChild(this.root);

    const self = this;
    const { W, H } = this.svc.size();
    const lang = getLang();
    this.tune = applyMercy(def.tune ?? {}, def.mercy as Record<string, number> | undefined, pity);
    const ctx: LevelContext = {
      W,
      H,
      input: this.svc.input,
      audio: this.svc.audio,
      haptics: this.svc.haptics,
      cue: (name, o) => this.svc.feedback.cue(name, o),
      fx: this.svc.fx,
      lang,
      s: def.strings[lang],
      failCount,
      tune: this.tune,
      timeLimit,
      pity,
      get time() {
        return self.time;
      },
      get over() {
        return self.over;
      },
      addDom<T extends HTMLElement>(el: T): T {
        self.root!.appendChild(el);
        return el;
      },
      on(evt: PointerEvt, fn: (p: Vec, target: EventTarget | null) => void) {
        const off = self.svc.input.on(evt, (p, target) => {
          if (self.active && !self.over) fn(p, target);
        });
        self.disposers.push(off);
      },
      onTouch(evt: PointerEvt, fn: (p: Vec, id: number) => void) {
        const off = self.svc.input.onTouch(evt, (p, id) => {
          if (self.active && !self.over) fn(p, id);
        });
        self.disposers.push(off);
      },
      multiTouch: this.svc.input.multiTouch,
      win: (focus?: Vec) => this.finishWin(focus),
      lose: (reason: FailReason) => this.finishLose(reason),
    };
    this.inst = def.create(ctx);
  }

  finishWin(focus?: Vec) {
    if (this.over || !this.handlers) return;
    this.over = true;
    this.handlers.win(focus);
  }

  finishLose(reason: FailReason) {
    if (this.over || !this.handlers) return;
    this.over = true;
    this.handlers.lose(reason);
  }

  /** Time limit reached. */
  timeout() {
    if (!this.def || !this.inst) return;
    this.timedOut = true;
    if (this.def.surviveToWin) this.finishWin();
    else this.finishLose(this.inst.timeoutReason?.() ?? { tag: 'time.out', closeness: 0 });
  }

  update(dt: number) {
    if (!this.inst) return;
    this.time += dt;
    this.inst.update(dt);
  }

  render(g: CanvasRenderingContext2D) {
    this.inst?.render(g);
  }

  stop() {
    this.inst?.dispose?.();
    for (const d of this.disposers) d();
    this.disposers = [];
    this.root?.remove();
    this.root = null;
    this.inst = null;
    this.def = null;
    this.handlers = null;
    this.active = false;
  }
}
