/**
 * LEVEL 37 — "Tắt Báo Thức Mà Không Bấm Nhầm 'Báo Lại Sau 5 Phút'" (12 s)  · misdirection
 *
 * The phone rings. SLIDE the "Tắt hẳn" knob in the direction of its arrow (left or right — it changes
 * from attempt to attempt) to turn the alarm off.
 * Traps:
 *   - the huge, glowing "Báo lại +5 phút" button in the middle: touching it = snooze = late (lose)
 *   - half-asleep: the eyelids droop now and then and hide the arrow for a moment
 *   - sliding the wrong way just bounces back (and the alarm gets louder)
 *
 * Touch edge cases: the slide must start ON the knob (a swipe that starts on the snooze button is a
 * snooze — that's the trap); releasing before the end springs the knob back; a cancelled pointer too.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  time: string;
  snooze: string;
  off: string;
  late: string;
  awake: string;
}

const TUNE = {
  SLIDE: 120, // knob travel needed
  KNOB_R: 34,
  BLINK_EVERY: 2.6, // eyelids droop this often…
  BLINK_LEN: 0.6, // … for this long
};

export default defineLevel<S, typeof TUNE>({
  id: '37-snooze-alarm',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 12,
  strings: {
    vi: {
      title: 'Tắt Báo Thức Mà Không Bấm "Báo Lại 5 Phút"',
      instruction: 'VUỐT nút "Tắt hẳn" theo chiều mũi tên!',
      hints: ['Cái nút to sáng nhất là cái nút hại cậu.', 'Nhìn kỹ mũi tên: hôm nay nó chỉ chiều nào?', 'Vuốt từ đúng cái nút tròn, một mạch tới cuối.'],
      time: '06:30',
      snooze: '😴 Báo lại +5 phút',
      off: 'Tắt hẳn',
      late: 'MUỘN HỌC RỒI!!!',
      awake: 'Dậy rồi! ☀️',
    },
    en: {
      title: 'Turn Off the Alarm Without Hitting Snooze',
      instruction: 'SLIDE the "Stop" knob in the direction of its arrow!',
      hints: ['The biggest, brightest button is the one that hurts you.', 'Look at the arrow: which way does it point today?', 'Slide from the round knob, in one go, to the end.'],
      time: '06:30',
      snooze: '😴 Snooze +5 min',
      off: 'Stop',
      late: 'LATE FOR SCHOOL!!!',
      awake: 'Awake! ☀️',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const dir = Math.random() < 0.5 ? -1 : 1; // which way "off" slides, this attempt
    const track = { y: H * 0.84, x0: W / 2 - 130, x1: W / 2 + 130 };
    const home = dir > 0 ? track.x0 + 40 : track.x1 - 40;
    const snoozeB = { x: 30, y: H * 0.48, w: W - 60, h: 110 };
    let knob = 0; // 0..1 slide progress
    let best = 0;
    let dragging = false;
    let startX = 0;
    let wrongWay = 0;
    let off = false;
    let offT = 0;
    let ringT = 0;
    const knobX = () => home + dir * knob * T.SLIDE;
    const sleepy = () => ctx.time % T.BLINK_EVERY > T.BLINK_EVERY - T.BLINK_LEN;

    ctx.on('down', (p) => {
      if (off) return;
      if (Math.hypot(p.x - knobX(), p.y - track.y) < T.KNOB_R + 16) {
        dragging = true;
        startX = p.x;
        return;
      }
      if (p.x >= snoozeB.x && p.x <= snoozeB.x + snoozeB.w && p.y >= snoozeB.y && p.y <= snoozeB.y + snoozeB.h) {
        audio.play('ding', { pitch: 0.8 });
        haptics.fire('fail');
        fx.text(W / 2, H * 0.4, s.late, C.red, 24);
        ctx.lose({ tag: 'alarm.snooze', closeness: clamp(best, 0, 0.95), focus: { x: W / 2, y: snoozeB.y + 50 } });
      }
    });
    ctx.on('move', (p) => {
      if (!dragging || off) return;
      const along = (p.x - startX) * dir;
      if (along < -24) {
        // wrong way: bounce, the alarm gets louder
        dragging = false;
        knob = 0;
        wrongWay++;
        audio.play('alarm');
        haptics.fire('bump');
        return;
      }
      knob = clamp(along / T.SLIDE, 0, 1);
      best = Math.max(best, knob);
      if (knob >= 1) {
        off = true;
        dragging = false;
        audio.play('sparkle');
        fx.text(W / 2, H * 0.4, s.awake, C.green, 24);
      }
    });
    ctx.on('up', () => (dragging = false));

    return {
      update(dt) {
        if (off) {
          offT += dt;
          if (offT > 0.5 && !ctx.over) ctx.win({ x: W / 2, y: track.y });
          return;
        }
        if (ctx.over) return;
        if (!dragging) knob = Math.max(0, knob - dt * 4);
        ringT -= dt;
        if (ringT <= 0) {
          ringT = 1.1 - Math.min(0.6, wrongWay * 0.2);
          audio.play('alarm', { vol: 0.4 + wrongWay * 0.2 });
        }
      },
      render(g) {
        g.fillStyle = '#1d1b2c';
        g.fillRect(0, 0, W, H);
        const shake = ctx.over ? 0 : Math.sin(ctx.time * 50) * (2 + wrongWay);
        text(g, s.time, W / 2 + shake, H * 0.16, 64, C.white);
        // the tempting snooze button
        const glow = 0.75 + Math.sin(ctx.time * 6) * 0.25;
        g.fillStyle = `rgba(255,207,92,${glow})`;
        g.strokeStyle = C.white;
        g.lineWidth = 4;
        rr(g, snoozeB.x, snoozeB.y, snoozeB.w, snoozeB.h, 28);
        g.fill();
        g.stroke();
        text(g, s.snooze, W / 2, snoozeB.y + snoozeB.h / 2 + 1, 24, C.ink);
        // the slider
        g.fillStyle = 'rgba(255,255,255,0.15)';
        rr(g, track.x0, track.y - 32, track.x1 - track.x0, 64, 32);
        g.fill();
        text(g, `${dir > 0 ? '' : '◀◀ '}${s.off}${dir > 0 ? ' ▶▶' : ''}`, W / 2, track.y, 16, 'rgba(255,255,255,0.7)');
        g.fillStyle = C.red;
        g.strokeStyle = C.white;
        g.beginPath();
        g.arc(knobX(), track.y, T.KNOB_R, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        text(g, dir > 0 ? '➜' : '⬅', knobX(), track.y + 1, 22, C.white);
        // half asleep: eyelids
        if (sleepy() && !off && !ctx.over) {
          g.fillStyle = 'rgba(10,8,20,0.9)';
          g.fillRect(0, 0, W, H * 0.45);
          g.fillRect(0, H * 0.72, W, H * 0.28);
        }
        const mood: Mood = off ? 'happy' : ctx.over ? 'panic' : 'sleepy';
        drawBoy(g, 50, H * 0.36, 0.45, mood);
      },
      timeoutReason() {
        return { tag: 'alarm.late', closeness: clamp(best, 0, 0.95) };
      },
      debug: () => ({ dir, knob: +knob.toFixed(2), best: +best.toFixed(2), wrongWay, sleepy: sleepy(), knobX: Math.round(knobX()), knobY: Math.round(track.y), snoozeX: W / 2, snoozeY: Math.round(snoozeB.y + snoozeB.h / 2) }),
    };
  },
});
