/**
 * On-device touch inspector. Open the game with `?touch` to enable.
 * Shows every active pointer (id, type), plus counters for down / up / cancel events,
 * multi-touch and the visual-viewport zoom (must stay 1.00: any other value = the page zoomed).
 * Useful to diagnose "my tap didn't register" reports on real phones.
 */
export function mountTouchDebug() {
  const box = document.createElement('div');
  box.className = 'touch-debug';
  document.body.appendChild(box);
  const dots = new Map<number, HTMLElement>();
  const stats = { down: 0, up: 0, cancel: 0, maxPointers: 0 };

  const dot = (e: PointerEvent) => {
    let d = dots.get(e.pointerId);
    if (!d) {
      d = document.createElement('div');
      d.className = 'touch-dot';
      document.body.appendChild(d);
      dots.set(e.pointerId, d);
    }
    d.style.transform = `translate(${e.clientX - 22}px, ${e.clientY - 22}px)`;
    d.textContent = `${e.pointerId}`;
  };
  const drop = (e: PointerEvent) => {
    dots.get(e.pointerId)?.remove();
    dots.delete(e.pointerId);
  };
  const render = (last = '') => {
    const z = window.visualViewport?.scale ?? 1;
    box.textContent =
      `ptr:${dots.size} max:${stats.maxPointers} ↓${stats.down} ↑${stats.up} ✕${stats.cancel} zoom:${z.toFixed(2)} ${last}`;
    box.classList.toggle('bad', z !== 1);
  };
  const opts = { capture: true, passive: true } as const;
  window.addEventListener('pointerdown', (e) => {
    stats.down++;
    dot(e);
    stats.maxPointers = Math.max(stats.maxPointers, dots.size);
    render(e.pointerType);
  }, opts);
  window.addEventListener('pointermove', (e) => dots.has(e.pointerId) && dot(e), opts);
  window.addEventListener('pointerup', (e) => {
    stats.up++;
    drop(e);
    render();
  }, opts);
  window.addEventListener('pointercancel', (e) => {
    stats.cancel++;
    drop(e);
    render('CANCEL');
  }, opts);
  window.visualViewport?.addEventListener('resize', () => render());
  render();
}
