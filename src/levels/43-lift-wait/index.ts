/**
 * LEVEL 43 — "Thang Máy Kiên Nhẫn" (18 s)  · timing  · extra pack ("Đời Thường", 3/5)
 *
 * Step into the lift when its doors open: TAP "Bước vào" (big button, bottom).
 * The floor display counts down to "G" (one floor every ~1.1 s), then the doors SLIDE OPEN with a green ▲,
 * stay open ~1.4 s, and close.
 * The tricks:
 *   - twice on the way down the display glitches to "G" with a "ting" — but the doors stay shut (a FAKE arrival).
 *     Tapping "Bước vào" then = walking face-first into the doors → lose (bonk; NEAR if the lift was 1 floor away).
 *   - the call button blinks "BẤM GỌI!": every press only makes the lift overshoot (+1 floor to wait).
 *   - doors close before you step in → lose (late, NEAR: you just missed it).
 * Solution: ignore the "ting", wait for the doors to really open, step in calmly.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  enter: string;
  call: string;
  bonk: string;
  missed: string;
}

const TUNE = {
  START: 8, // the lift starts this many floors up
  FLOOR_T: 1.1, // s per floor
  OPEN_T: 0.45, // s for the doors to slide open
  STAY: 1.4, // s fully open before closing
  ENTER_AT: 0.6, // doors at least this open = you fit
  FAKE_T: 0.55, // s a fake "G" glitch lasts
  CALL_PENALTY: 1, // floors added per press of the blinking call button
};

type Door = 'moving' | 'opening' | 'open' | 'closing';

export default defineLevel<S, typeof TUNE>({
  id: '43-lift-wait',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 18,
  strings: {
    vi: {
      title: 'Thang Máy Kiên Nhẫn',
      instruction: 'Bấm "Bước vào" khi cửa thang máy MỞ!',
      hints: [
        'Tiếng "ting" với chữ G nhấp nháy chưa chắc là thang đã tới.',
        'Thang tới thật thì cửa trượt mở ra và có mũi tên xanh ▲.',
        'Bấm nút gọi nhiều chỉ làm thang đi lố thêm một tầng thôi.',
      ],
      enter: 'Bước vào',
      call: 'BẤM GỌI!',
      bonk: 'CỘP! Cửa còn đóng mà…',
      missed: 'Cửa đóng mất rồi!',
    },
    en: {
      title: 'Patience at the Lift',
      instruction: 'Tap "Step in" when the lift doors OPEN!',
      hints: [
        'A "ting" and a blinking G don\'t always mean the lift is here.',
        'When it really arrives, the doors slide open with a green ▲.',
        'Mashing the call button only makes it overshoot one more floor.',
      ],
      enter: 'Step in',
      call: 'CALL IT!',
      bonk: 'BONK! The doors were shut…',
      missed: 'The doors closed!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s } = ctx;
    const enterB = { x: W / 2 - 115, y: H * 0.8, w: 230, h: 78 };
    // right of the doors (they end at W/2 + 100), never on top of them
    const callB = { x: W / 2 + 106, y: H * 0.46, w: 62, h: 62 };
    const doorsX = W / 2 - 100;
    const doorsW = 200;
    const doorsY = H * 0.2;
    const doorsH = H * 0.46;
    let floor = Math.round(T.START);
    let floorT = 0;
    let door: Door = 'moving';
    let open = 0; // 0 shut … 1 fully open
    let stay = 0;
    let fakeT = -1; // ≥ 0 while a fake "G" glitch shows
    let done = false;
    let calls = 0;
    // two fake arrivals at random floors on the way down (seeded in tests), never the last floor
    const fakeFloors = new Set<number>();
    while (fakeFloors.size < 2) fakeFloors.add(2 + Math.floor(Math.random() * Math.max(1, Math.round(T.START) - 3)));
    const inR = (p: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }) =>
      p.x >= r.x - 8 && p.x <= r.x + r.w + 8 && p.y >= r.y - 8 && p.y <= r.y + r.h + 8;
    const lose = (tag: string, closeness: number, msg: string) => {
      done = true;
      fx.text(W / 2, H * 0.14, msg, C.red, 18);
      ctx.lose({ tag, closeness, focus: { x: W / 2, y: doorsY + doorsH / 2 } });
    };

    ctx.on('down', (p) => {
      if (done || ctx.over) return;
      if (inR(p, callB)) {
        // the tempting call button: the lift goes one floor too far
        calls++;
        if (door === 'moving') floor += Math.round(T.CALL_PENALTY);
        audio.play('beep', { pitch: 1.2 });
        return;
      }
      if (!inR(p, enterB)) return;
      if (open >= T.ENTER_AT && door !== 'moving') {
        done = true;
        audio.play('ding');
        ctx.win({ x: W / 2, y: doorsY + doorsH / 2 });
        return;
      }
      // walked into the shut doors: fooled by a fake "G", or just impatient
      ctx.cue(fakeT >= 0 ? 'reverse_trap' : 'physics_wobble');
      audio.play('crash', { vol: 0.6 });
      const near = door === 'moving' && floor <= 1 ? 0.9 : door === 'opening' ? 0.92 : clamp(1 - floor / T.START, 0.2, 0.8);
      lose('lift.bonk', near, s.bonk);
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (fakeT >= 0) {
          fakeT += dt;
          if (fakeT >= T.FAKE_T) fakeT = -1;
        }
        switch (door) {
          case 'moving':
            floorT += dt;
            if (floorT >= T.FLOOR_T) {
              floorT = 0;
              floor--;
              if (fakeFloors.has(floor)) {
                fakeFloors.delete(floor);
                fakeT = 0;
                audio.play('ding', { pitch: 1.1 }); // the fake "ting"
              } else audio.play('tick', { vol: 0.4 });
              if (floor <= 0) {
                floor = 0;
                door = 'opening';
                audio.play('ding');
              }
            }
            break;
          case 'opening':
            open = Math.min(1, open + dt / T.OPEN_T);
            if (open >= 1) door = 'open';
            break;
          case 'open':
            stay += dt;
            if (stay >= T.STAY) door = 'closing';
            break;
          case 'closing':
            open = Math.max(0, open - dt / T.OPEN_T);
            if (open < T.ENTER_AT) {
              audio.play('whoosh');
              lose('lift.late', 0.9, s.missed);
            }
            break;
        }
      },
      render(g) {
        g.fillStyle = '#e9e4dc';
        g.fillRect(0, 0, W, H);
        // floor display: real number, or the fake "G" glitch
        const shown = door !== 'moving' ? 'G' : fakeT >= 0 ? (Math.sin(ctx.time * 50) > 0 ? 'G' : String(floor)) : String(floor);
        g.fillStyle = C.ink;
        rr(g, W / 2 - 40, doorsY - 56, 80, 40, 8);
        g.fill();
        text(g, shown, W / 2, doorsY - 36, 26, fakeT >= 0 ? C.red : C.yellow);
        if (door !== 'moving') text(g, '▲', W / 2 + 60, doorsY - 36, 22, C.green);
        // the doors (slide apart)
        g.fillStyle = '#3d3a4b';
        g.fillRect(doorsX, doorsY, doorsW, doorsH);
        const half = doorsW / 2;
        const gapW = open * half;
        g.fillStyle = '#b9bccb';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        g.fillRect(doorsX, doorsY, half - gapW, doorsH);
        g.strokeRect(doorsX, doorsY, half - gapW, doorsH);
        g.fillRect(doorsX + half + gapW, doorsY, half - gapW, doorsH);
        g.strokeRect(doorsX + half + gapW, doorsY, half - gapW, doorsH);
        // the blinking call button
        const blink = Math.sin(ctx.time * 10) > 0;
        g.fillStyle = blink ? C.yellow : '#ffe9a8';
        rr(g, callB.x, callB.y, callB.w, callB.h, 31);
        g.fill();
        g.stroke();
        text(g, '▼', callB.x + callB.w / 2, callB.y + callB.h / 2 - 6, 22, C.ink);
        text(g, s.call, callB.x + callB.w / 2, callB.y + callB.h + 12, 11, C.ink);
        // the big "step in" button
        g.fillStyle = open >= T.ENTER_AT ? C.green : C.teal;
        g.lineWidth = 4;
        rr(g, enterB.x, enterB.y, enterB.w, enterB.h, 24);
        g.fill();
        g.stroke();
        text(g, s.enter, W / 2, enterB.y + enterB.h / 2 + 1, 24, C.white, { stroke: C.ink, strokeWidth: 4 });
        const mood: Mood = done && ctx.over && open < T.ENTER_AT ? 'cry' : open >= T.ENTER_AT ? 'happy' : fakeT >= 0 ? 'shock' : 'neutral';
        drawBoy(g, 60, H * 0.7, 0.4, mood);
      },
      timeoutReason() {
        return { tag: 'lift.slow', closeness: clamp(1 - floor / T.START, 0, 0.8) };
      },
      debug: () => ({ floor, door, open: +open.toFixed(2), fake: fakeT >= 0, calls, enterX: W / 2, enterY: Math.round(enterB.y + enterB.h / 2), callX: Math.round(callB.x + callB.w / 2), callY: Math.round(callB.y + callB.h / 2) }),
    };
  },
});
