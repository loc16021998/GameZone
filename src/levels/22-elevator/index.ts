/**
 * LEVEL 22 — "Bấm Thang Máy Giờ Cao Điểm" (10 s)  · misdirection
 *
 * Press floor 18 before the doors close. The panel is a mess (1, 5, 19, 81, 18, 88, …).
 * Traps:
 *   - the lights flicker every ~1.5 s; in the dark, 18 and 81 SWAP places
 *   - the "▶◀ ĐÓNG CỬA" button shakes and glows, begging to be pressed
 * Wrong floor / close button = lose. 81 = "so close" (near miss).
 *
 * Fairness / touch edge cases: taps during the 0.15 s blackout are ignored (no unfair swap under
 * your finger); taps in the gaps between buttons do nothing; one tap = one press (finger-down).
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rand, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  close: string;
  open: string;
  goal: string;
  wrong: string;
  dark: string;
}

const TUNE = {
  FLICK_MIN: 1.2,
  FLICK_MAX: 1.8,
  DARK: 0.15, // blackout duration (taps ignored)
};

const FLOORS = [1, 5, 19, 81, 18, 7, 12, 3, 88, 10, 16, 8];

export default defineLevel<S, typeof TUNE>({
  id: '22-elevator',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 10,
  strings: {
    vi: {
      title: 'Bấm Thang Máy Giờ Cao Điểm',
      instruction: 'Bấm TẦNG 18 trước khi cửa đóng!',
      hints: ['18 và 81 trông giống nhau lắm đấy.', 'Đèn chớp xong thì nhìn lại vị trí số 18.', 'Nút đang rung kia không phải bạn của cậu.'],
      close: '▶◀ ĐÓNG',
      open: '◀▶ MỞ',
      goal: '🎯 Tầng 18',
      wrong: 'Tầng {n}?!',
      dark: '…',
    },
    en: {
      title: 'Rush-Hour Elevator',
      instruction: 'Press FLOOR 18 before the doors close!',
      hints: ['18 and 81 look very much alike.', 'After the lights flicker, find 18 again.', 'The shaking button is not your friend.'],
      close: '▶◀ CLOSE',
      open: '◀▶ OPEN',
      goal: '🎯 Floor 18',
      wrong: 'Floor {n}?!',
      dark: '…',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    // shuffled panel, but 18 and 81 never start next to each other's obvious spot
    const order = [...FLOORS].sort(() => Math.random() - 0.5);
    const cols = 3;
    const bw = 74;
    const bh = 56;
    const gap = 12;
    const px = W / 2 - (cols * bw + (cols - 1) * gap) / 2;
    const py = H * 0.3;
    const slot = (i: number) => ({ x: px + (i % cols) * (bw + gap), y: py + Math.floor(i / cols) * (bh + gap) });
    const rows = Math.ceil(order.length / cols);
    const closeBtn = { x: px, y: py + rows * (bh + gap) + 6, w: cols * bw + (cols - 1) * gap, h: 54 };
    const openBtn = { x: px, y: closeBtn.y + closeBtn.h + 10, w: closeBtn.w, h: 40 };
    let flickT = rand(T.FLICK_MIN, T.FLICK_MAX);
    let dark = 0;
    let swaps = 0;
    let pressed: number | null = null;
    const inRect = (p: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }) =>
      p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

    ctx.on('down', (p) => {
      if (dark > 0) {
        audio.play('tick', { pitch: 0.6 });
        return; // blackout: ignored, never unfair
      }
      if (inRect(p, closeBtn)) {
        ctx.cue('reverse_trap'); // the "close" button trap
        return ctx.lose({ tag: 'elevator.close', closeness: 0.4, focus: { x: W / 2, y: closeBtn.y + 20 } });
      }
      if (inRect(p, openBtn)) {
        audio.play('beep', { pitch: 0.8 });
        fx.text(W / 2, openBtn.y - 10, '🚪', C.ink, 20);
        return;
      }
      for (let i = 0; i < order.length; i++) {
        const sl = slot(i);
        if (inRect(p, { x: sl.x, y: sl.y, w: bw, h: bh })) {
          pressed = order[i];
          audio.play('beep');
          if (order[i] === 18) {
            haptics.fire('tap');
            return ctx.win({ x: sl.x + bw / 2, y: sl.y + bh / 2 });
          }
          fx.text(sl.x + bw / 2, sl.y - 6, s.wrong.replace('{n}', String(order[i])), C.red, 18);
          return ctx.lose({ tag: order[i] === 81 ? 'elevator.81' : 'elevator.wrong', closeness: order[i] === 81 ? 0.9 : 0.3, focus: { x: sl.x + bw / 2, y: sl.y + bh / 2 } });
        }
      }
    });

    return {
      update(dt) {
        if (ctx.over) return;
        if (dark > 0) {
          dark -= dt;
          if (dark <= 0) {
            // the swap happened in the dark
            const a = order.indexOf(18);
            const b = order.indexOf(81);
            [order[a], order[b]] = [order[b], order[a]];
            swaps++;
          }
          return;
        }
        flickT -= dt;
        if (flickT <= 0) {
          flickT = rand(T.FLICK_MIN, T.FLICK_MAX);
          dark = T.DARK;
          audio.play('buzz', { vol: 0.5 });
        }
      },
      render(g) {
        const frac = clamp(ctx.time / ctx.timeLimit, 0, 1);
        g.fillStyle = '#cfd6de';
        g.fillRect(0, 0, W, H);
        // the doors closing from both sides
        const gapW = (1 - frac) * W * 0.5;
        g.fillStyle = '#9aa5b1';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, -10, 40, W / 2 - gapW / 2 + 10, H * 0.22, 4);
        g.fill();
        g.stroke();
        rr(g, W / 2 + gapW / 2, 40, W / 2 - gapW / 2 + 10, H * 0.22, 4);
        g.fill();
        g.stroke();
        text(g, s.goal, W / 2, 40 + H * 0.11, 18, C.ink);
        // panel
        g.fillStyle = '#4a5563';
        rr(g, px - 16, py - 16, closeBtn.w + 32, openBtn.y + openBtn.h - py + 32, 16);
        g.fill();
        g.stroke();
        for (let i = 0; i < order.length; i++) {
          const sl = slot(i);
          g.fillStyle = pressed === order[i] ? C.yellow : '#eef1f4';
          rr(g, sl.x, sl.y, bw, bh, 12);
          g.fill();
          g.stroke();
          text(g, String(order[i]), sl.x + bw / 2, sl.y + bh / 2 + 1, 24, C.ink);
        }
        // the tempting CLOSE button: shakes + glows
        const sh = Math.sin(ctx.time * 40) * 3;
        g.fillStyle = `rgba(255,93,93,${0.75 + Math.sin(ctx.time * 8) * 0.25})`;
        rr(g, closeBtn.x + sh, closeBtn.y, closeBtn.w, closeBtn.h, 14);
        g.fill();
        g.stroke();
        text(g, s.close, W / 2 + sh, closeBtn.y + closeBtn.h / 2 + 1, 20, C.white, { stroke: C.ink, strokeWidth: 4 });
        g.fillStyle = '#eef1f4';
        rr(g, openBtn.x, openBtn.y, openBtn.w, openBtn.h, 12);
        g.fill();
        g.stroke();
        text(g, s.open, W / 2, openBtn.y + openBtn.h / 2 + 1, 15, C.ink);
        // the kid, hurrying
        const mood: Mood = ctx.over ? (pressed === 18 ? 'happy' : 'cry') : frac > 0.6 ? 'panic' : 'nervous';
        drawBoy(g, W - 50, H - 70, 0.55, mood);
        // blackout
        if (dark > 0) {
          g.fillStyle = 'rgba(10,8,20,0.9)';
          g.fillRect(0, 0, W, H);
          text(g, s.dark, W / 2, H / 2, 30, C.white);
        }
      },
      timeoutReason() {
        return { tag: 'elevator.late', closeness: 0.2 };
      },
      debug: () => {
        const i = order.indexOf(18);
        const j = order.indexOf(81);
        const a = slot(i);
        const b = slot(j);
        return { dark: dark > 0, swaps, x18: Math.round(a.x + bw / 2), y18: Math.round(a.y + bh / 2), x81: Math.round(b.x + bw / 2), y81: Math.round(b.y + bh / 2), closeX: Math.round(closeBtn.x + closeBtn.w / 2), closeY: Math.round(closeBtn.y + closeBtn.h / 2) };
      },
    };
  },
});
