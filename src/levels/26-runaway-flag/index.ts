/**
 * LEVEL 26 — "Vạch Đích Biết Chạy Trốn" (15 s)  · patience
 *
 * TAP to make the kid run toward the finish flag… which runs away FASTER while you tap.
 * Stop tapping for a moment: the flag gets curious, turns around and wanders back toward you.
 * When it's close, a quick burst of taps catches it before it can react (it needs ~0.3 s to notice).
 * Cornered at the right edge, the flag climbs out of reach while you keep tapping.
 *
 * Touch edge cases: any finger-down anywhere = one stride (a held finger is NOT a stride, no
 * auto-fire); multi-tapping with two thumbs works (each down counts).
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  hmm: string;
  bye: string;
  got: string;
  shoo: string;
}

const TUNE = {
  STRIDE: 90, // kid speed added per tap (px/s)
  MAX_V: 260,
  FRICTION: 3.2,
  TAPPING_WINDOW: 0.5, // a tap within this many seconds = "still tapping"
  REACT: 0.45, // the flag needs this long to notice you started tapping (a 4–8 taps/s burst catches it)
  FLEE: 1.3, // flag speed = kid speed × FLEE + 40
  CURIOUS_AFTER: 0.8, // s without taps → it turns around
  WANDER: 42, // px/s when wandering back
  STARE_DIST: 60, // it stops this far from the kid and stares
  CATCH: 26,
};

export default defineLevel<S, typeof TUNE>({
  id: '26-runaway-flag',
  mechanic: 'patience',
  tune: TUNE,
  timeLimit: 15,
  strings: {
    vi: {
      title: 'Vạch Đích Biết Chạy Trốn',
      instruction: 'CHẠM để chạy tới chạm lá cờ đích!',
      hints: ['Cậu càng chạy, nó càng chạy nhanh hơn.', 'Đứng yên một chút: lá cờ tò mò lắm.', 'Đợi nó lại gần rồi chạm thật nhanh 3 cái!'],
      hmm: '?',
      bye: 'Bái bai~',
      got: 'BẮT ĐƯỢC!',
      shoo: 'Đi chỗ khác!',
    },
    en: {
      title: 'The Runaway Finish Line',
      instruction: 'TAP to run and touch the finish flag!',
      hints: ['The more you run, the faster it runs.', 'Stand still a bit: the flag is very curious.', 'Let it come close, then tap 3 times super fast!'],
      hmm: '?',
      bye: 'Bye bye~',
      got: 'GOT IT!',
      shoo: 'Go away!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const ground = H * 0.62;
    let kx = 46;
    let kv = 0;
    let fxp = W - 70;
    let fy = 0; // >0 = climbing out of reach
    let lastTap = -10;
    let firstTapOfBurst = -10;
    let mode: 'idle' | 'flee' | 'curious' | 'stare' = 'idle';
    const startDist = fxp - kx;
    /** closest the kid ever got (on the ground): a timeout after a near-catch is a near miss */
    let minGap = startDist;
    let caught = false;
    let caughtT = 0;

    ctx.on('down', () => {
      if (caught) return;
      if (ctx.time - lastTap > T.TAPPING_WINDOW) firstTapOfBurst = ctx.time;
      lastTap = ctx.time;
      kv = Math.min(T.MAX_V, kv + T.STRIDE);
      audio.play('tap', { pitch: 0.9 + Math.random() * 0.3 });
    });

    return {
      update(dt) {
        if (caught) {
          caughtT += dt;
          if (caughtT > 0.4 && !ctx.over) ctx.win({ x: fxp, y: ground - 40 });
          return;
        }
        if (ctx.over) return;
        // kid
        kx = Math.min(W - 30, kx + kv * dt);
        kv -= kv * T.FRICTION * dt;
        // flag brain
        const tapping = ctx.time - lastTap < T.TAPPING_WINDOW;
        const noticed = tapping && ctx.time - firstTapOfBurst >= T.REACT;
        if (noticed) {
          mode = 'flee';
          if (fxp >= W - 34) fy = Math.min(140, fy + 160 * dt); // cornered: climbs out of reach
          fxp = Math.min(W - 34, fxp + (kv * T.FLEE + 40) * dt);
        } else {
          fy = Math.max(0, fy - 120 * dt);
          if (!tapping && ctx.time - lastTap >= T.CURIOUS_AFTER) {
            if (fxp - kx > T.STARE_DIST) {
              mode = 'curious';
              fxp -= T.WANDER * dt;
            } else mode = 'stare';
          } else if (!tapping) mode = 'idle';
        }
        // no camping under the ladder: a cornered flag shoos the kid back (then the dance starts over)
        if (fy > 20 && fxp - kx < 70) {
          kx = Math.max(46, kx - 130);
          kv = 0;
          ctx.cue('physics_wobble'); // knocked back
          fx.text(fxp - 40, ground - fy - 100, s.shoo, C.red, 16);
        }
        if (fy < 8) minGap = Math.min(minGap, Math.abs(fxp - kx));
        if (fy < 8 && Math.abs(fxp - kx) < T.CATCH) {
          caught = true;
          audio.play('clear');
          haptics.fire('win');
          fx.text(fxp, ground - 110, s.got, C.green, 26);
        }
      },
      render(g) {
        g.fillStyle = '#e8f6ff';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#9bd35a';
        g.fillRect(0, ground, W, H - ground);
        g.fillStyle = 'rgba(255,255,255,0.6)';
        for (let x = 0; x < W; x += 36) g.fillRect(x, ground + 30, 18, 6);
        // ladder at the right edge
        g.strokeStyle = '#8a6a4a';
        g.lineWidth = 4;
        for (const lx of [W - 46, W - 22]) {
          g.beginPath();
          g.moveTo(lx, ground);
          g.lineTo(lx, ground - 190);
          g.stroke();
        }
        for (let y = ground - 20; y > ground - 190; y -= 24) {
          g.beginPath();
          g.moveTo(W - 46, y);
          g.lineTo(W - 22, y);
          g.stroke();
        }
        // the flag (with legs and opinions)
        const fyy = ground - fy;
        const facingLeft = mode === 'curious' || mode === 'stare';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(fxp, fyy);
        g.lineTo(fxp, fyy - 80);
        g.stroke();
        g.fillStyle = C.red;
        g.beginPath();
        const dir = facingLeft ? -1 : 1;
        g.moveTo(fxp, fyy - 80);
        g.lineTo(fxp + dir * 42, fyy - 68 + Math.sin(ctx.time * 8) * 3);
        g.lineTo(fxp, fyy - 56);
        g.fill();
        g.stroke();
        const legs = Math.sin(ctx.time * (mode === 'flee' ? 30 : 8)) * 6;
        g.beginPath();
        g.moveTo(fxp, fyy);
        g.lineTo(fxp - 6 + legs, fyy + 0);
        g.moveTo(fxp, fyy);
        g.lineTo(fxp + 6 - legs, fyy + 0);
        g.stroke();
        if (mode === 'curious' || mode === 'stare') text(g, s.hmm, fxp + dir * 18, fyy - 100, 22, C.ink);
        if (mode === 'flee' && fy > 20) bubble(g, fxp - 90, fyy - 90, s.bye, 13);
        // kid
        const mood: Mood = caught ? 'happy' : ctx.over ? 'cry' : kv > 120 ? 'focus' : mode === 'stare' ? 'smug' : 'neutral';
        drawBoy(g, kx, ground - 46, 0.55, mood, { look: { x: fxp, y: fyy - 60 } });
        // distance bar
        const prog = clamp(1 - (fxp - kx) / startDist, 0, 1);
        g.fillStyle = 'rgba(45,34,53,0.12)';
        rr(g, 40, 70, W - 80, 10, 5);
        g.fill();
        g.fillStyle = C.teal;
        rr(g, 40, 70, (W - 80) * prog, 10, 5);
        g.fill();
      },
      timeoutReason() {
        return { tag: 'flag.slow', closeness: clamp(1 - (minGap - T.CATCH) / (startDist - T.CATCH), 0, 0.95) };
      },
      debug: () => ({ mode, gap: Math.round(fxp - kx), minGap: Math.round(minGap), climb: Math.round(fy), kv: Math.round(kv) }),
    };
  },
});
