/**
 * NearMissDirector: stages the "so close!" moment as a tiny cutscene.
 *
 *   kind 'fail'  : hit-stop (freeze) → frame jolt + shake + slow-mo zoom + "SO CLOSE!!!"
 *                  → the kid pops up looking DAZED ("Huh...?") → hand over to the excuse overlay
 *   kind 'clutch': (won with almost no time left) hit-stop → slow-mo + "PHEW!!!" → win overlay
 *
 * All timings come from NearMissConfig (config/effects.ts), so levels can tune or disable it.
 * Runs on real time: unaffected by the slow-mo it creates.
 */
import type { NearMissConfig } from '../config/effects';
import type { SoundFX } from '../core/SoundFX';
import type { Clock } from '../core/Clock';
import { pick } from '../core/draw';
import type { Vec } from '../core/Input';
import type { Renderer } from '../core/Renderer';
import { ui } from '../i18n';
import { boyFace } from '../ui/boyFace';
import { el, tree } from '../ui/dom';
import type { Juice } from './Juice';
import { judgeLoss } from './NearMiss';

export type MomentKind = 'fail' | 'clutch';

interface Deps {
  clock: Clock;
  renderer: Renderer;
  fx: Juice;
  audio: SoundFX;
  stage: HTMLElement;
  layer: HTMLElement;
}

export class NearMissDirector {
  private active = false;
  private kind: MomentKind = 'fail';
  private cfg!: NearMissConfig;
  private t = 0;
  private step = 0;
  private banner = el('div', 'near-banner hidden');
  private dazed: HTMLElement | null = null;
  private stopFace: (() => void) | null = null;

  constructor(private d: Deps) {
    d.layer.appendChild(this.banner);
  }

  get running() {
    return this.active;
  }

  /** Does this result deserve the moment? */
  qualifies(cfg: NearMissConfig, closeness: number) {
    return judgeLoss({ closeness, timedOut: false, remaining: Infinity, limit: 1, cfg }).near;
  }

  play(kind: MomentKind, focus: Vec, cfg: NearMissConfig) {
    this.cancel();
    this.active = true;
    this.kind = kind;
    this.cfg = cfg;
    this.t = 0;
    this.step = 0;
    // 1) hit-stop: everything freezes for a beat
    this.d.clock.setScale(0, true);
    this.d.fx.shake(cfg.shake, cfg.hitStop + 0.3);
    // the near-miss sound + vibration come from Feedback (Game.onLevelLose → feedback.loss)
    if (kind !== 'fail') this.d.audio.play('whoosh');
    if (cfg.frameJolt) {
      this.d.stage.classList.remove('jolt');
      void this.d.stage.offsetWidth;
      this.d.stage.classList.add('jolt');
    }
    this.d.renderer.focus(focus, kind === 'fail' ? cfg.zoom : 1 + (cfg.zoom - 1) * 0.5);
  }

  /** Returns true on the frame the moment finishes. */
  update(realDt: number): boolean {
    if (!this.active) return false;
    this.t += realDt;
    const c = this.cfg;
    // 2) slow motion + banner
    if (this.step === 0 && this.t >= c.hitStop) {
      this.step = 1;
      this.d.clock.setScale(c.slowScale, true);
      this.showBanner(this.kind === 'fail' ? ui().nearTitle : ui().clutchTitle, this.kind);
    }
    // 3) the kid can't believe it
    if (this.kind === 'fail' && this.step === 1 && this.t >= c.hitStop + c.slowTime * 0.55) {
      this.step = 2;
      this.showDazed();
    }
    const total = c.hitStop + c.slowTime + (this.kind === 'fail' ? c.dazedTime : 0);
    if (this.t >= total) {
      this.cancel();
      return true;
    }
    return false;
  }

  /** Restore everything immediately (also used when the player leaves mid-moment). */
  cancel() {
    if (!this.active && !this.dazed) return;
    this.active = false;
    this.d.clock.setScale(1, true);
    this.d.renderer.resetCamera();
    this.d.stage.classList.remove('jolt');
    this.banner.classList.remove('show', 'clutch');
    this.banner.classList.add('hidden');
    this.stopFace?.();
    this.stopFace = null;
    this.dazed?.remove();
    this.dazed = null;
  }

  private showBanner(text: string, kind: MomentKind) {
    this.banner.textContent = text;
    this.banner.classList.remove('hidden');
    this.banner.classList.toggle('clutch', kind === 'clutch');
    void this.banner.offsetWidth;
    this.banner.classList.add('show');
  }

  private showDazed() {
    const face = boyFace('dazed', 130);
    this.stopFace = face.stop;
    this.dazed = tree(el('div', 'dazed'), el('div', 'dazed-bubble', pick(ui().dazedLines)), face.el);
    this.d.layer.appendChild(this.dazed);
  }
}
