/**
 * LEVEL 34 — "Gấp Chăn Màn Gọn Gàng Trước Khi Bị Kiểm Tra Phòng" (14 s)  · physics
 *
 * SWIPE each of the 4 blanket corners toward the middle, one at a time.
 * Trap: the 4th corner folded with a hard, fast swipe makes all the other corners spring open again
 * (they're only lightly tucked). Gentle and steady for the last one.
 * The room inspection arrives when the time runs out.
 *
 * Touch edge cases: a swipe counts only if it starts on an unfolded corner and travels far enough
 * toward the centre; the force is the swipe's average speed (one jittery frame doesn't count);
 * a cancelled swipe folds nothing.
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  boing: string;
  neat: string;
  gentle: string;
  inspector: string;
}

const TUNE = {
  CORNER_R: 56, // a swipe must start this close to an unfolded corner
  MIN_DIST: 60, // and travel at least this far toward the centre
  HARD: 900, // average speed (px/s) of a "hard" swipe: too hard for the 4th corner
};

export default defineLevel<S, typeof TUNE>({
  id: '34-fold-blanket',
  mechanic: 'physics',
  tune: TUNE,
  timeLimit: 14,
  strings: {
    vi: {
      title: 'Gấp Chăn Gọn Gàng Trước Giờ Kiểm Tra Phòng',
      instruction: 'VUỐT từng góc chăn vào giữa!',
      hints: ['Vuốt từ góc vào tâm chăn.', 'Góc cuối cùng mà vuốt mạnh là bung hết.', 'Ba góc đầu vuốt thoải mái, góc cuối vuốt chậm và nhẹ.'],
      boing: 'BUNG HẾT RỒI!',
      neat: 'Vuông vức!',
      gentle: 'nhẹ thôi…',
      inspector: 'Kiểm tra phòng!',
    },
    en: {
      title: 'Fold the Blanket Before Room Inspection',
      instruction: 'SWIPE each blanket corner into the middle!',
      hints: ['Swipe from a corner to the centre.', 'A hard swipe on the last corner pops them all open.', 'The first three any way you like, the last one slow and gentle.'],
      boing: 'IT ALL POPPED OPEN!',
      neat: 'Perfectly square!',
      gentle: 'gently…',
      inspector: 'Room inspection!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const b = { x: 40, y: H * 0.22, w: W - 80, h: H * 0.46 };
    const centre = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const corners = [
      { x: b.x, y: b.y },
      { x: b.x + b.w, y: b.y },
      { x: b.x, y: b.y + b.h },
      { x: b.x + b.w, y: b.y + b.h },
    ];
    const folded = [false, false, false, false];
    let swipe: { i: number; x: number; y: number; t: number } | null = null;
    let pops = 0;
    let done = false;
    let doneT = 0;
    let shake = 0;
    const count = () => folded.filter(Boolean).length;

    ctx.on('down', (p) => {
      for (let i = 0; i < 4; i++) {
        if (!folded[i] && Math.hypot(p.x - corners[i].x, p.y - corners[i].y) < T.CORNER_R) {
          swipe = { i, x: p.x, y: p.y, t: ctx.time };
          return;
        }
      }
    });
    ctx.on('up', (p) => {
      const sw = swipe;
      swipe = null;
      if (!sw || done || ctx.over) return;
      const c = corners[sw.i];
      const toC = { x: centre.x - c.x, y: centre.y - c.y };
      const len = Math.hypot(toC.x, toC.y);
      const along = ((p.x - sw.x) * toC.x + (p.y - sw.y) * toC.y) / len; // distance toward the centre
      if (along < T.MIN_DIST) return;
      const speed = along / Math.max(0.05, ctx.time - sw.t);
      if (count() === 3 && speed > T.HARD) {
        // the last corner slammed in: everything springs open
        folded.fill(false);
        pops++;
        shake = 0.4;
        ctx.cue('physics_wobble', { pitch: 0.8 }); // a corner pops loose
        haptics.fire('bump');
        fx.text(centre.x, centre.y, s.boing, C.red, 22);
        return;
      }
      folded[sw.i] = true;
      audio.play('whoosh', { vol: 0.6 });
      if (count() === 4) {
        done = true;
        audio.play('sparkle');
        fx.text(centre.x, centre.y, s.neat, C.green, 24);
      }
    });

    return {
      update(dt) {
        shake = Math.max(0, shake - dt);
        if (done) {
          doneT += dt;
          if (doneT > 0.5 && !ctx.over) ctx.win(centre);
        }
      },
      render(g) {
        g.fillStyle = '#e9e4f3';
        g.fillRect(0, 0, W, H);
        // bed
        g.fillStyle = '#a7835f';
        rr(g, b.x - 20, b.y - 20, b.w + 40, b.h + 40, 16);
        g.fill();
        const sx = shake > 0 ? Math.sin(shake * 60) * 5 : 0;
        // the blanket: unfolded corners stick out, folded ones are tucked toward the centre
        g.save();
        g.translate(sx, 0);
        g.fillStyle = '#8fb8f0';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        g.beginPath();
        for (let i = 0; i < 4; i++) {
          const k = [0, 1, 3, 2][i];
          const c = corners[k];
          const f = folded[k] ? 0.55 : 0;
          const x = c.x + (centre.x - c.x) * f;
          const y = c.y + (centre.y - c.y) * f;
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.closePath();
        g.fill();
        g.stroke();
        for (let i = 0; i < 4; i++) {
          if (folded[i]) continue;
          g.fillStyle = 'rgba(255,255,255,0.6)';
          g.beginPath();
          g.arc(corners[i].x, corners[i].y, 14, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
        text(g, `${count()}/4`, centre.x, centre.y, 26, C.ink);
        if (count() === 3 && !done) text(g, s.gentle, centre.x, centre.y + 32, 14, C.purple);
        // inspector getting closer
        const k = clamp(ctx.time / ctx.timeLimit, 0, 1);
        drawAdult(g, W - 40 - k * 40, H * 0.86, 0.45, { eyes: k > 0.7 ? 'grumpy' : 'open', glasses: true, hair: 'gray' });
        if (k > 0.75 && !done) text(g, s.inspector, W - 90, H * 0.78, 13, C.red);
        const mood: Mood = ctx.over && !done ? 'cry' : done ? 'happy' : pops ? 'nervous' : 'focus';
        drawBoy(g, 60, H * 0.88, 0.5, mood);
      },
      timeoutReason() {
        // only the last corner missing = so close (0.87); otherwise the share folded
        return { tag: pops ? 'blanket.pop' : 'blanket.slow', closeness: count() === 3 ? 0.87 : count() / 4 };
      },
      debug: () => ({ folded: count(), pops, cx: Math.round(centre.x), cy: Math.round(centre.y), c0x: corners[0].x, c0y: Math.round(corners[0].y), c1x: corners[1].x, c1y: Math.round(corners[1].y), c2x: corners[2].x, c2y: Math.round(corners[2].y), c3x: corners[3].x, c3y: Math.round(corners[3].y) }),
    };
  },
});
