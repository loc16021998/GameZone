import { drawBoy, type Mood } from '../characters/Boy';
import { el } from './dom';
import { look } from '../systems/Locker';

/** Small animated canvas of the kid's face for overlays. Call stop() when removing it. */
export function boyFace(mood: Mood, size = 110): { el: HTMLCanvasElement; stop: () => void } {
  const c = el('canvas', 'boy-face');
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  c.width = c.height = size * dpr;
  c.style.width = c.style.height = `${size}px`;
  const g = c.getContext('2d')!;
  let raf = 0;
  const loop = () => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, size, size);
    // a hat sticks out above the head: shrink + lower the face a bit so it isn't clipped
    const top = look.hat?.anchor === 'top';
    drawBoy(g, size / 2, size / 2 + (top ? 14 : 6), size / (top ? 140 : 115), mood, { body: false, hat: look.hat });
    raf = requestAnimationFrame(loop);
  };
  loop();
  return { el: c, stop: () => cancelAnimationFrame(raf) };
}
