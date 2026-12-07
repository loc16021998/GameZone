/**
 * LEVEL 61 — "Kéo Khóa Cặp" (16 s)  · physics  · content update (61–64)
 *
 * Late for school: zip the backpack. DRAG to the right ANYWHERE on the screen (one thumb, low on the phone): the pull
 * follows the finger's horizontal movement (relative drag), only x counts.
 *
 * The trick (one): the zipper runs smooth and you can go fast… except ONE spot with a loose thread 🧵 sticking out
 * (and the teeth there drawn red). Crossing that spot faster than a calm speed → it snags (lose). Slow down there.
 *
 * Fair: the thread is always visible and the risky stretch is marked; the speed is the finger's own speed move by move
 * (lightly smoothed) and starts afresh when the pull enters the thread's stretch, so slowing down right before it
 * counts (an average that still held the fast part before it used to snag careful players); jumping the whole stretch
 * in one move is still too fast. The pull stays where you leave it (letting go never resets); the speed bar shows it.
 * Near miss: a snag while only a little over the calm speed (≤ 1.35×).
 * Tags: zip.snag · zip.slow
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  drag: string;
  slow: string;
  snag: string;
  done: string;
  soClose: string;
}

const TUNE = {
  CALM_V: 170, // px/s: the safe speed over the thread
  SNAG_W: 34, // px: the risky stretch around the thread
};

export default defineLevel<S, typeof TUNE>({
  id: '61-zipper-snag',
  mechanic: 'physics',
  tune: TUNE,
  timeLimit: 16,
  strings: {
    vi: {
      title: 'Kéo Khóa Cặp',
      instruction: 'Vuốt sang phải (ở đâu cũng được) để kéo khóa cặp kịp giờ học!',
      hints: [
        'Khóa kéo này trơn tru lắm, chỉ có một chỗ hơi khó tính.',
        'Thấy sợi chỉ thò ra thì đi chậm lại một chút.',
        'Kéo nhanh ở đoạn trơn, tới đoạn có sợi chỉ thì nhích thật chậm.',
      ],
      drag: 'Kéo khóa 👉',
      slow: 'Chậm lại!',
      snag: 'KẸT! Sợi chỉ cuốn vào khóa 😫',
      done: 'Kéo xong, đi học thôi! 🎒',
      soClose: '😱 Chỉ cần chậm hơn chút xíu!',
    },
    en: {
      title: 'Zip the Backpack',
      instruction: 'Swipe right (anywhere) to zip the backpack before school!',
      hints: [
        'This zipper is smooth, except for one fussy spot.',
        'See a loose thread sticking out? Slow down a little there.',
        'Go fast on the smooth part, inch slowly across the thread.',
      ],
      drag: 'Drag 👉',
      slow: 'Slow down!',
      snag: 'STUCK! The thread got caught 😫',
      done: 'Zipped, off to school! 🎒',
      soClose: '😱 Just a hair slower!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const x0 = 40;
    const x1 = W - 40;
    const y = H * 0.48;
    const threadX = x0 + (x1 - x0) * (0.45 + Math.random() * 0.3); // 45–75 % along
    let px = x0; // the pull
    let grabId: number | null = null;
    let lastX = 0; // the finger's previous x (relative drag)
    let lastT = 0; // time of the previous move
    let speed = 0;
    let done = false;
    const inSnag = (x: number) => Math.abs(x - threadX) <= T.SNAG_W / 2;
    const progress = () => (px - x0) / (x1 - x0);

    ctx.onTouch('down', (p, id) => {
      if (done || ctx.over || grabId !== null) return;
      // any finger, anywhere: a one-thumb drag from the bottom of the phone works
      grabId = id;
      lastX = p.x;
      lastT = ctx.time;
      speed = 0;
    });
    ctx.onTouch('move', (p: Vec, id) => {
      if (done || ctx.over || id !== grabId) return;
      const nx = clamp(px + (p.x - lastX), px, x1); // a zipper only closes: it never goes back
      lastX = p.x;
      if (nx === px) return;
      // the finger's speed for this move (one frame at least), lightly smoothed; it starts afresh on entering the
      // thread's stretch: only how you move THERE counts
      const dt = Math.max(1 / 60, ctx.time - lastT);
      lastT = ctx.time;
      const inst = (nx - px) / dt;
      const entering = !inSnag(px) && (inSnag(nx) || nx > threadX + T.SNAG_W / 2) && px < threadX;
      speed = entering ? inst : 0.5 * speed + 0.5 * inst;
      const crosses = inSnag(nx) || (px < threadX - T.SNAG_W / 2 && nx > threadX + T.SNAG_W / 2);
      if (crosses && speed > T.CALM_V) {
        px = Math.min(nx, threadX);
        done = true;
        grabId = null;
        audio.play('crash', { vol: 0.5 });
        haptics.fire('bump');
        const near = speed <= T.CALM_V * 1.35;
        fx.text(W / 2, H * 0.36, s.snag, C.red, 18);
        if (near) fx.text(W / 2, H * 0.36 + 26, s.soClose, C.purple, 14);
        return ctx.lose({ tag: 'zip.snag', closeness: near ? 0.9 : 0.3 + 0.4 * progress(), focus: { x: threadX, y } });
      }
      px = nx;
      if (px >= x1) {
        done = true;
        grabId = null;
        audio.play('whoosh');
        fx.text(W / 2, H * 0.36, s.done, C.green, 18);
        ctx.win({ x: x1, y });
      }
    });
    ctx.onTouch('up', (_p, id) => {
      if (id === grabId) grabId = null; // the pull stays where it is (and a cancelled touch is just a let-go)
    });

    return {
      update() {
        // the speed shown decays when the finger stops
        if (grabId === null) speed = 0;
      },
      render(g) {
        g.fillStyle = '#f6efe4';
        g.fillRect(0, 0, W, H);
        // the backpack
        g.fillStyle = '#5b7bd5';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, 20, H * 0.3, W - 40, H * 0.36, 30);
        g.fill();
        g.stroke();
        // the teeth: closed (left of the pull) / open; the risky stretch drawn red
        for (let x = x0; x <= x1; x += 8) {
          const risky = inSnag(x);
          g.fillStyle = risky ? C.red : x < px ? '#d9d9d9' : '#b8c3e6';
          g.fillRect(x - 2, y - (x < px ? 3 : 9), 4, x < px ? 6 : 18);
        }
        // the loose thread
        text(g, '🧵', threadX, y - 26, 22, C.ink);
        g.strokeStyle = '#f2d16b';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(threadX, y - 4);
        g.quadraticCurveTo(threadX + 10, y - 14, threadX + 4, y - 22);
        g.stroke();
        // the pull
        g.fillStyle = grabId !== null ? '#ffd65c' : C.yellow;
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, px - 14, y - 22, 28, 44, 8);
        g.fill();
        g.stroke();
        // speed bar: green while calm
        const k = clamp(speed / (T.CALM_V * 2), 0, 1);
        g.fillStyle = 'rgba(45,34,53,0.15)';
        rr(g, 40, H * 0.72, W - 80, 14, 7);
        g.fill();
        g.fillStyle = speed > T.CALM_V ? C.red : C.green;
        rr(g, 40, H * 0.72, (W - 80) * k, 14, 7);
        g.fill();
        g.fillStyle = C.ink;
        g.fillRect(40 + (W - 80) * 0.5 - 1, H * 0.72 - 4, 2, 22); // the calm limit
        text(g, inSnag(px + 20) ? s.slow : s.drag, W / 2, H * 0.78, 16, inSnag(px + 20) ? C.red : C.ink);
        const mood: Mood = ctx.over && done ? (progress() >= 1 ? 'happy' : 'cry') : grabId !== null ? 'focus' : 'nervous';
        drawBoy(g, 40, H * 0.93, 0.26, mood);
      },
      timeoutReason() {
        return { tag: 'zip.slow', closeness: progress() >= 0.85 ? 0.9 : 0.3 };
      },
      debug: () => ({
        px: Math.round(px),
        x0,
        x1: Math.round(x1),
        y: Math.round(y),
        threadX: Math.round(threadX),
        snagW: T.SNAG_W,
        calm: T.CALM_V,
        speed: Math.round(speed),
        grabbed: grabId !== null,
        progress: +progress().toFixed(3),
        H: Math.round(H),
      }),
    };
  },
});
