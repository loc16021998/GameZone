/** Create an element with a class and (optional) plain text content. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', textContent?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (textContent !== undefined) e.textContent = textContent;
  return e;
}

/** Build a small tree: el + children appended. */
export function tree<T extends HTMLElement>(parent: T, ...children: (HTMLElement | null | false)[]): T {
  for (const c of children) if (c) parent.appendChild(c);
  return parent;
}

/** How far (CSS px) outside a button a finger may be lifted and still count as a tap. */
const TAP_SLOP = 16;

/**
 * "Tap" that only fires when the press STARTED on this element after it was shown.
 * Prevents a finger that was already held (e.g. the one that just lost the level)
 * from instantly triggering the next screen when lifted.
 * Multi-touch safe (only the finger that started it counts) and cancelled when lifted outside.
 */
export function onTap(target: HTMLElement, fn: (e: PointerEvent) => void, armDelayMs = 0) {
  const armedAt = performance.now() + armDelayMs;
  let pressed = false;
  /** the finger that started the press: other fingers can neither start nor finish it */
  let pid: number | null = null;
  const down = (e: PointerEvent) => {
    e.stopPropagation();
    if (pid !== null || e.button > 0) return;
    pid = e.pointerId;
    pressed = performance.now() >= armedAt;
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== pid) return;
    pid = null;
    // Touch has implicit pointer capture: the 'up' lands on this button even when the finger slid
    // away. Like a native button, a release outside (beyond a small slop) cancels the tap.
    const r = target.getBoundingClientRect();
    const inside = e.clientX >= r.left - TAP_SLOP && e.clientX <= r.right + TAP_SLOP && e.clientY >= r.top - TAP_SLOP && e.clientY <= r.bottom + TAP_SLOP;
    if (pressed && inside) fn(e);
    pressed = false;
  };
  // finger slid into a scroll / system gesture
  const cancel = (e: PointerEvent) => {
    if (e.pointerId !== pid) return;
    pid = null;
    pressed = false;
  };
  // A release that never reaches the button (mouse released elsewhere, button re-rendered…)
  // must not leave it stuck "pressed": the window sees every up / cancel.
  const lost = (e: PointerEvent) => {
    if (e.pointerId === pid) {
      pid = null;
      pressed = false;
    }
  };
  target.addEventListener('pointerdown', down);
  target.addEventListener('pointerup', up);
  target.addEventListener('pointercancel', cancel);
  window.addEventListener('pointerup', lost);
  window.addEventListener('pointercancel', lost);
  return () => {
    target.removeEventListener('pointerdown', down);
    target.removeEventListener('pointerup', up);
    target.removeEventListener('pointercancel', cancel);
    window.removeEventListener('pointerup', lost);
    window.removeEventListener('pointercancel', lost);
  };
}

/**
 * Fires on pointer DOWN (no wait for the finger to lift: saves ~80–150 ms per tap).
 * Used for the high-frequency actions (Retry / Next). Still armed after a delay, and
 * fires at most once until re-armed, so spamming or a held finger can't double-trigger.
 */
export function onPress(target: HTMLElement, fn: (e: PointerEvent | KeyboardEvent) => void, armDelayMs = 0) {
  const armedAt = performance.now() + armDelayMs;
  let fired = false;
  const down = (e: PointerEvent) => {
    e.stopPropagation();
    if (fired || performance.now() < armedAt || e.button > 0) return;
    fired = true;
    fn(e);
  };
  target.addEventListener('pointerdown', down);
  return () => target.removeEventListener('pointerdown', down);
}

/*
 * Per-frame DOM writes (levels with DOM pieces): only touch the DOM when the value really changes.
 * Writing the same transform / text every frame still invalidates style (and, for text, layout).
 */
const lastTransform = new WeakMap<HTMLElement, string>();

/** Set `transform` only when it changed. Round positions first (see px) so sub-pixel jitter doesn't count. */
export function setTransform(target: HTMLElement, css: string) {
  if (lastTransform.get(target) === css) return;
  lastTransform.set(target, css);
  target.style.transform = css;
}

/** Set text only when it changed (reading textContent never forces layout). */
export function setText(target: HTMLElement, s: string) {
  if (target.textContent !== s) target.textContent = s;
}

/** Round to half a pixel: visually identical, but lets setTransform skip no-op writes. */
export const px = (n: number) => Math.round(n * 2) / 2;
