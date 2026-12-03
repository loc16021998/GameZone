/**
 * LEVEL 16 — "Paper Toss"  (paradox: aim AWAY from the bin)
 *
 * FLICK upward to throw a paper ball at the bin. A desk fan blows it sideways mid-flight,
 * so a "perfect" straight throw always misses: aim INTO the wind and let it drift back in.
 * The fan's ribbons show the direction and strength.
 * After 2 baskets the fan starts oscillating: the wind swings left ⇄ right, time your throws.
 * Last seconds: turbo mode (stronger wind).
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, circle, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  score: string;
  miss: string;
  rim: string;
  swing: string;
  turbo: string;
}

/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  NEED: 3,
  BALLS: 6,
  WIND: 600, // sideways acceleration (u/s²): a straight throw drifts ≥ 53 px > half the bin
  WIND_TURBO: 1.5,
  OSC_AFTER: 2, // baskets before the fan starts oscillating
  OSC_PERIOD: 4, // s for a full left-right swing
  BIN_W: 70, // bin opening width
  MIN_VY: 450, // throw speed clamp (u/s): flight ≥ 0.42 s, so the wind always matters
  MAX_VY: 1000,
  FINAL_AT: 5,
};

interface Ball { x: number; y: number; vx: number; vy: number; t: number; tf: number }

export default defineLevel<S, typeof TUNE>({
  id: '16-paper-toss',
  mechanic: 'physics',
  tune: TUNE,
  timeLimit: 24,
  strings: {
    vi: {
      title: 'Ném Giấy Vào Sọt',
      instruction: 'VUỐT LÊN để ném giấy vào sọt (3 lần)!',
      hints: [
        'Có cái gì đó đang thổi...',
        'Nhìn dải ruy băng trên quạt: gió đi đâu, giấy đi đó. Ném lệch về phía quạt.',
        'Sau 2 lần trúng, quạt quay qua quay lại: chờ gió yếu (ruy băng rủ xuống) rồi ném thẳng.',
      ],
      score: 'VÀO!',
      miss: 'Trượt!',
      rim: 'Chạm vành!',
      swing: 'Quạt bắt đầu quay!',
      turbo: 'TURBO!',
    },
    en: {
      title: 'Paper Toss',
      instruction: 'FLICK UP to throw paper into the bin (3 times)!',
      hints: [
        'Something is blowing...',
        'Watch the ribbons on the fan: where the wind goes, the paper goes. Aim toward the fan.',
        'After 2 baskets the fan swings: wait until the ribbons droop (weak wind), then throw straight.',
      ],
      score: 'IN!',
      miss: 'Miss!',
      rim: 'Off the rim!',
      swing: 'The fan started swinging!',
      turbo: 'TURBO!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, input, audio, fx, s, haptics } = ctx;
    const bin = { x: W / 2, y: Math.round(H * 0.24) };
    const hand = { x: W / 2, y: H - 130 };
    const fan = { x: 18, y: Math.round(H * 0.45) };
    let balls = Math.max(1, Math.round(T.BALLS));
    let scored = 0;
    let ball: Ball | null = null;
    let swipe: { x: number; y: number; t: number } | null = null;
    let lastMissDx = 999;
    let lastMissDownwind = false;
    let lastMissRim = false;
    let turboShown = false;
    let oscShown = false;

    const need = () => Math.max(1, Math.round(T.NEED));
    const final = () => ctx.timeLimit - ctx.time < T.FINAL_AT;
    /** sideways wind acceleration right now (+ = to the right) */
    const wind = () => {
      const base = T.WIND * (final() ? T.WIND_TURBO : 1);
      return scored >= T.OSC_AFTER ? base * Math.sin((ctx.time * Math.PI * 2) / T.OSC_PERIOD) : base;
    };

    ctx.on('down', (p) => {
      if (!ball && balls > 0) swipe = { x: p.x, y: p.y, t: ctx.time };
    });
    ctx.on('up', (p) => {
      if (!swipe || ball) return;
      const dt = Math.max(0.05, ctx.time - swipe.t);
      const dx = p.x - swipe.x;
      const dy = p.y - swipe.y;
      swipe = null;
      if (dy > -40) return; // not an upward flick
      // a flick is judged by its speed at RELEASE (like a real throw), not by the average of the whole swipe
      const releaseUp = -input.vy > 300;
      const vy = clamp(releaseUp ? -input.vy : -dy / dt, T.MIN_VY, T.MAX_VY);
      const vx = clamp(releaseUp ? input.vx * (vy / -input.vy) : dx / dt, -600, 600);
      ball = { x: hand.x, y: hand.y, vx, vy, t: 0, tf: (hand.y - bin.y) / vy };
      balls--;
      audio.play('whoosh', { vol: 0.6 });
      haptics.fire('tap');
    });

    function land(b: Ball) {
      const dx = b.x - bin.x;
      const half = T.BIN_W / 2;
      if (Math.abs(dx) < half) {
        scored++;
        audio.play('pop');
        audio.play('sparkle');
        haptics.fire('bump');
        fx.text(bin.x, bin.y - 40, s.score, C.green, 26);
        fx.burst(bin.x, bin.y, { count: 12, colors: [C.white, C.yellow], speed: 160 });
        if (scored >= need()) return ctx.win({ x: bin.x, y: bin.y });
        if (scored >= T.OSC_AFTER && !oscShown) {
          oscShown = true;
          audio.play('flip');
          fx.text(W / 2, fan.y - 60, s.swing, C.purple, 18);
        }
      } else {
        lastMissDx = Math.abs(dx) - half;
        const rim = lastMissDx < 12;
        audio.play(rim ? 'boing' : 'tap');
        fx.text(b.x, bin.y - 30, rim ? s.rim : s.miss, C.red, 20);
        lastMissDownwind = Math.sign(dx) === Math.sign(wind()) || Math.abs(wind()) < 30;
        lastMissRim = rim;
      }
      // out of paper (after a miss OR after a basket that wasn't the last one needed)
      if (balls <= 0 && !ctx.over) {
        const almost = lastMissRim && scored === need() - 1;
        ctx.lose({ tag: lastMissDownwind ? 'toss.wind' : 'toss.miss', closeness: almost ? 0.9 : scored / need(), focus: { x: b.x, y: bin.y } });
      }
    }

    return {
      update(dt) {
        if (final() && !turboShown && !ctx.over) {
          turboShown = true;
          fx.text(fan.x + 70, fan.y - 40, s.turbo, C.red, 20);
          audio.play('wind');
        }
        if (!ball) return;
        const b = ball;
        b.t += dt;
        b.vx += wind() * dt;
        b.x += b.vx * dt;
        b.y = hand.y - b.vy * b.t;
        if (b.t >= b.tf) {
          ball = null;
          land(b);
        }
      },

      render(g) {
        const t = ctx.time;
        g.fillStyle = '#eef0ff';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#c9b18f';
        g.fillRect(0, H * 0.7, W, H);

        // bin (seen from the side-top)
        g.fillStyle = '#7c8aa6';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(bin.x - T.BIN_W / 2 - 4, bin.y);
        g.lineTo(bin.x + T.BIN_W / 2 + 4, bin.y);
        g.lineTo(bin.x + T.BIN_W / 2 - 8, bin.y + 60);
        g.lineTo(bin.x - T.BIN_W / 2 + 8, bin.y + 60);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = '#3b4252';
        g.beginPath();
        g.ellipse(bin.x, bin.y, T.BIN_W / 2 + 4, 8, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        text(g, `🗑 ${scored}/${need()}`, bin.x, bin.y + 82, 16, C.ink);

        // the fan + ribbons (length & direction = wind)
        const w = wind();
        const strength = Math.abs(w) / (T.WIND * T.WIND_TURBO);
        g.fillStyle = '#9aa4b8';
        rr(g, fan.x - 10, fan.y + 30, 20, 60, 6);
        g.fill();
        g.stroke();
        g.fillStyle = C.white;
        circle(g, fan.x + 8, fan.y, 30);
        g.fill();
        g.stroke();
        g.save();
        g.translate(fan.x + 8, fan.y);
        g.rotate(t * (8 + strength * 30));
        g.fillStyle = '#5cb8ff';
        for (let i = 0; i < 3; i++) {
          g.rotate((Math.PI * 2) / 3);
          g.beginPath();
          g.ellipse(0, -14, 8, 14, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
        g.strokeStyle = C.red;
        g.lineWidth = 4;
        for (let i = 0; i < 3; i++) {
          const y0 = fan.y - 16 + i * 16;
          const len = 20 + strength * 110;
          const dir = Math.sign(w) || 1;
          g.beginPath();
          g.moveTo(fan.x + 38, y0);
          g.quadraticCurveTo(fan.x + 38 + (dir * len) / 2, y0 + Math.sin(t * 14 + i) * 8 * strength + (1 - strength) * 20, fan.x + 38 + dir * len, y0 + (1 - strength) * 40);
          g.stroke();
        }

        // flying ball (shrinks with distance)
        if (ball) {
          const k = 1 - 0.55 * clamp(ball.t / ball.tf, 0, 1);
          drawPaper(g, ball.x, ball.y, 16 * k, t);
        } else if (balls > 0 && !ctx.over) {
          drawPaper(g, hand.x, hand.y, 16, 0);
        }
        for (let i = 0; i < balls; i++) drawPaper(g, W - 26 - i * 22, H - 30, 8, 0);

        const mood: Mood = ctx.over ? (scored >= need() ? 'happy' : 'cry') : ball ? 'focus' : balls <= 2 ? 'nervous' : 'neutral';
        drawBoy(g, hand.x - 80, hand.y + 30, 0.6, mood, { t, look: ball ?? bin });
      },

      timeoutReason() {
        return { tag: 'toss.miss', closeness: scored / need() };
      },

      debug() {
        return { scored, balls, lastMissDx: Math.round(lastMissDx) };
      },
    };
  },
});

function drawPaper(g: CanvasRenderingContext2D, x: number, y: number, r: number, t: number) {
  g.save();
  g.translate(x, y);
  g.rotate(t * 9);
  g.fillStyle = '#fbfbf5';
  g.strokeStyle = C.ink;
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const rr2 = r * (i % 2 ? 0.8 : 1);
    if (i === 0) g.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
    else g.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
  }
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}
