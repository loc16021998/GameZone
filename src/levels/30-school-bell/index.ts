/**
 * LEVEL 30 — "Bấm Chuông Báo Giờ Ra Chơi Đúng Phút Thứ 45" (12 s)  · timing
 *
 * TAP the bell exactly when the second hand reaches the end-of-period mark (44:59 → 45:00).
 * The clock is "honest" until the last 5 seconds, then it trolls rhythm-counters:
 *   - it ticks BACK one second,
 *   - then skips one,
 *   - and right before the mark it twitches onto the mark for a split second and back (a fake arrival).
 * Tap early = the class isn't over (lose, near miss when very close). Too late = everybody already ran out.
 *
 * Touch edge cases: the bell has a generous hit area; one tap decides (finger-down).
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  early: string;
  late: string;
  ring: string;
  teacher: string;
}

/** Displayed second for each whole second of play (index = floor(time)). 60 = the mark. */
const SCHEDULE = [50, 51, 52, 53, 54, 55, 56, 55, 57, 59, 60];

const TUNE = {
  MARK_AT: 10, // play time when the hand truly reaches the mark
  WINDOW: 0.7, // seconds after the mark that still count
  FAKE_AT: 9.55, // the twitch onto the mark (a fake arrival)…
  FAKE_LEN: 0.14, // … for this long
  BELL_R: 70,
};

export default defineLevel<S, typeof TUNE>({
  id: '30-school-bell',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 12,
  strings: {
    vi: {
      title: 'Bấm Chuông Ra Chơi Đúng Phút Thứ 45',
      instruction: 'CHẠM chuông khi kim giây chạm vạch hết tiết!',
      hints: ['Đừng đếm nhịp, hãy nhìn kim.', 'Mấy giây cuối đồng hồ hơi… say. Kim có thể lùi, có thể nhảy.', 'Kim chạm vạch rồi giật lại là kim lừa. Chờ nó đứng hẳn trên vạch.'],
      early: 'Chưa hết tiết mà em!',
      late: 'Cả lớp chạy hết rồi…',
      ring: 'REEENG!!!',
      teacher: 'Còn 1 phút nữa…',
    },
    en: {
      title: 'Ring the Bell at Minute 45 Sharp',
      instruction: 'TAP the bell when the second hand hits the end-of-class mark!',
      hints: ["Don't count the beat, watch the hand.", 'The clock gets a bit… drunk in the last seconds. It may go back or jump.', 'If the hand touches the mark and twitches back, it lied. Wait until it stays.'],
      early: "Class isn't over yet!",
      late: 'Everyone already ran out…',
      ring: 'RIIING!!!',
      teacher: 'One more minute…',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const clock = { x: W / 2, y: H * 0.3, r: 92 };
    const bell = { x: W / 2, y: H * 0.74 };
    let rung = false;
    let lastShown = -1;
    const shown = () => {
      if (ctx.time >= T.FAKE_AT && ctx.time < T.FAKE_AT + T.FAKE_LEN) return 60; // the fake arrival
      if (ctx.time >= T.MARK_AT) return 60;
      return SCHEDULE[clamp(Math.floor(ctx.time), 0, SCHEDULE.length - 1)];
    };

    ctx.on('down', (p) => {
      if (rung || Math.hypot(p.x - bell.x, p.y - bell.y) > T.BELL_R + 20) return;
      rung = true;
      audio.play('alarm');
      haptics.fire('tap');
      if (ctx.time < T.MARK_AT) {
        fx.text(W / 2, H * 0.56, s.early, C.red, 20);
        return ctx.lose({ tag: shown() === 60 ? 'bell.fake' : 'bell.early', closeness: clamp(ctx.time / T.MARK_AT, 0, 0.97), focus: bell });
      }
      if (ctx.time <= T.MARK_AT + T.WINDOW) {
        fx.text(W / 2, H * 0.56, s.ring, C.green, 26);
        return ctx.win(bell);
      }
      fx.text(W / 2, H * 0.56, s.late, C.red, 18);
      return ctx.lose({ tag: 'bell.late', closeness: 0.5, focus: bell });
    });

    return {
      update() {
        if (ctx.over) return;
        const sec = shown();
        if (sec !== lastShown) {
          lastShown = sec;
          audio.play('tick');
        }
        // everybody runs out on their own shortly after the mark: decided > 1 s before the clock ends,
        // so the engine never treats ringing late as "almost there"
        if (ctx.time > T.MARK_AT + T.WINDOW + 0.2) ctx.lose({ tag: 'bell.late', closeness: 0.5, focus: bell });
      },
      render(g) {
        g.fillStyle = '#fbf3df';
        g.fillRect(0, 0, W, H);
        // wall clock
        g.fillStyle = C.white;
        g.strokeStyle = C.ink;
        g.lineWidth = 6;
        g.beginPath();
        g.arc(clock.x, clock.y, clock.r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        for (let i = 0; i < 60; i++) {
          const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
          const long = i % 5 === 0;
          g.lineWidth = long ? 4 : 2;
          g.strokeStyle = i === 0 ? C.red : C.ink;
          g.beginPath();
          g.moveTo(clock.x + Math.cos(a) * (clock.r - (long ? 16 : 9)), clock.y + Math.sin(a) * (clock.r - (long ? 16 : 9)));
          g.lineTo(clock.x + Math.cos(a) * (clock.r - 4), clock.y + Math.sin(a) * (clock.r - 4));
          g.stroke();
        }
        text(g, '45', clock.x, clock.y - clock.r - 18, 16, C.red);
        // minute hand at ~44:5x, second hand from the schedule
        const sec = shown();
        const minA = ((44 + sec / 60) / 60) * Math.PI * 2 - Math.PI / 2;
        g.strokeStyle = C.ink;
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(clock.x, clock.y);
        g.lineTo(clock.x + Math.cos(minA) * 56, clock.y + Math.sin(minA) * 56);
        g.stroke();
        const secA = (sec / 60) * Math.PI * 2 - Math.PI / 2;
        g.strokeStyle = C.red;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(clock.x, clock.y);
        g.lineTo(clock.x + Math.cos(secA) * 80, clock.y + Math.sin(secA) * 80);
        g.stroke();
        text(g, sec >= 60 ? '45:00' : `44:${String(sec).padStart(2, '0')}`, clock.x, clock.y + clock.r + 26, 18, C.ink);
        // teacher still talking
        drawAdult(g, 60, H * 0.56, 0.55, { eyes: 'open', mouth: 'open', hair: 'gray', shirt: C.teal });
        if (!ctx.over) bubble(g, 80, H * 0.5, s.teacher, 12);
        // the bell
        g.fillStyle = C.yellow;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        g.beginPath();
        g.arc(bell.x, bell.y, T.BELL_R, Math.PI, 0);
        g.lineTo(bell.x + T.BELL_R + 10, bell.y + 18);
        g.lineTo(bell.x - T.BELL_R - 10, bell.y + 18);
        g.closePath();
        g.fill();
        g.stroke();
        rr(g, bell.x - 12, bell.y - T.BELL_R - 14, 24, 16, 6);
        g.fill();
        g.stroke();
        const mood: Mood = ctx.over ? (ctx.time >= T.MARK_AT && rung ? 'happy' : 'cry') : 'focus';
        drawBoy(g, W - 50, H * 0.9, 0.5, mood, { look: clock });
      },
      timeoutReason() {
        return { tag: 'bell.late', closeness: 0.5 };
      },
      debug: () => ({ shown: shown(), bellX: bell.x, bellY: Math.round(bell.y) }),
    };
  },
});
