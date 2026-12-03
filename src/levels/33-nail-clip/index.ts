/**
 * LEVEL 33 — "Cắt Móng Tay Chưa Mọc Dài Hết Cỡ" (12 s)  · timing
 *
 * Three short nails. The clipper's blade line sweeps up and down over each nail.
 * TAP to cut when the line is on the WHITE tip. On the PINK part = ouch (lose).
 * Trap: keep your finger down too long (squeezing) and the clipper flips around — the line sweeps
 * the other way, faster — and the cut happens when you finally release.
 * Each nail is shorter than the previous one (a thinner white band).
 *
 * Touch edge cases: the cut happens on RELEASE (that's how a clipper works) wherever the finger is;
 * a cancelled pointer (system gesture) cancels the squeeze without cutting.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  ouch: string;
  snip: string;
  flip: string;
  nail: string;
}

const TUNE = {
  NAILS: 3,
  SWEEP: 1.2, // seconds for the line to cross the nail once
  WHITE: 0.3, // white band (fraction of the nail height) of the first nail…
  SHRINK: 0.07, // … each next nail is this much shorter
  SQUEEZE: 0.45, // holding longer than this flips the clipper
  FLIP_SPEED: 1.6, // sweep speed multiplier once flipped
};

export default defineLevel<S, typeof TUNE>({
  id: '33-nail-clip',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 12,
  strings: {
    vi: {
      title: 'Cắt Móng Tay Chưa Mọc Dài Hết Cỡ',
      instruction: 'CHẠM để cắt khi vạch nằm trên phần móng TRẮNG!',
      hints: ['Phần hồng là thịt. Đừng.', 'Chạm nhanh rồi thả. Giữ lâu là cái kềm tự xoay ngược đấy.', 'Móng sau ngắn hơn móng trước: canh kỹ hơn.'],
      ouch: 'ÁI DA!!!',
      snip: 'tách!',
      flip: '⟲ kềm xoay!',
      nail: 'móng {n}/{t}',
    },
    en: {
      title: 'Clipping Nails That Are Not Long Yet',
      instruction: 'TAP to cut when the line is on the WHITE tip!',
      hints: ['The pink part is skin. Don\'t.', 'Quick tap and release. Hold too long and the clipper flips around.', 'Each nail is shorter than the last: aim more carefully.'],
      ouch: 'OUCH!!!',
      snip: 'snip!',
      flip: '⟲ flipped!',
      nail: 'nail {n}/{t}',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const nail = { x: W / 2 - 70, y: H * 0.26, w: 140, h: 170 };
    let cut = 0;
    let pos = 0; // 0 = nail tip (top) … 1 = base
    let dir = 1;
    let downT = -1;
    let flipped = false;
    let flash = 0;
    const white = () => Math.max(0.12, T.WHITE - cut * T.SHRINK);
    const lineY = () => nail.y + pos * nail.h;

    ctx.on('down', () => {
      if (downT < 0) downT = 0;
    });
    ctx.on('up', () => {
      if (downT < 0 || ctx.over) return;
      downT = -1;
      flipped = false;
      audio.play('shutter');
      if (pos <= white()) {
        cut++;
        flash = 0.25;
        haptics.fire('tap');
        fx.text(W / 2 + 90, lineY(), s.snip, C.teal, 18);
        if (cut >= T.NAILS) return ctx.win({ x: W / 2, y: lineY() });
        pos = 0.95;
        dir = -1;
        return;
      }
      haptics.fire('fail');
      fx.text(W / 2, nail.y - 30, s.ouch, C.red, 30);
      // just past the edge of the white = so close
      const miss = pos - white();
      ctx.lose({ tag: 'nail.ouch', closeness: clamp(cut / T.NAILS + (miss < 0.06 ? 0.55 : 0.1), 0, 0.95), focus: { x: W / 2, y: lineY() } });
    });

    return {
      update(dt) {
        flash = Math.max(0, flash - dt);
        if (ctx.over) return;
        if (downT >= 0) {
          downT += dt;
          if (!flipped && downT > T.SQUEEZE) {
            flipped = true;
            dir = -dir;
            audio.play('flip');
            fx.text(W / 2, nail.y + nail.h + 30, s.flip, C.purple, 16);
          }
        }
        pos += (dir * dt * (flipped ? T.FLIP_SPEED : 1)) / T.SWEEP;
        if (pos > 1) (pos = 1, (dir = -1));
        if (pos < 0) (pos = 0, (dir = 1));
      },
      render(g) {
        g.fillStyle = '#fdf1e7';
        g.fillRect(0, 0, W, H);
        // the finger
        g.fillStyle = C.skin;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, nail.x - 30, nail.y - 20, nail.w + 60, H * 0.6, 70);
        g.fill();
        g.stroke();
        // nail: white tip + pink bed
        const wh = white() * nail.h;
        g.fillStyle = '#ffb3c1';
        rr(g, nail.x, nail.y, nail.w, nail.h, 40);
        g.fill();
        g.stroke();
        g.fillStyle = C.white;
        g.save();
        g.beginPath();
        g.rect(nail.x, nail.y, nail.w, wh);
        g.clip();
        rr(g, nail.x, nail.y, nail.w, nail.h, 40);
        g.fill();
        g.restore();
        g.strokeStyle = 'rgba(45,34,53,0.3)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(nail.x + 6, nail.y + wh);
        g.lineTo(nail.x + nail.w - 6, nail.y + wh);
        g.stroke();
        // blade line
        const ly = lineY();
        g.strokeStyle = flipped ? C.purple : C.red;
        g.lineWidth = 4;
        g.setLineDash([10, 6]);
        g.beginPath();
        g.moveTo(nail.x - 40, ly);
        g.lineTo(nail.x + nail.w + 40, ly);
        g.stroke();
        g.setLineDash([]);
        // clipper
        g.fillStyle = '#b9bec7';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, nail.x + nail.w + 34, ly - 10, 70, 20, 8);
        g.fill();
        g.stroke();
        if (flash > 0) {
          g.fillStyle = `rgba(60,198,179,${flash * 2})`;
          g.fillRect(0, 0, W, H);
        }
        text(g, s.nail.replace('{n}', String(Math.min(cut + 1, T.NAILS))).replace('{t}', String(T.NAILS)), W / 2, nail.y - 40, 16, C.ink);
        const mood: Mood = ctx.over && cut < T.NAILS ? 'cry' : downT > 0.2 ? 'nervous' : 'focus';
        drawBoy(g, W / 2, H * 0.9, 0.5, mood);
      },
      timeoutReason() {
        return { tag: 'nail.slow', closeness: clamp(cut / T.NAILS, 0, 0.8) };
      },
      debug: () => ({ pos: +pos.toFixed(3), white: +white().toFixed(3), cut, flipped, dir }),
    };
  },
});
