/**
 * LEVEL 60 — "Bốc Số Chờ Gọi" (20 s)  · misdirection  · content update (4/4)
 *
 * Your ticket: "QUẦY A · số 47" (blue). Two counters call numbers on screens, with the same "ting-tong". Tap
 * "TỚI LƯỢT TÔI!" while COUNTER A shows your number (before it moves on).
 *
 * The trick (one): counter B (orange) calls YOUR number first, with the same chime. Tapping then → "Đó là quầy B!"
 * (lose). Counter A gets there a few calls later.
 *
 * Fair: the ticket shows the counter letter AND its colour; each screen is labelled and coloured the same way; a
 * number stays on screen for 1.3 s; the button never moves.
 * Near miss: tapping one number early on counter A, or letting your number pass (it was just called).
 * Tags: ticket.early · ticket.wrongdesk (a "fooled" bait) · ticket.missed
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  ticket: string;
  deskA: string;
  deskB: string;
  go: string;
  early: string;
  wrongDesk: string;
  missed: string;
  ok: string;
  soClose: string;
}

const TUNE = {
  CALL_T: 1.3, // s a number stays on a screen
  BEFORE: 5, // counter A starts this many numbers before yours
  B_AT: 2, // counter B shows your number after this many calls (A is then BEFORE − B_AT = 3 below it)
  GRACE: 0.15, // s after A moved on: a tap still counts for your number
};

const A_COL = '#5cb8ff';
const B_COL = '#ff9f43';

export default defineLevel<S, typeof TUNE>({
  id: '60-queue-number',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 20,
  strings: {
    vi: {
      title: 'Bốc Số Chờ Gọi',
      instruction: 'Vé của bạn ở QUẦY A. Bấm khi quầy A gọi đúng số của bạn!',
      hints: [
        'Tiếng "ting-tong" nào nghe cũng giống nhau. Màn hình thì không.',
        'Có hai quầy cùng gọi số. Nhìn chữ và màu trên vé của bạn.',
        'Quầy B (màu cam) sẽ gọi số của bạn trước. Đợi quầy A (màu xanh).',
      ],
      ticket: 'QUẦY A · Số {n}',
      deskA: 'QUẦY A',
      deskB: 'QUẦY B',
      go: 'TỚI LƯỢT TÔI! 🙋',
      early: 'Chưa tới số của bạn! 😅',
      wrongDesk: 'Đó là quầy B mà! 😅',
      missed: 'Gọi qua số của bạn rồi! 😭',
      ok: 'Mời bạn vào quầy A! ✅',
      soClose: '😱 Chỉ lệch có một số!',
    },
    en: {
      title: 'Take a Number',
      instruction: 'Your ticket is for DESK A. Tap when desk A calls your number!',
      hints: [
        'Every "ding-dong" sounds the same. The screens don\'t look the same.',
        'Two desks call numbers. Check the letter and colour on your ticket.',
        'Desk B (orange) calls your number first. Wait for desk A (blue).',
      ],
      ticket: 'DESK A · No. {n}',
      deskA: 'DESK A',
      deskB: 'DESK B',
      go: "IT'S MY TURN! 🙋",
      early: 'Not your number yet! 😅',
      wrongDesk: 'That was desk B! 😅',
      missed: 'They already called you! 😭',
      ok: 'Desk A is ready for you! ✅',
      soClose: '😱 Off by just one number!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const mine = 21 + Math.floor(Math.random() * 70); // 21..90
    let a = mine - T.BEFORE; // counter A's current number
    const b0 = mine - T.B_AT; // counter B starts 2 below your number and moves on A's beat: it calls YOURS first
    let aT = 0; // time on A's current number
    let bShown = b0; // B's current number
    let bCalls = 0;
    let sinceMine = 99; // s since A moved past your number
    let done = false;
    type Box = { x: number; y: number; w: number; h: number };
    const goB: Box = { x: W / 2 - 125, y: H * 0.8, w: 250, h: 76 };
    const inR = (p: Vec, r: Box) => p.x >= r.x - 6 && p.x <= r.x + r.w + 6 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6;
    const screen = (i: 0 | 1): Box => ({ x: i === 0 ? 20 : W / 2 + 8, y: H * 0.2, w: W / 2 - 28, h: 120 });
    const lose = (tag: string, msg: string, c: number) => {
      done = true;
      fx.text(W / 2, H * 0.55, msg, C.red, 18);
      if (c >= 0.85) fx.text(W / 2, H * 0.55 + 26, s.soClose, C.purple, 14);
      ctx.lose({ tag, closeness: c, focus: { x: W / 2, y: H * 0.3 } });
    };

    ctx.on('down', (p) => {
      if (done || ctx.over || !inR(p, goB)) return;
      if (a === mine || (a === mine + 1 && sinceMine <= T.GRACE)) {
        done = true;
        audio.play('ding');
        haptics.fire('tap');
        fx.text(W / 2, H * 0.55, s.ok, C.green, 18);
        return ctx.win({ x: screen(0).x + screen(0).w / 2, y: H * 0.3 });
      }
      if (bShown === mine && a < mine) {
        ctx.cue('reverse_trap');
        return lose('ticket.wrongdesk', s.wrongDesk, 0.55);
      }
      audio.play('error');
      lose('ticket.early', s.early, a === mine - 1 ? 0.9 : 0.2 + 0.1 * (T.BEFORE - (mine - a)));
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        aT += dt;
        sinceMine += dt;
        if (aT >= T.CALL_T) {
          aT = 0;
          if (a === mine) sinceMine = 0;
          a++;
          audio.play('ding', { vol: 0.5 });
          // B calls on the same beat (same chime) and reaches YOUR number while A is still 3 below it
          bCalls++;
          bShown = b0 + bCalls;
        }
        // your number has passed on A (after the short grace): missed
        if (a === mine + 1 && sinceMine > T.GRACE) lose('ticket.missed', s.missed, 0.9);
      },
      render(g) {
        g.fillStyle = '#eef2f5';
        g.fillRect(0, 0, W, H);
        ([0, 1] as const).forEach((i) => {
          const r = screen(i);
          const col = i === 0 ? A_COL : B_COL;
          g.fillStyle = '#1c1424';
          g.strokeStyle = col;
          g.lineWidth = 5;
          rr(g, r.x, r.y, r.w, r.h, 14);
          g.fill();
          g.stroke();
          text(g, i === 0 ? s.deskA : s.deskB, r.x + r.w / 2, r.y + 22, 15, col);
          text(g, String(i === 0 ? a : bShown), r.x + r.w / 2, r.y + 72, 48, col);
        });
        // your ticket (letter + colour)
        const tx = W / 2 - 110;
        const ty = H * 0.48;
        g.fillStyle = '#ffffff';
        g.strokeStyle = A_COL;
        g.lineWidth = 5;
        rr(g, tx, ty, 220, 64, 12);
        g.fill();
        g.stroke();
        text(g, '🎫 ' + s.ticket.replace('{n}', String(mine)), W / 2, ty + 32, 20, C.ink);
        g.fillStyle = C.teal;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, goB.x, goB.y, goB.w, goB.h, 26);
        g.fill();
        g.stroke();
        text(g, s.go, W / 2, goB.y + goB.h / 2 + 1, 22, C.white, { stroke: C.ink, strokeWidth: 4 });
        const mood: Mood = ctx.over && done ? (a === mine ? 'happy' : 'cry') : a >= mine - 1 ? 'focus' : 'nervous';
        drawBoy(g, 30, H * 0.93, 0.26, mood);
      },
      timeoutReason() {
        return { tag: 'ticket.missed', closeness: a >= mine ? 0.9 : 0.3 };
      },
      debug: () => ({
        mine,
        a,
        b: bShown,
        aT: +aT.toFixed(3),
        sinceMine: +Math.min(99, sinceMine).toFixed(3),
        goX: W / 2,
        goY: Math.round(goB.y + goB.h / 2),
        goTop: Math.round(goB.y),
        H: Math.round(H),
      }),
    };
  },
});
