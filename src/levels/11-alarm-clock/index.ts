/**
 * LEVEL 11 (bonus) — "Snooze Panic" (environment interaction)
 *
 * The alarm is ringing and Dad is waking up. The big OFF button is a lie:
 * every press makes the alarm LOUDER (and the label more sarcastic).
 * Real solutions (two!):
 *   1. Drag the plug out of the wall socket.
 *   2. Drag the pillow onto the clock and keep it there for 3 seconds.
 * Clue: after the 2nd press the plug starts wiggling and sparkling.
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, circle, clamp, dist, rr, text } from '../../core/draw';
import { el, px, setTransform } from '../../ui/dom';
import { defineLevel, type LevelStrings } from '../types';
import './style.css';

interface S extends LevelStrings {
  offLabels: string[];
  snooze: string[];
  dad: string;
  unplugged: string;
  muffled: string;
  wake: string;
}


/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  WAKE_TIME: 13,
  PRESS_PENALTY: 0.1,
  MUFFLE_NEEDED: 3,
  UNPLUG_DIST: 42,
};

export default defineLevel<S, typeof TUNE>({
  id: '11-alarm-clock',
  mechanic: 'environment',
  tune: TUNE,
  timeLimit: 20,
  strings: {
    vi: {
      title: 'Tắt Báo Thức',
      instruction: 'Tắt báo thức trước khi bố dậy!',
      hints: [
        'Nút TẮT có vẻ... không đáng tin.',
        'Đồng hồ này chạy bằng điện mà, đúng không?',
        'Kéo phích cắm ra khỏi ổ điện. Hoặc kéo gối đè lên đồng hồ 3 giây.',
      ],
      offLabels: ['TẮT', 'TẮT?', 'THẬT KHÔNG?', 'BÁO LẠI!', 'HẾT PIN RỒI', 'ĐỪNG BẤM NỮA'],
      snooze: ['BÁO LẠI SAU 0 PHÚT!', 'TO HƠN NỮA!', 'REEENG!!'],
      dad: 'AI ĐẤY?!',
      unplugged: 'Pựt!',
      muffled: 'Đồng hồ ngủ quên rồi...',
      wake: 'Bố sắp dậy',
    },
    en: {
      title: 'Snooze Panic',
      instruction: 'Stop the alarm before Dad wakes up!',
      hints: [
        'That OFF button seems... untrustworthy.',
        'This clock runs on electricity, right?',
        'Pull the plug out of the socket. Or drag the pillow onto the clock for 3 seconds.',
      ],
      offLabels: ['OFF', 'OFF?', 'REALLY?', 'SNOOZE!', 'NO BATTERY', 'STOP IT'],
      snooze: ['SNOOZE: 0 MINUTES!', 'EVEN LOUDER!', 'BRRRING!!'],
      dad: 'WHO\'S THERE?!',
      unplugged: 'Pop!',
      muffled: 'The clock fell asleep...',
      wake: 'Dad waking up',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s } = ctx;
    const clock = { x: W / 2 - 10, y: Math.round(H * 0.5) };
    const socket = { x: W - 34, y: Math.round(H * 0.66) };
    const floorY = Math.round(H * 0.76);
    const plug = { x: socket.x, y: socket.y };
    const pillow = { x: 74, y: floorY + 34, w: 104, h: 56 };

    let wake = 0;
    let presses = 0;
    let beepT = 0;
    let jump = 0;
    let muffleT = 0;
    let drag: 'plug' | 'pillow' | null = null;
    let dragOff = { x: 0, y: 0 };
    let done: 'unplug' | 'muffle' | 'dad' | null = null;

    const btn = ctx.addDom(el('button', 'l4-btn', s.offLabels[0]));
    btn.style.transform = `translate(${clock.x - 55}px, ${clock.y + 54}px)`;

    const plugged = () => dist(plug.x, plug.y, socket.x, socket.y) < T.UNPLUG_DIST;
    const covered = () => Math.abs(pillow.x - clock.x) < 52 && Math.abs(pillow.y - clock.y) < 48;
    const loudness = () => 1 + presses * 0.3;
    const wiggle = () => presses >= 2 || ctx.failCount >= 3 || ctx.pity >= 1;

    ctx.on('down', (p, target) => {
      if (target === btn) {
        presses++;
        wake = Math.min(1, wake + T.PRESS_PENALTY);
        jump = 1;
        btn.textContent = s.offLabels[Math.min(presses, s.offLabels.length - 1)];
        ctx.cue('reverse_trap', { pitch: 1 + presses * 0.1 }); // the "off" button makes it louder
        audio.play('alarm', { vol: 1.4, pitch: 1.2 });
        fx.text(clock.x, clock.y - 80, s.snooze[(presses - 1) % s.snooze.length], C.red, 20);
        fx.shake(4, 0.2);
        return;
      }
      if (dist(p.x, p.y, plug.x, plug.y) < 34) {
        drag = 'plug';
        dragOff = { x: plug.x - p.x, y: plug.y - p.y };
      } else if (Math.abs(p.x - pillow.x) < pillow.w / 2 + 10 && Math.abs(p.y - pillow.y) < pillow.h / 2 + 10) {
        drag = 'pillow';
        dragOff = { x: pillow.x - p.x, y: pillow.y - p.y };
      }
    });
    ctx.on('move', (p) => {
      if (drag === 'plug') {
        plug.x = clamp(p.x + dragOff.x, 20, W - 16);
        plug.y = clamp(p.y + dragOff.y, 80, H - 20);
      } else if (drag === 'pillow') {
        pillow.x = clamp(p.x + dragOff.x, pillow.w / 2, W - pillow.w / 2);
        pillow.y = clamp(p.y + dragOff.y, 90, H - pillow.h / 2);
      }
    });
    ctx.on('up', () => {
      drag = null;
    });

    function finish(how: 'unplug' | 'muffle') {
      done = how;
      if (how === 'unplug') {
        audio.play('pop', { pitch: 0.8 });
        fx.burst(socket.x, socket.y, { count: 14, colors: [C.yellow, C.white], speed: 260 });
        fx.text(socket.x - 30, socket.y - 40, s.unplugged, C.ink, 24);
      } else {
        fx.text(clock.x, clock.y - 80, s.muffled, C.purple, 18);
      }
      btn.classList.add('dead');
      ctx.win(clock);
    }

    return {
      update(dt) {
        jump = Math.max(0, jump - dt * 4);
        if (!done) {
          const muffled = covered();
          if (!plugged()) return finish('unplug');
          if (muffled) {
            muffleT += dt;
            if (muffleT >= T.MUFFLE_NEEDED) return finish('muffle');
          } else {
            muffleT = Math.max(0, muffleT - dt * 2);
          }
          wake += dt * (muffled ? -0.04 : loudness() / T.WAKE_TIME);
          wake = clamp(wake, 0, 1);
          beepT -= dt;
          if (beepT <= 0) {
            beepT = 0.5 / loudness();
            audio.play('alarm', { vol: muffled ? 0.2 : Math.min(1.6, 0.6 + presses * 0.25), pitch: 1 + presses * 0.06 });
          }
          if (wake >= 1) {
            done = 'dad';
            audio.play('shout');
            fx.shake(12, 0.5);
            const closeness = Math.max(clamp(dist(plug.x, plug.y, socket.x, socket.y) / T.UNPLUG_DIST, 0, 1), muffleT / T.MUFFLE_NEEDED);
            ctx.lose({ tag: presses >= 2 ? 'trick.fakebutton' : 'env.loud', closeness, focus: { x: 100, y: 150 } });
          }
        }
        const sh = shakeAmp();
        const ox = Math.sin(ctx.time * 60) * sh;
        setTransform(btn, `translate(${px(clock.x - 55 + ox)}px, ${px(clock.y + 54 - jump * 14)}px)`);
      },

      render(g) {
        const t = ctx.time;
        g.fillStyle = '#e4dcff';
        g.fillRect(0, 0, W, floorY);
        g.fillStyle = '#b89470';
        g.fillRect(0, floorY, W, H - floorY);
        g.fillStyle = C.ink;
        g.fillRect(0, floorY - 2, W, 3);
        g.lineWidth = 3;
        g.strokeStyle = C.ink;

        // window with curtain
        g.fillStyle = '#9fd8ff';
        rr(g, W - 120, 70, 90, 80, 6);
        g.fill();
        g.stroke();
        g.fillStyle = '#ff9fb4';
        rr(g, W - 126, 64, 30, 92, 6);
        g.fill();
        g.stroke();

        // bed + dad
        g.fillStyle = '#8a6a4a';
        rr(g, 14, 120, 210, 110, 10);
        g.fill();
        g.stroke();
        g.fillStyle = C.white;
        rr(g, 22, 128, 74, 40, 14);
        g.fill();
        g.stroke();
        const dadAwake = done === 'dad';
        drawAdult(g, 60, 148, 0.55, {
          body: false, mustache: true, hair: 'dark',
          eyes: dadAwake ? 'angry' : wake > 0.6 ? 'grumpy' : 'closed',
          mouth: dadAwake ? 'open' : 'o',
        });
        g.fillStyle = '#5cb8ff';
        rr(g, 70, 160, 150, 64, 12);
        g.fill();
        g.stroke();
        if (!dadAwake) text(g, wake > 0.6 ? 'z?' : 'Zzz', 110, 122 - ((t * 8) % 8), 18, C.ink);
        else bubble(g, 96, 120, s.dad, 18);

        // wake meter
        text(g, `😴 ${s.wake}`, 236, 238, 12, C.ink, { align: 'left' });
        g.fillStyle = C.white;
        rr(g, 236, 248, 100, 12, 6);
        g.fill();
        g.stroke();
        g.fillStyle = wake > 0.7 ? C.red : C.yellow;
        if (wake > 0) {
          rr(g, 238, 250, 96 * wake, 8, 4);
          g.fill();
        }

        // nightstand
        g.fillStyle = '#c08a5a';
        rr(g, clock.x - 70, clock.y + 46, 140, floorY - clock.y - 46, 6);
        g.fill();
        g.stroke();

        // socket + cord + plug
        g.fillStyle = C.white;
        rr(g, socket.x - 16, socket.y - 20, 32, 40, 6);
        g.fill();
        g.stroke();
        g.fillStyle = C.ink;
        g.fillRect(socket.x - 6, socket.y - 6, 3, 10);
        g.fillRect(socket.x + 3, socket.y - 6, 3, 10);
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(clock.x + 44, clock.y + 20);
        g.bezierCurveTo(clock.x + 90, floorY + 20, plug.x - 60, floorY + 10, plug.x - 14, plug.y);
        g.stroke();
        const wig = wiggle() && plugged() && !done ? Math.sin(t * 30) * 2 : 0;
        g.lineWidth = 3;
        g.fillStyle = '#3a3a48';
        rr(g, plug.x - 18 + wig, plug.y - 12, 22, 24, 6);
        g.fill();
        g.stroke();
        if (wiggle() && plugged() && !done && Math.sin(t * 8) > 0) text(g, '✨', plug.x - 24, plug.y - 22, 16, C.yellow);

        // alarm clock
        const sh = shakeAmp();
        const ox = Math.sin(t * 60) * sh;
        const oy = -jump * 14;
        drawClock(g, clock.x + ox, clock.y + oy, t, !!done && done !== 'dad');

        // pillow (drawn on top so it can cover the clock)
        g.save();
        g.translate(pillow.x, pillow.y);
        g.rotate(drag === 'pillow' ? Math.sin(t * 10) * 0.05 : -0.05);
        g.fillStyle = C.white;
        rr(g, -pillow.w / 2, -pillow.h / 2, pillow.w, pillow.h, 22);
        g.fill();
        g.stroke();
        g.strokeStyle = 'rgba(45,34,53,0.2)';
        g.beginPath();
        g.moveTo(-30, -6);
        g.quadraticCurveTo(0, 4, 30, -6);
        g.stroke();
        g.restore();
        if (covered() && !done) {
          const k = muffleT / T.MUFFLE_NEEDED;
          g.lineWidth = 5;
          g.strokeStyle = C.purple;
          g.beginPath();
          g.arc(pillow.x, pillow.y - pillow.h / 2 - 16, 10, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
          g.stroke();
        }

        // the kid, panicking in the corner
        const mood: Mood = done === 'dad' ? 'cry' : done ? 'happy' : wake > 0.6 ? 'panic' : 'nervous';
        drawBoy(g, 70, floorY - 50, 0.6, mood, { t, look: clock });
      },

      timeoutReason() {
        return { tag: 'env.loud', closeness: wake };
      },
    };

    function shakeAmp() {
      if (done) return 0;
      return covered() ? 0.5 : 1.5 + presses * 1.2;
    }
  },
});

function drawClock(g: CanvasRenderingContext2D, x: number, y: number, t: number, dead: boolean) {
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  // bells
  g.fillStyle = C.yellow;
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.arc(x + sx * 30, y - 38, 14, Math.PI, 0);
    g.closePath();
    g.fill();
    g.stroke();
  }
  // legs
  g.beginPath();
  g.moveTo(x - 26, y + 34);
  g.lineTo(x - 34, y + 46);
  g.moveTo(x + 26, y + 34);
  g.lineTo(x + 34, y + 46);
  g.stroke();
  g.fillStyle = C.red;
  circle(g, x, y, 44);
  g.fill();
  g.stroke();
  g.fillStyle = C.white;
  circle(g, x, y, 34);
  g.fill();
  g.stroke();
  if (dead) {
    g.beginPath();
    g.moveTo(x - 18, y - 10); g.lineTo(x - 6, y + 2);
    g.moveTo(x - 6, y - 10); g.lineTo(x - 18, y + 2);
    g.moveTo(x + 6, y - 10); g.lineTo(x + 18, y + 2);
    g.moveTo(x + 18, y - 10); g.lineTo(x + 6, y + 2);
    g.stroke();
    return;
  }
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x, y - 24);
  g.moveTo(x, y);
  g.lineTo(x + Math.cos(t * 8) * 18, y + Math.sin(t * 8) * 18);
  g.stroke();
  text(g, '!', x - 56 + Math.sin(t * 40) * 2, y - 40, 22, C.red);
  text(g, '!', x + 56 - Math.sin(t * 40) * 2, y - 40, 22, C.red);
}
