/**
 * ScreenTransition: the view of TransitionController (core/TransitionController.ts).
 *
 * One absolutely-positioned layer over the stage (pointer-events: none, ALWAYS) + a small label chip.
 * Animated with the Web Animations API on `transform` / `opacity` only (compositor, 60 fps, no layout,
 * no paint per frame; the old iris used clip-path, which repaints on the main thread every frame).
 * A new transition cancels the running animation: no class juggling, no forced reflow.
 * Every animation ends invisible (fill: forwards → opacity 0), so even a lost timer leaves nothing on screen.
 * Without element.animate (very old browsers / test DOM) the layer simply stays hidden.
 */
import type { TransitionKind, TransitionView, TransitionVariant } from '../core/TransitionController';
import { el } from './dom';

type Frames = Keyframe[];

/** Keyframes per transition (exported for the "compositor-only properties" test). */
export function transitionFrames(kind: TransitionKind, reduced: boolean): { frames: Frames; easing: string } {
  if (reduced) {
    // reduced motion: a plain, short fade; nothing moves or scales
    return { frames: [{ opacity: 0.9 }, { opacity: 0 }], easing: 'linear' };
  }
  switch (kind) {
    case 'instant_retry':
      // snaps shut onto the finger (transform-origin = tap point): over before the 0.3 s retry intro ends
      return { frames: [{ opacity: 0.92, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.08)' }], easing: 'cubic-bezier(0.55, 0, 0.8, 0.3)' };
    case 'enter_level':
      // a panel holds for a blink (the label is read), then slides away to the left with a slight zoom out
      return {
        frames: [
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)', offset: 0.3 },
          { opacity: 1, transform: 'translate3d(-104%, 0, 0) scale(0.94)' },
        ],
        easing: 'cubic-bezier(0.6, 0, 0.4, 1)',
      };
    case 'near_miss_shock':
      // hard brake: a red edge flash that jolts, then lets the slow-mo play
      return {
        frames: [
          { opacity: 0, transform: 'translate3d(0, 0, 0)' },
          { opacity: 0.85, transform: 'translate3d(-7px, 3px, 0)', offset: 0.18 },
          { opacity: 0.5, transform: 'translate3d(6px, -2px, 0)', offset: 0.45 },
          { opacity: 0, transform: 'translate3d(0, 0, 0)' },
        ],
        easing: 'ease-out',
      };
    case 'level_clear':
      // bright burst that opens up (scale out + fade) into the next level
      return {
        frames: [
          { opacity: 1, transform: 'scale(1)' },
          { opacity: 1, transform: 'scale(1.03)', offset: 0.28 },
          { opacity: 0, transform: 'scale(1.18)' },
        ],
        easing: 'cubic-bezier(0.3, 0, 0.3, 1)',
      };
  }
}

export class ScreenTransition implements TransitionView {
  readonly node = el('div', 'scr-tr');
  private label = el('span', 'scr-tr-label');
  private anim: Animation | null = null;

  constructor(layer: HTMLElement) {
    this.node.setAttribute('aria-hidden', 'true');
    this.node.appendChild(this.label);
    layer.appendChild(this.node);
  }

  show(kind: TransitionKind, ms: number, o: { x: number; y: number; variant: TransitionVariant; label: string | null; reduced: boolean }) {
    this.stop();
    const n = this.node;
    n.className = `scr-tr on k-${kind} v-${o.variant}${o.reduced ? ' reduced' : ''}`;
    n.style.transformOrigin = `${o.x}% ${o.y}%`;
    this.label.textContent = o.label ?? '';
    this.label.hidden = !o.label;
    if (typeof n.animate !== 'function') return;
    const { frames, easing } = transitionFrames(kind, o.reduced);
    try {
      this.anim = n.animate(frames, { duration: ms, easing, fill: 'forwards' });
    } catch {
      this.anim = null;
    }
  }

  clear() {
    this.stop();
    this.node.className = 'scr-tr';
    this.label.textContent = '';
  }

  private stop() {
    try {
      this.anim?.cancel();
    } catch {
      /* ignore */
    }
    this.anim = null;
  }
}
