/**
 * LEVEL 65 — "Vẫy Xe Buýt Số 08" (16 s)  · timing  · content update (65–68)
 *
 * Three buses drive past the stop, right → left. Tap "VẪY XE" while bus 08 is inside the green stop zone (in front
 * of the 🚏 sign). The bus only stops if you wave while it is there.
 *
 * The trick (one): right before 08 comes bus 80, the same colour, the same digits swapped, and it beeps its horn.
 * Waving at it → "Đó là xe 80!" (a "fooled" bait). The number on the front, and on the stop sign, is the truth.
 *
 * Fair: the numbers are big on every bus; the stop sign shows "08"; the buses never overlap in the zone; the zone
 * is 100 px wide (≈ 0.7 s at 140 px/s); the button never moves.
 * Near miss: waving while 08 is just about to reach the zone (≤ NEAR px), or letting it pass the zone (missed).
 * Tags: bus.early · bus.wrong · bus.eighty (a "fooled" bait) · bus.missed
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  wave: string;
  stop: string;
  early: string;
  wrong: string;
  eighty: string;
  missed: string;
  ok: string;
  soClose: string;
}

const TUNE = {
  SPEED: 140, // px/s
  GAP: 2.2, // s between two buses entering
  START_T: 0.8, // s before the first bus enters
  ZONE: 100, // px: the stop zone width (the bus centre must be inside)
  NEAR: 60, // px before the zone: waving there is a near miss
};

/** the buses, in order: a plain one, the decoy 80, then yours (08) */
const LINE_COLORS = ['#5cb8ff', '#ff9f43', '#ff9f43'];
const BUS_W = 150;

export default defineLevel<S, typeof TUNE>({
  id: '65-bus-wave',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 16,
  strings: {
    vi: {
      title: 'Vẫy Xe Buýt Số 08',
      instruction: 'Vẫy tay khi xe số 08 vào đúng vùng xanh ở trạm!',
      hints: [
        'Xe nào bóp còi to cũng tưởng mình là xe của bạn.',
        'Đọc số trên đầu xe, đừng nhìn màu sơn.',
        'Xe 80 tới trước, cùng màu cam. Đợi xe 08 vào vùng xanh rồi vẫy.',
      ],
      wave: 'VẪY XE 🖐️',
      stop: '🚏 08',
      early: 'Xe 08 còn chưa tới trạm! 😅',
      wrong: 'Đâu phải xe 08! 😅',
      eighty: 'Đó là xe 80, khác tuyến! 🙃',
      missed: 'Xe 08 chạy mất rồi! 😭',
      ok: 'Xe 08 dừng đón bạn! 🚌',
      soClose: '😱 Suýt nữa là kịp xe rồi!',
    },
    en: {
      title: 'Catch Bus 08',
      instruction: 'Wave when bus 08 is inside the green stop zone!',
      hints: [
        'Every bus that honks thinks it is your bus.',
        'Read the number on the front, not the paint.',
        'Bus 80 comes first, same orange. Wave when 08 is in the green zone.',
      ],
      wave: 'WAVE 🖐️',
      stop: '🚏 08',
      early: "Bus 08 isn't at the stop yet! 😅",
      wrong: "That's not bus 08! 😅",
      eighty: "That's bus 80, another route! 🙃",
      missed: 'Bus 08 drove off! 😭',
      ok: 'Bus 08 stops for you! 🚌',
      soClose: '😱 You almost caught it!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const other = String(11 + Math.floor(Math.random() * 60)); // the plain bus: 11..70 (never 08 / 80)
    const nums = [other, '80', '08'];
    const roadY = H * 0.4;
    const zx = W / 2; // the stop zone centre
    let t = 0;
    let honked = false;
    let done = false;
    let stopped = -1; // the bus that stopped for you
    type Box = { x: number; y: number; w: number; h: number };
    const waveB: Box = { x: W / 2 - 120, y: H * 0.8, w: 240, h: 76 };
    const inR = (p: Vec, r: Box) => p.x >= r.x - 6 && p.x <= r.x + r.w + 6 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6;
    /** a bus centre x (it enters at W + BUS_W / 2) */
    const busX = (i: number) => W + BUS_W / 2 - Math.max(0, t - T.START_T - i * T.GAP) * T.SPEED;
    const inZone = (i: number) => Math.abs(busX(i) - zx) <= T.ZONE / 2;
    const lose = (tag: string, msg: string, c: number) => {
      done = true;
      fx.text(W / 2, H * 0.62, msg, C.red, 18);
      if (c >= 0.85) fx.text(W / 2, H * 0.62 + 26, s.soClose, C.purple, 14);
      ctx.lose({ tag, closeness: c, focus: { x: zx, y: roadY } });
    };

    ctx.on('down', (p) => {
      if (done || ctx.over || !inR(p, waveB)) return;
      if (inZone(2)) {
        done = true;
        stopped = 2;
        audio.play('ding');
        haptics.fire('tap');
        fx.text(W / 2, H * 0.62, s.ok, C.green, 18);
        return ctx.win({ x: zx, y: roadY });
      }
      if (inZone(1)) {
        ctx.cue('reverse_trap');
        return lose('bus.eighty', s.eighty, 0.55);
      }
      audio.play('error');
      if (inZone(0)) return lose('bus.wrong', s.wrong, 0.2);
      const gap = busX(2) - (zx + T.ZONE / 2); // px left before 08 enters the zone
      lose('bus.early', s.early, gap <= T.NEAR ? 0.9 : 0.3);
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        t += dt;
        if (!honked && inZone(1)) {
          honked = true;
          audio.play('beep', { vol: 0.6 }); // the decoy honks
        }
        if (busX(2) < zx - T.ZONE / 2) lose('bus.missed', s.missed, 0.9);
      },
      render(g) {
        g.fillStyle = '#dff3ff';
        g.fillRect(0, 0, W, H);
        // the road + the stop zone
        g.fillStyle = '#5b5566';
        g.fillRect(0, roadY - 50, W, 100);
        g.fillStyle = 'rgba(126,230,150,0.75)';
        g.fillRect(zx - T.ZONE / 2, roadY - 50, T.ZONE, 100);
        g.strokeStyle = C.green;
        g.lineWidth = 3;
        g.strokeRect(zx - T.ZONE / 2, roadY - 50, T.ZONE, 100);
        // the stop sign (the truth: 08)
        g.fillStyle = '#ffffff';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, zx - 44, roadY - 120, 88, 44, 12);
        g.fill();
        g.stroke();
        text(g, s.stop, zx, roadY - 98, 22, C.ink);
        // the buses
        nums.forEach((n, i) => {
          const x = i === stopped ? zx : busX(i);
          if (x > W + BUS_W / 2 || x < -BUS_W / 2) return;
          g.fillStyle = LINE_COLORS[i];
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, x - BUS_W / 2, roadY - 36, BUS_W, 64, 14);
          g.fill();
          g.stroke();
          g.fillStyle = '#e9f7ff';
          rr(g, x - BUS_W / 2 + 10, roadY - 28, 34, 24, 6); // the front window (the bus drives left)
          g.fill();
          g.fillStyle = '#ffffff';
          rr(g, x - 16, roadY - 31, 62, 36, 8);
          g.fill();
          g.stroke();
          text(g, n, x + 15, roadY - 12, 27, C.ink, { weight: 900 });
          text(g, '⚫', x - 45, roadY + 30, 16, C.ink);
          text(g, '⚫', x + 45, roadY + 30, 16, C.ink);
        });
        g.fillStyle = C.teal;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, waveB.x, waveB.y, waveB.w, waveB.h, 26);
        g.fill();
        g.stroke();
        text(g, s.wave, W / 2, waveB.y + waveB.h / 2 + 1, 22, C.white, { stroke: C.ink, strokeWidth: 4 });
        const mood: Mood = ctx.over && done ? (stopped === 2 ? 'happy' : 'cry') : inZone(2) ? 'focus' : 'nervous';
        drawBoy(g, 40, H * 0.93, 0.26, mood);
      },
      timeoutReason() {
        return { tag: 'bus.missed', closeness: 0.9 };
      },
      debug: () => ({
        x0: Math.round(busX(0)),
        x80: Math.round(busX(1)),
        x08: Math.round(busX(2)),
        in0: inZone(0),
        in80: inZone(1),
        in08: inZone(2),
        zoneL: Math.round(zx - T.ZONE / 2),
        zoneR: Math.round(zx + T.ZONE / 2),
        other,
        btnX: W / 2,
        btnY: Math.round(waveB.y + waveB.h / 2),
        btnTop: Math.round(waveB.y),
        H: Math.round(H),
      }),
    };
  },
});
