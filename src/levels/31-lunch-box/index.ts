/**
 * LEVEL 31 — "Mở Nắp Hộp Cơm Nóng Hổi Không Bị Bỏng Tay" (14 s)  · rules
 *
 * DRAG the lid UP to open the steaming lunch box.
 *   - Lift it only a little (a "crack") and hold it there a moment: steam vents, pressure drops.
 *   - Lift it all the way while the pressure is still high = a steam blast in your face (lose).
 * Two cracks bring the pressure down to safe; then lift it off.
 *
 * Touch edge cases: the drag must start on the lid; a crack vents only while the lid is held in the
 * crack band (a quick wiggle doesn't count); releasing drops the lid back; a cancelled pointer too.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  hot: string;
  vent: string;
  burn: string;
  yum: string;
  safe: string;
}

const TUNE = {
  CRACK_MIN: 14, // lid lift (virtual px) that counts as a crack…
  CRACK_MAX: 60, // … up to this
  OPEN: 120, // lift needed to open it
  VENT_TIME: 0.4, // held in the crack band this long = one full vent
  VENT: 0.45, // pressure ONE crack can release at most (so it takes two cracks, as the rule says)
  SAFE: 0.3, // pressure under this = safe to open
  GRAB: 50,
};

export default defineLevel<S, typeof TUNE>({
  id: '31-lunch-box',
  mechanic: 'rules',
  tune: TUNE,
  timeLimit: 14,
  strings: {
    vi: {
      title: 'Mở Nắp Hộp Cơm Nóng Hổi Không Bị Bỏng',
      instruction: 'KÉO nắp lên để mở hộp cơm. Cẩn thận hơi nóng!',
      hints: ['Hơi nóng cần chỗ thoát.', 'Hé nắp một chút rồi giữ yên cho hơi xì ra.', 'Hé hai lần cho đồng hồ xuống vùng xanh, rồi mới nhấc hẳn.'],
      hot: 'ÁP SUẤT',
      vent: 'xì~',
      burn: 'NÓNG QUÁ!!!',
      yum: 'Thơm quá!',
      safe: 'an toàn',
    },
    en: {
      title: 'Open the Hot Lunch Box Without Getting Burned',
      instruction: 'DRAG the lid up to open the lunch box. Mind the steam!',
      hints: ['The steam needs a way out.', 'Crack the lid a little and hold it still so the steam escapes.', 'Crack it twice until the gauge is green, then lift it off.'],
      hot: 'PRESSURE',
      vent: 'pssst~',
      burn: 'TOO HOT!!!',
      yum: 'Smells great!',
      safe: 'safe',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const box = { x: W / 2 - 110, y: H * 0.52, w: 220, h: 110 };
    let lift = 0;
    let dragging = false;
    let startY = 0;
    let pressure = 1;
    let vents = 0;
    /** pressure released by the current crack (each crack releases at most VENT) */
    let ventedThisCrack = 0;
    let opened = false;
    let openT = 0;
    let steam = 0;

    ctx.on('down', (p) => {
      if (opened) return;
      if (p.x > box.x - 20 && p.x < box.x + box.w + 20 && p.y > box.y - 60 - lift && p.y < box.y + 40) {
        dragging = true;
        startY = p.y + lift;
      }
    });
    ctx.on('move', (p) => {
      if (!dragging || opened) return;
      lift = clamp(startY - p.y, 0, T.OPEN + 20);
      if (lift >= T.OPEN) {
        dragging = false;
        if (pressure > T.SAFE) {
          steam = 1;
          audio.play('hiss');
          haptics.fire('fail');
          fx.text(W / 2, box.y - 150, s.burn, C.red, 30);
          // closeness = how far the pressure got toward safe (lifting just before green = so close)
          return ctx.lose({ tag: pressure < 0.98 ? 'lunch.burn' : 'lunch.rush', closeness: clamp(((1 - pressure) / (1 - T.SAFE)) * 0.95, 0, 0.95), focus: { x: W / 2, y: box.y } });
        }
        opened = true;
        audio.play('sparkle');
        fx.text(W / 2, box.y - 150, s.yum, C.green, 24);
      }
    });
    ctx.on('up', () => (dragging = false));

    return {
      update(dt) {
        steam = Math.max(0, steam - dt * 1.5);
        if (opened) {
          openT += dt;
          if (openT > 0.5 && !ctx.over) ctx.win({ x: W / 2, y: box.y });
          return;
        }
        if (ctx.over) return;
        if (!dragging) lift = Math.max(0, lift - dt * 400);
        // venting: hold the lid in the crack band
        if (dragging && lift >= T.CRACK_MIN && lift <= T.CRACK_MAX) {
          // steam escapes continuously while the lid is held cracked (one "vent" = VENT pressure)
          steam = Math.max(steam, 0.6);
          const amount = Math.min((T.VENT / T.VENT_TIME) * dt, T.VENT - ventedThisCrack);
          ventedThisCrack += amount;
          pressure = Math.max(0, pressure - amount);
          if (ventedThisCrack >= T.VENT - 1e-6 && amount > 0) {
            vents++;
            audio.play('hiss', { vol: 0.5 });
            fx.text(W / 2 + 70, box.y - 30, s.vent, C.blue, 18);
          }
        } else if (!dragging || lift > T.CRACK_MAX) ventedThisCrack = 0; // lid closed or lifted out of the band: next crack
      },
      render(g) {
        g.fillStyle = '#fff6e6';
        g.fillRect(0, 0, W, H);
        // table
        g.fillStyle = '#c99a6b';
        g.fillRect(0, box.y + box.h, W, H - box.y - box.h);
        // box body
        g.fillStyle = '#7fd1c6';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, box.x, box.y, box.w, box.h, 16);
        g.fill();
        g.stroke();
        // food peeking when the lid lifts
        if (lift > 6) {
          g.fillStyle = '#fff';
          rr(g, box.x + 14, box.y + 4, box.w - 28, 14, 7);
          g.fill();
        }
        // lid
        g.fillStyle = C.teal;
        rr(g, box.x - 8, box.y - 24 - lift, box.w + 16, 28, 12);
        g.fill();
        g.stroke();
        rr(g, W / 2 - 24, box.y - 38 - lift, 48, 16, 8);
        g.fill();
        g.stroke();
        // steam
        if (steam > 0 || (!opened && pressure > T.SAFE)) {
          g.strokeStyle = `rgba(255,255,255,${0.4 + steam * 0.6})`;
          g.lineWidth = 6;
          for (let i = 0; i < 3; i++) {
            const x = W / 2 - 50 + i * 50;
            g.beginPath();
            g.moveTo(x, box.y - 30 - lift);
            g.bezierCurveTo(x - 14, box.y - 70 - lift, x + 14, box.y - 100 - lift, x, box.y - 130 - lift - steam * 60);
            g.stroke();
          }
        }
        // pressure gauge
        const gx = W / 2;
        const gy = H * 0.2;
        g.fillStyle = C.white;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        g.beginPath();
        g.arc(gx, gy, 54, Math.PI, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.strokeStyle = C.green;
        g.lineWidth = 10;
        g.beginPath();
        g.arc(gx, gy, 42, Math.PI, Math.PI + Math.PI * T.SAFE);
        g.stroke();
        const a = Math.PI + Math.PI * pressure;
        g.strokeStyle = C.red;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(gx, gy);
        g.lineTo(gx + Math.cos(a) * 46, gy + Math.sin(a) * 46);
        g.stroke();
        text(g, s.hot, gx, gy + 18, 13, C.ink);
        if (pressure <= T.SAFE) text(g, s.safe, gx, gy + 36, 13, C.green);
        const mood: Mood = ctx.over && !opened ? 'cry' : opened ? 'happy' : pressure > T.SAFE ? 'nervous' : 'focus';
        drawBoy(g, W / 2, H * 0.9, 0.6, mood);
      },
      timeoutReason() {
        return { tag: 'lunch.slow', closeness: clamp(vents / 3, 0, 0.7) };
      },
      debug: () => ({ lift: Math.round(lift), pressure: +pressure.toFixed(2), vents, lidX: W / 2, lidY: Math.round(box.y - 10) }),
    };
  },
});
