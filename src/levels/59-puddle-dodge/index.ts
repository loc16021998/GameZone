/**
 * LEVEL 59 — "Né Vũng Nước Mưa" (18 s)  · timing  · content update (3/4)
 *
 * Running to school after the rain, 3 lanes. Rows of obstacles come down; tap ◀ / ▶ (bottom corners, one thumb) to
 * change lane. A puddle (blue, with ripple rings) splashes you. Dry leaf piles are safe to run through.
 *
 * The trick (one): from the 6th row, some leaf piles have RIPPLE rings around them: a puddle hidden under the leaves.
 * Rows always leave a safe lane, and often that safe lane is a plain leaf pile (you must trust the dry leaves and
 * distrust the rippled ones).
 *
 * Fair: rows come on a steady beat; every row has a safe lane reachable with one tap from the lane you could be in;
 * a lane change is instant; the ripple rings are always drawn on a hidden puddle.
 * Near miss: a splash on one of the last 2 rows.
 * Tags: puddle.splash · puddle.hidden (a "fooled" bait) · puddle.slow
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  left: string;
  right: string;
  splash: string;
  hidden: string;
  school: string;
  soClose: string;
}

const TUNE = {
  ROWS: 10,
  ROW_T: 1.05, // s between two rows reaching the kid
  FALL_T: 1.6, // s a row takes from the top to the kid
  HIDDEN_FROM: 5, // row index from which hidden puddles may appear
};

/** 0 = empty, 1 = puddle, 2 = dry leaves (safe), 3 = leaves over a puddle (ripples) */
type Cell = 0 | 1 | 2 | 3;

export default defineLevel<S, typeof TUNE>({
  id: '59-puddle-dodge',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 18,
  strings: {
    vi: {
      title: 'Né Vũng Nước Mưa',
      instruction: 'Bấm ◀ ▶ đổi làn, né vũng nước để tới trường khô ráo!',
      hints: [
        'Không phải đống lá nào cũng khô ráo như vẻ ngoài.',
        'Lá khô thì cứ chạy qua. Nhìn kỹ xem quanh đống lá có gì gợn không.',
        'Đống lá có vòng gợn nước là vũng nước bị che. Lá không gợn mới an toàn.',
      ],
      left: '◀',
      right: '▶',
      splash: 'TÕM! Ướt hết giày 😭',
      hidden: 'Dưới lá là vũng nước! 😭',
      school: '🏫 Tới trường khô ráo!',
      soClose: '😱 Cổng trường ngay trước mặt!',
    },
    en: {
      title: 'Dodge the Puddles',
      instruction: 'Tap ◀ ▶ to switch lanes and reach school with dry shoes!',
      hints: [
        'Not every leaf pile is as dry as it looks.',
        'Dry leaves are fine to run through. Look closely for ripples around them.',
        'Leaves with ripple rings hide a puddle. Leaves without ripples are safe.',
      ],
      left: '◀',
      right: '▶',
      splash: 'SPLASH! Soaked shoes 😭',
      hidden: 'A puddle under the leaves! 😭',
      school: '🏫 Made it with dry shoes!',
      soClose: '😱 The school gate was right there!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    // the course: every row has ≥ 1 safe cell (empty or dry leaves); hidden puddles only from HIDDEN_FROM on
    const rows: Cell[][] = [];
    for (let r = 0; r < T.ROWS; r++) {
      const safe = Math.floor(Math.random() * 3);
      const late = r >= T.HIDDEN_FROM;
      const row = [0, 1, 2].map((i): Cell => {
        if (i === safe) return Math.random() < (late ? 0.6 : 0.4) ? 2 : 0;
        // a blocked cell: a puddle, or (late) leaves over a puddle
        return late && Math.random() < 0.5 ? 3 : 1;
      });
      // at least one hidden puddle in the late rows so the trick always shows up
      if (r === T.HIDDEN_FROM && !row.includes(3)) row[(safe + 1) % 3] = 3;
      rows.push(row);
    }
    let lane = 1;
    let t = 0; // course time
    let passed = 0;
    let done = false;
    const laneX = (i: number) => W / 2 + (i - 1) * 104;
    const kidY = H * 0.66;
    type Box = { x: number; y: number; w: number; h: number };
    const leftB: Box = { x: 16, y: H * 0.8, w: W / 2 - 24, h: 76 };
    const rightB: Box = { x: W / 2 + 8, y: H * 0.8, w: W / 2 - 24, h: 76 };
    const inR = (p: Vec, r: Box) => p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6;
    /** when row r reaches the kid (course time) */
    const hitAt = (r: number) => T.FALL_T + r * T.ROW_T;
    const rowY = (r: number) => kidY - ((hitAt(r) - t) / T.FALL_T) * (kidY - H * 0.12);

    ctx.on('down', (p) => {
      if (done || ctx.over) return;
      if (inR(p, leftB) && lane > 0) lane--;
      else if (inR(p, rightB) && lane < 2) lane++;
      else return;
      audio.play('whoosh', { vol: 0.4 });
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        t += dt;
        while (passed < T.ROWS && t >= hitAt(passed)) {
          const cell = rows[passed][lane];
          if (cell === 1 || cell === 3) {
            done = true;
            const near = passed >= T.ROWS - 2;
            audio.play('slip');
            haptics.fire('bump');
            fx.text(W / 2, H * 0.4, cell === 3 ? s.hidden : s.splash, C.red, 18);
            if (near) fx.text(W / 2, H * 0.4 + 26, s.soClose, C.purple, 14);
            if (cell === 3) ctx.cue('reverse_trap');
            return ctx.lose({ tag: cell === 3 ? 'puddle.hidden' : 'puddle.splash', closeness: near ? 0.9 : 0.2 + (0.5 * passed) / T.ROWS, focus: { x: laneX(lane), y: kidY } });
          }
          passed++;
          audio.play('tick', { vol: 0.3 });
        }
        if (passed >= T.ROWS && t >= hitAt(T.ROWS - 1) + 0.5) {
          done = true;
          fx.text(W / 2, H * 0.4, s.school, C.green, 20);
          ctx.win({ x: laneX(lane), y: kidY });
        }
      },
      render(g) {
        g.fillStyle = '#cfd8dc';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#b0bec5';
        for (let i = 0; i < 2; i++) g.fillRect(laneX(i) + 50, 0, 4, H * 0.76);
        // the school gate after the last row
        const gateY = rowY(T.ROWS) ;
        if (gateY > -40) text(g, '🏫', W / 2, gateY, 40, C.ink);
        for (let r = passed; r < T.ROWS; r++) {
          const y = rowY(r);
          if (y < -40 || y > H) continue;
          rows[r].forEach((cell, i) => {
            const x = laneX(i);
            if (cell === 1 || cell === 3) {
              g.fillStyle = '#5dade2';
              g.beginPath();
              g.ellipse(x, y, 42, 18, 0, 0, Math.PI * 2);
              g.fill();
            }
            if (cell === 1 || cell === 3) {
              // ripple rings: THE sign of water (also around leaves). Dark and thick enough to read at a glance on a
              // phone (thin white rings on light blue were nearly invisible), two rings, the outer one past the leaves.
              for (let n = 0; n < 2; n++) {
                const k = (ctx.time * 1.2 + i * 0.3 + n * 0.5) % 1;
                g.strokeStyle = `rgba(21,101,168,${0.9 - k * 0.6})`;
                g.lineWidth = 3;
                g.beginPath();
                g.ellipse(x, y, 30 + k * 22, 12 + k * 9, 0, 0, Math.PI * 2);
                g.stroke();
              }
            }
            if (cell === 2 || cell === 3) {
              g.fillStyle = '#a0522d';
              g.beginPath();
              g.ellipse(x, y, 34, 14, 0, 0, Math.PI * 2);
              g.fill();
              text(g, '🍂', x, y - 2, 22, C.ink);
            }
          });
        }
        drawBoy(g, laneX(lane), kidY + 30, 0.3, (ctx.over && done ? (passed >= T.ROWS ? 'happy' : 'cry') : 'focus') as Mood);
        for (const [b, label] of [[leftB, s.left], [rightB, s.right]] as const) {
          g.fillStyle = C.teal;
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, b.x, b.y, b.w, b.h, 24);
          g.fill();
          g.stroke();
          text(g, label, b.x + b.w / 2, b.y + b.h / 2 + 1, 30, C.white, { stroke: C.ink, strokeWidth: 4 });
        }
      },
      timeoutReason() {
        return { tag: 'puddle.slow', closeness: 0.3 };
      },
      debug: () => ({
        lane,
        passed,
        t: +t.toFixed(3),
        next: passed < T.ROWS ? rows[passed].join('') : '',
        nextIn: passed < T.ROWS ? +(hitAt(passed) - t).toFixed(3) : 0,
        course: rows.map((r) => r.join('')).join('|'),
        leftX: Math.round(leftB.x + leftB.w / 2),
        rightX: Math.round(rightB.x + rightB.w / 2),
        btnY: Math.round(leftB.y + leftB.h / 2),
        btnTop: Math.round(leftB.y),
        H: Math.round(H),
      }),
    };
  },
});
