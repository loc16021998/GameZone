/**
 * LEVEL 13 — "Pour for Dad"  (expectation trick: the water keeps coming after you let go)
 *
 * HOLD to tilt the pitcher and pour. Stop with the water inside the green band.
 * Paradox: the water already in the spout keeps flowing for ~0.6 s after release
 * → you must let go BEFORE the line.
 * Round 2 is soda: it foams up fast, then the foam settles to a fraction of its height
 * → stop when the foam reaches the line, WAIT for it to settle, then top up.
 * You can't un-pour: settling above the band, or overflowing, is a fail.
 * Last seconds: Dad gets impatient and the pitcher pours faster.
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, circle, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  water: string;
  soda: string;
  good: string;
  over: string;
  spill: string;
  wait: string;
  dad: string;
}

/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  FLOW: 0.24, // glass heights per second while pouring
  LAG: 0.6, // s the spout keeps pouring after release (the paradox): ~+0.07 glass after letting go
  BAND_LO: 0.7,
  BAND_HI: 0.78, // 0.08 wide: letting go INSIDE the band overshoots it
  SODA_LIQUID: 0.4, // part of poured soda that is liquid right away
  FOAM: 0.8, // foam created per poured unit
  FOAM_SETTLE: 1.6, // s scale for foam to settle
  FOAM_KEEP: 0.25, // part of settled foam that turns into liquid
  SETTLE_OK: 0.6, // s the glass must stay calm inside the band to count
  FINAL_AT: 4,
  FINAL_FLOW: 1.3,
};

export default defineLevel<S, typeof TUNE>({
  id: '13-pour-water',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 26,
  strings: {
    vi: {
      title: 'Rót Nước Cho Bố',
      instruction: 'GIỮ để rót. Dừng đúng vạch xanh!',
      hints: [
        'Nước trong vòi vẫn chảy thêm một chút sau khi thả tay.',
        'Thả tay trước vạch. Soda có bọt: chờ bọt xẹp rồi rót thêm.',
        'Nước lọc: thả khi còn cách vạch dưới một đoạn. Soda: rót tới khi bọt chạm vạch, chờ xẹp, rót thêm từng chút.',
      ],
      water: '💧 Nước lọc',
      soda: '🥤 Soda',
      good: 'Chuẩn!',
      over: 'Đầy quá rồi!',
      spill: 'TRÀN!!!',
      wait: 'chờ bọt xẹp...',
      dad: 'Rót cho bố cốc nước nào!',
    },
    en: {
      title: 'Pour for Dad',
      instruction: 'HOLD to pour. Stop at the green line!',
      hints: [
        'The water in the spout keeps coming a little after you let go.',
        'Let go before the line. Soda foams: wait for it to settle, then top up.',
        'Water: let go a bit below the band. Soda: pour until the foam hits the line, wait, top up in tiny bits.',
      ],
      water: '💧 Water',
      soda: '🥤 Soda',
      good: 'Perfect!',
      over: 'Too full!',
      spill: 'SPILL!!!',
      wait: 'let the foam settle...',
      dad: 'Pour me a glass, kiddo!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, input, audio, fx, s, haptics } = ctx;
    const glass = { x: W / 2 + 40, bottom: Math.round(H * 0.68), w: 80, h: 160 };
    const pitcher = { x: glass.x - 70, y: glass.bottom - glass.h - 70 };
    let round = 0;
    let liquid = 0;
    let foam = 0;
    let stream = 0;
    let lagLeft = 0;
    let tilt = 0;
    let calm = 0;
    let pourSfx = 0;
    let lastOvershoot = 1;

    const final = () => ctx.timeLimit - ctx.time < T.FINAL_AT;
    const top = () => liquid + foam;
    const levelY = (v: number) => glass.bottom - clamp(v, 0, 1.08) * glass.h;
    const progress = () => round * 0.5 + clamp(liquid / T.BAND_LO, 0, 1) * 0.4;

    function nextRound() {
      if (round === 0) {
        round = 1;
        liquid = 0;
        foam = 0;
        calm = 0;
        audio.play('flip');
        audio.play('ding');
        haptics.fire('bump');
        fx.text(glass.x, glass.bottom - glass.h - 40, s.soda, C.purple, 24);
      } else {
        ctx.win({ x: glass.x, y: levelY(liquid) });
      }
    }

    return {
      update(dt) {
        if (ctx.over) {
          stream = Math.max(0, stream - dt * 3);
          tilt = Math.max(0, tilt - dt * 4);
          return;
        }
        const holding = input.down;
        tilt += ((holding ? 1 : 0) - tilt) * Math.min(1, dt * 12);
        const pouringNow = holding && tilt > 0.6;
        if (pouringNow) {
          stream = 1;
          lagLeft = T.LAG;
        } else if (lagLeft > 0) {
          // the paradox: the spout is still full
          lagLeft -= dt;
          stream = Math.max(0, lagLeft / T.LAG);
        } else {
          stream = 0;
        }

        const poured = T.FLOW * (final() ? T.FINAL_FLOW : 1) * stream * dt;
        if (round === 0) {
          liquid += poured;
        } else {
          liquid += poured * T.SODA_LIQUID;
          foam += poured * T.FOAM;
        }
        if (foam > 0) {
          const d = Math.min(foam, (foam / T.FOAM_SETTLE) * 2 * dt + 0.02 * dt);
          foam -= d;
          liquid += d * T.FOAM_KEEP;
        }

        if (stream > 0.3) {
          pourSfx -= dt;
          if (pourSfx <= 0) {
            pourSfx = 0.22;
            audio.play('whoosh', { vol: 0.25 });
          }
        }

        // fails
        if (top() > 1) {
          audio.play('crash', { vol: 0.6 });
          fx.burst(glass.x, glass.bottom - glass.h, { count: 18, colors: [C.blue, C.white], speed: 200, dir: -Math.PI / 2, spread: 1.4 });
          fx.text(glass.x, glass.bottom - glass.h - 30, s.spill, C.red, 26);
          return ctx.lose({ tag: 'pour.spill', closeness: progress(), focus: { x: glass.x, y: glass.bottom - glass.h } });
        }
        const settled = stream === 0 && foam < 0.01;
        if (settled && liquid > T.BAND_HI) {
          lastOvershoot = liquid - T.BAND_HI;
          fx.text(glass.x, levelY(liquid) - 30, s.over, C.red, 22);
          audio.play('error');
          // a hair over the band = near miss
          const closeness = lastOvershoot < 0.03 ? 0.9 : round * 0.5 + 0.35;
          return ctx.lose({ tag: 'pour.over', closeness, focus: { x: glass.x, y: levelY(liquid) } });
        }
        if (settled && liquid >= T.BAND_LO) {
          calm += dt;
          if (calm >= T.SETTLE_OK) {
            fx.text(glass.x, levelY(liquid) - 30, s.good, C.green, 22);
            audio.play('sparkle');
            nextRound();
          }
        } else {
          calm = 0;
        }
      },

      render(g) {
        const t = ctx.time;
        g.fillStyle = '#ffeedd';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#c9956a';
        g.fillRect(0, glass.bottom, W, H - glass.bottom);
        g.fillStyle = C.ink;
        g.fillRect(0, glass.bottom - 1, W, 3);

        // impatient dad
        drawAdult(g, W - 56, 140, 0.55, { hair: 'dark', mustache: true, shirt: C.teal, eyes: final() ? 'angry' : 'open', mouth: ctx.over && top() > 1 ? 'open' : 'smile' });
        if (t < 2.5) bubble(g, W - 250, 110, s.dad, 13);
        text(g, round === 0 ? s.water : s.soda, 20, 90, 18, C.ink, { align: 'left' });

        // glass: band, liquid, foam
        const gx = glass.x - glass.w / 2;
        const gy = glass.bottom - glass.h;
        g.fillStyle = 'rgba(76,199,107,0.25)';
        g.fillRect(gx, levelY(T.BAND_HI), glass.w, levelY(T.BAND_LO) - levelY(T.BAND_HI));
        g.fillStyle = round === 0 ? 'rgba(92,184,255,0.75)' : 'rgba(170,90,40,0.85)';
        g.fillRect(gx + 3, levelY(liquid), glass.w - 6, glass.bottom - levelY(liquid));
        if (foam > 0.005) {
          g.fillStyle = 'rgba(255,255,255,0.95)';
          g.fillRect(gx + 3, levelY(top()), glass.w - 6, levelY(liquid) - levelY(top()));
          for (let i = 0; i < 6; i++) {
            circle(g, gx + 10 + i * 12, levelY(top()) + Math.sin(t * 6 + i) * 2, 5);
            g.fill();
          }
        }
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(gx, gy);
        g.lineTo(gx + 4, glass.bottom);
        g.lineTo(gx + glass.w - 4, glass.bottom);
        g.lineTo(gx + glass.w, gy);
        g.stroke();
        g.strokeStyle = C.green;
        g.setLineDash([5, 4]);
        for (const v of [T.BAND_LO, T.BAND_HI]) {
          g.beginPath();
          g.moveTo(gx - 8, levelY(v));
          g.lineTo(gx + glass.w + 8, levelY(v));
          g.stroke();
        }
        g.setLineDash([]);

        // stream (it keeps going after release: that's the joke)
        if (stream > 0.02) {
          g.strokeStyle = round === 0 ? 'rgba(92,184,255,0.9)' : 'rgba(170,90,40,0.9)';
          g.lineWidth = 2 + stream * 7;
          g.beginPath();
          g.moveTo(pitcher.x + 38, pitcher.y + 18);
          g.quadraticCurveTo(glass.x - 10, pitcher.y + 10, glass.x - 6, levelY(top()));
          g.stroke();
        }

        // pitcher
        g.save();
        g.translate(pitcher.x, pitcher.y);
        g.rotate(tilt * 0.9);
        g.fillStyle = 'rgba(220,240,255,0.9)';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, -30, -40, 62, 70, 10);
        g.fill();
        g.stroke();
        g.beginPath();
        g.moveTo(32, -30);
        g.lineTo(44, -38);
        g.lineTo(32, -18);
        g.stroke();
        g.fillStyle = round === 0 ? 'rgba(92,184,255,0.6)' : 'rgba(170,90,40,0.7)';
        g.fillRect(-26, -10, 54, 36);
        g.restore();

        if (round === 1 && foam > 0.05 && !input.down && (ctx.failCount >= 2 || ctx.pity >= 1)) {
          text(g, s.wait, glass.x, levelY(top()) - 26, 14, C.purple, { stroke: C.white });
        }

        const mood: Mood = ctx.over ? (top() > 1 || liquid > T.BAND_HI ? 'shock' : 'happy') : stream > 0 && !input.down ? 'nervous' : input.down ? 'focus' : 'neutral';
        drawBoy(g, 70, glass.bottom - 70, 0.7, mood, { t, look: { x: glass.x, y: levelY(top()) } });
        // round dots
        for (let i = 0; i < 2; i++) {
          g.fillStyle = i < round ? C.green : 'rgba(45,34,53,0.2)';
          circle(g, W / 2 - 10 + i * 20, H - 40, 7);
          g.fill();
        }
      },

      timeoutReason() {
        return { tag: 'time.out', closeness: progress(), focus: { x: glass.x, y: levelY(liquid) } };
      },

      debug() {
        return { round, liquid: +liquid.toFixed(3), foam: +foam.toFixed(3) };
      },
    };
  },
});
