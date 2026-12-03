/**
 * LEVEL 6 — "Kite Day"  (rule change mid-level + last-seconds pressure)
 *
 * HOLD = pull the string, the kite climbs. RELEASE = it sinks. Keep it inside the green band
 * for 7 seconds in total. Gusts push it around. Don't hit the treetops or the ground.
 * Rule change: around 8 s (or after 3 s in the band) the WIND FLIPS. The kite turns upside
 * down, the windsock swings around, and the controls are reversed (hold = dive).
 * Last 5 seconds: the band narrows and starts drifting.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rand, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  flip: string;
  holdUp: string;
  holdDown: string;
  crashTop: string;
  crashGround: string;
}


/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  NEED: 7,
  LIFT: 260,
  SINK: 170,
  DAMP: 2.2,
  BAND: 60,
  BAND_MIN: 40,
  BAND_DRIFT: 45,
  FLIP_TIME: 7,
  FLIP_INZONE: 3,
  GUST_MIN: 80,
  GUST_MAX: 150,
  GRACE: 1.5,
  FINAL_AT: 5,
};

export default defineLevel<S, typeof TUNE>({
  id: '06-kite',
  mechanic: 'rules',
  tune: TUNE,
  timeLimit: 20,
  strings: {
    vi: {
      title: 'Thả Diều',
      instruction: 'GIỮ để kéo diều lên. Giữ diều trong vùng xanh!',
      hints: [
        'Gió có thể đổi chiều. Để ý cái ống gió và con diều.',
        'Khi diều lộn ngược thì điều khiển cũng ngược: giữ = diều xuống.',
        'Nhấp nhả ngắn thay vì giữ lâu. Sau khi gió đổi, làm ngược lại. 5 giây cuối vùng xanh hẹp, nhấp thật nhẹ.',
      ],
      flip: 'GIÓ ĐỔI CHIỀU!',
      holdUp: 'giữ = lên ⬆',
      holdDown: 'giữ = xuống ⬇',
      crashTop: 'Mắc cây rồi!',
      crashGround: 'Rơi rồi!',
    },
    en: {
      title: 'Kite Day',
      instruction: 'HOLD to pull the kite up. Keep it in the green band!',
      hints: [
        'The wind can change. Watch the windsock and the kite.',
        'When the kite is upside down, the controls flip too: hold = dive.',
        'Use short taps, not long holds. After the flip, do the opposite. Last 5 s the band narrows: tiny taps.',
      ],
      flip: 'THE WIND FLIPPED!',
      holdUp: 'hold = up ⬆',
      holdDown: 'hold = down ⬇',
      crashTop: 'Stuck in the tree!',
      crashGround: 'It crashed!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, input, audio, fx, s, haptics } = ctx;
    const TOP = 110;
    const GROUND = H - 170;
    const kite = { y: (TOP + GROUND) / 2 + 40, vy: 0 };
    const zone = { c: (TOP + GROUND) / 2, half: T.BAND };
    let inZone = 0;
    let reversed = false;
    let flipAnim = 0;
    let gustT = 1.5;
    let gustDir = 0;
    let gustShow = 0;
    let tickT = 0;
    let crashed = false;
    let touched = false;
    const skies: (CanvasGradient | null)[] = [null, null];

    const remaining = () => ctx.timeLimit - ctx.time;
    const kx = () => W / 2 + Math.sin(ctx.time * 0.8) * 50;

    function crash(top: boolean) {
      crashed = true;
      audio.play('slip');
      haptics.fire('bump');
      fx.shake(8, 0.35);
      fx.text(kx(), kite.y - 30, top ? s.crashTop : s.crashGround, C.red, 22);
      ctx.lose({ tag: 'physics.kite', closeness: inZone / T.NEED, focus: { x: kx(), y: kite.y } });
    }

    return {
      update(dt) {
        flipAnim = Math.max(0, flipAnim - dt);
        if (crashed || ctx.over) {
          if (crashed) {
            kite.vy += 600 * dt;
            kite.y = Math.min(GROUND + 60, kite.y + kite.vy * dt);
          }
          return;
        }
        // rule change
        if (!reversed && (ctx.time >= T.FLIP_TIME || inZone >= T.FLIP_INZONE)) {
          reversed = true;
          flipAnim = 1.2;
          audio.play('wind');
          audio.play('flip');
          haptics.fire('bump');
          fx.text(W / 2, TOP + 40, s.flip, C.red, 26);
        }
        // last seconds: narrow, drifting band + ticking
        if (remaining() < T.FINAL_AT) {
          zone.half = Math.max(T.BAND_MIN, zone.half - dt * 12);
          zone.c = (TOP + GROUND) / 2 + Math.sin(ctx.time * 1.3) * T.BAND_DRIFT;
          tickT -= dt;
          if (tickT <= 0) {
            tickT = 1;
            audio.play('tick');
          }
        }
        // gusts
        gustT -= dt;
        if (gustT <= 0) {
          gustT = rand(1.2, 2.2);
          gustDir = Math.random() < 0.5 ? -1 : 1;
          kite.vy += gustDir * rand(T.GUST_MIN, T.GUST_MAX);
          gustShow = 0.5;
          audio.play('whoosh', { vol: 0.5 });
        }
        gustShow = Math.max(0, gustShow - dt);

        const up = input.down !== reversed; // XOR: reversed wind flips the controls
        // grace period: the kite hovers until the first touch (or 1.5 s), so nobody loses before understanding
        const grace = !touched && ctx.time < T.GRACE;
        if (input.down) touched = true;
        if (!grace) kite.vy += (up ? -T.LIFT : T.SINK) * dt;
        kite.vy *= Math.exp(-T.DAMP * dt); // terminal ≈ 118 up / 77 down (u/s)
        kite.y += kite.vy * dt;

        if (Math.abs(kite.y - zone.c) < zone.half) {
          inZone += dt;
          if (inZone >= T.NEED) return ctx.win({ x: kx(), y: kite.y });
        }
        if (kite.y < TOP) crash(true);
        else if (kite.y > GROUND) crash(false);
      },

      render(g) {
        const t = ctx.time;
        const key = reversed ? 1 : 0;
        if (!skies[key]) {
          const s = g.createLinearGradient(0, 0, 0, H);
          s.addColorStop(0, reversed ? '#8fb4e8' : '#9fd8ff');
          s.addColorStop(1, '#e9f8ff');
          skies[key] = s;
        }
        g.fillStyle = skies[key]!;
        g.fillRect(0, 0, W, H);

        // treetops (danger) and ground (danger)
        g.fillStyle = '#4caf6a';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        for (let x = -10; x < W + 40; x += 46) {
          g.beginPath();
          g.arc(x, TOP - 30, 34, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        }
        g.fillStyle = '#9ed36a';
        g.fillRect(0, GROUND + 20, W, H - GROUND);
        g.fillStyle = C.ink;
        g.fillRect(0, GROUND + 18, W, 3);

        // target band
        g.fillStyle = 'rgba(76,199,107,0.22)';
        g.fillRect(0, zone.c - zone.half, W, zone.half * 2);
        g.setLineDash([8, 6]);
        g.strokeStyle = C.green;
        g.beginPath();
        g.moveTo(0, zone.c - zone.half);
        g.lineTo(W, zone.c - zone.half);
        g.moveTo(0, zone.c + zone.half);
        g.lineTo(W, zone.c + zone.half);
        g.stroke();
        g.setLineDash([]);

        // windsock (clue for the flip)
        const sockDir = reversed ? -1 : 1;
        g.strokeStyle = C.ink;
        g.fillStyle = '#8a8a9a';
        g.fillRect(W - 30, TOP + 10, 4, 70);
        g.save();
        g.translate(W - 28, TOP + 16);
        g.scale(sockDir, 1);
        g.rotate(Math.sin(t * 6) * 0.08);
        g.fillStyle = C.red;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(-40, 4);
        g.lineTo(-40, 14);
        g.lineTo(0, 18);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();

        // gust streaks
        if (gustShow > 0) {
          g.strokeStyle = 'rgba(255,255,255,0.9)';
          g.lineWidth = 3;
          for (let i = 0; i < 4; i++) {
            const y = kite.y - 40 + i * 26;
            const x = ((t * 400 + i * 90) % (W + 100)) - 50;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + 40, y + gustDir * 10);
            g.stroke();
          }
        }

        // string, kid, kite
        const boy = { x: W / 2 - 70, y: H - 120 };
        const x = kx();
        g.strokeStyle = 'rgba(45,34,53,0.6)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(boy.x + 24, boy.y + 20);
        g.quadraticCurveTo((boy.x + x) / 2, (boy.y + kite.y) / 2 + 60, x, kite.y + 20);
        g.stroke();
        const mood: Mood = crashed ? 'cry' : ctx.over ? 'happy' : Math.abs(kite.y - zone.c) < zone.half ? 'focus' : 'nervous';
        drawBoy(g, boy.x, boy.y, 0.7, mood, { t, look: { x, y: kite.y } });

        g.save();
        g.translate(x, kite.y);
        g.rotate((reversed ? Math.PI : 0) + Math.sin(t * 3) * 0.1 + (flipAnim > 0 ? flipAnim * 5 : 0));
        g.lineWidth = 3;
        g.strokeStyle = C.ink;
        g.fillStyle = C.yellow;
        g.beginPath();
        g.moveTo(0, -30);
        g.lineTo(22, 0);
        g.lineTo(0, 30);
        g.lineTo(-22, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = C.red;
        g.beginPath();
        g.moveTo(0, -30);
        g.lineTo(22, 0);
        g.lineTo(0, 0);
        g.closePath();
        g.fill();
        g.beginPath();
        g.moveTo(0, 30);
        for (let i = 1; i <= 4; i++) g.lineTo(Math.sin(t * 5 + i) * 8, 30 + i * 12);
        g.stroke();
        g.restore();

        // control reminder + progress
        text(g, reversed ? s.holdDown : s.holdUp, W / 2, H - 40, 16, reversed ? C.red : C.ink, { stroke: C.white });
        const frac = clamp(inZone / T.NEED, 0, 1);
        g.fillStyle = C.white;
        g.strokeStyle = C.ink;
        rr(g, 40, H - 26, W - 80, 14, 7);
        g.fill();
        g.stroke();
        g.fillStyle = C.green;
        if (frac > 0) {
          rr(g, 42, H - 24, (W - 84) * frac, 10, 5);
          g.fill();
        }
        text(g, '🪁', 26, H - 19, 16, C.ink);
      },

      timeoutReason() {
        return { tag: 'time.out', closeness: inZone / T.NEED, focus: { x: kx(), y: kite.y } };
      },
    };
  },
});
