/**
 * LEVEL 49 — "Hàng Chờ Đổi Làn" (14 s)  · rules  · extra pack 2 (4/6)
 *
 * Two mechanics: PICK A LANE (3 checkout lanes, tap one to move to the back of it) + a STALL that hits the
 * lane you are in.
 *   - each lane serves one customer every few seconds; a lane's speed shows in how fast it moves
 *   - after ~3–4 s, the customer at YOUR lane's cashier goes "🎟️ Ơ khoan, mã giảm giá!" (0.6 s of warning, the
 *     cashier light turns yellow) and the lane freezes for a long time
 *   - switching lanes puts you at the BACK of the new lane (+ a short walk), so switch early, and to a lane that
 *     will really be quicker
 *   - you win once the cashier serves you; the time runs out first → lose; NEAR with 0–1 people still ahead
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  coupon: string;
  served: string;
  lanes: [string, string, string];
}

const TUNE = {
  STALL_AT_MIN: 2.6, // s: the stall starts between these two moments
  STALL_AT_MAX: 3.6,
  WARN: 0.6, // s of "🎟️ Ơ khoan…" before the freeze
  STALL: 9, // s the stalled lane stays frozen (staying put = running out of time with 0–1 people left)
  WALK: 0.5, // s walking to another lane (nobody serves you meanwhile)
  SERVE: 0.6, // s at the cashier
};

/** per lane: people in line at the start + seconds per customer (shuffled per attempt) */
const LANES: [number, number][] = [
  [3, 1.25],
  [4, 1.6],
  [2, 2.5],
];

export default defineLevel<S, typeof TUNE>({
  id: '49-lane-switch',
  mechanic: 'rules',
  tune: TUNE,
  timeLimit: 14,
  strings: {
    vi: {
      title: 'Hàng Chờ Đổi Làn',
      instruction: 'Chạm một quầy để đổi làn. Tới lượt thanh toán trước khi hết giờ!',
      hints: [
        'Hàng ngắn chưa chắc đã nhanh, nhìn xem hàng nào nhích đều.',
        'Thấy "🎟️ Ơ khoan" với đèn vàng là quầy đó sắp đứng hình lâu lắm.',
        'Đổi làn là xuống cuối hàng: đổi sớm, đổi một lần, đổi cho đúng.',
      ],
      coupon: '🎟️ Ơ khoan, mã giảm giá!',
      served: 'Tới lượt bạn! 🛒',
      lanes: ['Quầy 1', 'Quầy 2', 'Quầy 3'],
    },
    en: {
      title: 'Switching Checkout Lanes',
      instruction: 'Tap a lane to switch. Get to the cashier before time runs out!',
      hints: [
        'The shortest line isn\'t always the fastest: watch which one keeps moving.',
        '"🎟️ Wait, my coupon!" and a yellow light = that lane is about to freeze for a long time.',
        'Switching puts you at the back: switch early, once, and to the right lane.',
      ],
      coupon: '🎟️ Wait, my coupon!',
      served: 'Your turn! 🛒',
      lanes: ['Lane 1', 'Lane 2', 'Lane 3'],
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s } = ctx;
    const laneX = (i: number) => W / 2 + (i - 1) * 108;
    const cashY = H * 0.2;
    const step = 46;
    // shuffle which lane is which (seeded in tests); you start in the middle lane
    const pool = [...LANES];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const len = pool.map((l) => l[0]); // people in each lane (not counting you)
    const per = pool.map((l) => l[1]);
    const serveT = [0, 0, 0];
    let lane = 1;
    let ahead = len[1]; // you are behind everyone of your lane
    let walk = 0;
    const stallAt = T.STALL_AT_MIN + Math.random() * (T.STALL_AT_MAX - T.STALL_AT_MIN);
    let stallLane = -1;
    let stallT = -1; // −WARN..0 warning, 0..STALL frozen
    let servedT = -1;
    let done = false;
    const startAhead = ahead;

    ctx.on('down', (p) => {
      if (done || ctx.over || servedT >= 0) return;
      if (p.y < cashY - 30 || p.y > H * 0.9) return;
      const i = [0, 1, 2].reduce((best, k) => (Math.abs(p.x - laneX(k)) < Math.abs(p.x - laneX(best)) ? k : best), 0);
      if (Math.abs(p.x - laneX(i)) > 54 || i === lane) return;
      // to the back of the other lane
      lane = i;
      ahead = len[i];
      walk = T.WALK;
      audio.play('whoosh', { vol: 0.5 });
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (servedT >= 0) {
          servedT += dt;
          if (servedT >= T.SERVE) {
            done = true;
            audio.play('ding');
            ctx.win({ x: laneX(lane), y: cashY });
          }
          return;
        }
        // the stall: hits the lane you are in at that moment
        if (stallLane < 0 && ctx.time >= stallAt) {
          stallLane = lane;
          stallT = -T.WARN;
          audio.play('ahem');
        }
        if (stallLane >= 0 && stallT < T.STALL) stallT += dt;
        if (walk > 0) walk = Math.max(0, walk - dt);
        for (let i = 0; i < 3; i++) {
          if (i === stallLane && stallT >= 0 && stallT < T.STALL) continue; // frozen
          serveT[i] += dt;
          if (serveT[i] < per[i]) continue;
          serveT[i] = 0;
          if (len[i] > 0) len[i]--;
          if (i === lane && walk <= 0) {
            if (ahead > 0) ahead--;
            else {
              servedT = 0;
              fx.text(laneX(lane), cashY + 40, s.served, C.green, 16);
            }
          } else if (i === lane && ahead > len[i]) ahead = len[i];
          if (i === lane) audio.play('tick', { vol: 0.4 });
        }
      },
      render(g) {
        g.fillStyle = '#f2f7ee';
        g.fillRect(0, 0, W, H);
        for (let i = 0; i < 3; i++) {
          const x = laneX(i);
          const frozen = i === stallLane && stallT < T.STALL;
          // the cashier + its light
          g.fillStyle = C.wood;
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, x - 44, cashY - 34, 88, 30, 8);
          g.fill();
          g.stroke();
          g.fillStyle = frozen ? C.yellow : C.green;
          g.beginPath();
          g.arc(x, cashY - 46, 8, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          text(g, s.lanes[i], x, cashY - 19, 13, C.ink);
          // the people in line (not you)
          const n = i === lane ? ahead : len[i];
          for (let k = 0; k < n; k++) {
            g.fillStyle = '#9aa8c7';
            g.beginPath();
            g.arc(x, cashY + 22 + k * step, 15, 0, Math.PI * 2);
            g.fill();
            g.stroke();
          }
          if (frozen && i === stallLane) text(g, s.coupon, clamp(x, 92, W - 92), cashY + 6, 12, C.ink, { stroke: C.white, strokeWidth: 4 });
        }
        // you
        const y = cashY + 22 + ahead * step + (walk > 0 ? 20 : 0);
        const mood: Mood = ctx.over && !done ? 'cry' : servedT >= 0 ? 'happy' : stallLane === lane && stallT >= 0 ? 'nervous' : 'focus';
        drawBoy(g, laneX(lane), Math.min(y, H * 0.86), 0.3, mood);
      },
      timeoutReason() {
        // 0–1 people left = so close
        return { tag: 'lane.slow', closeness: ahead <= 1 ? 0.92 : clamp(1 - ahead / Math.max(1, startAhead + 2), 0, 0.7) };
      },
      debug: () => ({
        lane,
        ahead,
        walk: +walk.toFixed(2),
        stallLane,
        stalled: stallLane >= 0 && stallT >= 0 && stallT < T.STALL,
        warning: stallLane >= 0 && stallT < 0,
        len: len.join(','),
        per: per.join(','),
        served: servedT >= 0,
        x0: Math.round(laneX(0)),
        x1: Math.round(laneX(1)),
        x2: Math.round(laneX(2)),
        laneY: Math.round(H * 0.6),
      }),
    };
  },
});
