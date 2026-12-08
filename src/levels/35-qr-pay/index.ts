/**
 * LEVEL 35 — "Chuyển Tiền / Quét Mã Khi Mạng Chập Chờn" (13 s)  · patience
 *
 * PRESS AND HOLD "Xác nhận" until the payment completes.
 *   - letting go before 90 % starts it over;
 *   - at 90 % the spinner stalls on "Đang dò sóng…" for ~1.5 s. Keep holding, stay calm: it resumes.
 *   - "bấm loạn": tapping during the stall — or the blinking "Thử lại" button — cancels the payment (lose).
 *   - lifting during the stall pauses it (no harm); press and hold again to let it finish.
 *
 * Touch edge cases: the hold belongs to the finger that started it (multi-touch safe); a second finger
 * tapping during the stall counts as panic; a cancelled pointer = letting go.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  confirm: string;
  signal: string;
  retry: string;
  cancelled: string;
  paid: string;
  shop: string;
}

const TUNE = {
  HOLD: 3, // seconds of holding to complete (not counting the stall)
  STALL_AT: 0.9,
  STALL: 1.5,
  PANIC_TAPS: 2, // this many taps during the stall = cancelled
};

export default defineLevel<S, typeof TUNE>({
  id: '35-qr-pay',
  mechanic: 'patience',
  tune: TUNE,
  timeLimit: 13,
  strings: {
    vi: {
      title: 'Quét Mã Thanh Toán Khi Mạng Chập Chờn',
      instruction: 'NHẤN GIỮ "Xác nhận" tới khi thanh toán xong!',
      hints: ['Thả tay trước 90 % là làm lại từ đầu.', 'Đang dò sóng thì đừng bấm loạn.', 'Cái nút "Thử lại" nhấp nháy kia là cái nút hủy giao dịch đội lốt.'],
      confirm: 'Xác nhận',
      signal: 'Đang dò sóng…',
      retry: '↻ Thử lại',
      cancelled: 'GIAO DỊCH ĐÃ HỦY',
      paid: 'Thanh toán thành công ✅',
      shop: 'Trà sữa — 35.000đ',
    },
    en: {
      title: 'Paying by QR on a Flaky Network',
      instruction: 'PRESS AND HOLD "Confirm" until the payment goes through!',
      hints: ['Letting go before 90 % starts over.', "While it's searching for signal, don't panic-tap.", 'That blinking "Retry" button is a cancel button in disguise.'],
      confirm: 'Confirm',
      signal: 'Searching for signal…',
      retry: '↻ Retry',
      cancelled: 'PAYMENT CANCELLED',
      paid: 'Payment successful ✅',
      shop: 'Bubble tea — 35,000đ',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const btn = { x: W / 2 - 120, y: H * 0.76, w: 240, h: 76 };
    const retryB = { x: W / 2 - 70, y: H * 0.56, w: 140, h: 40 };
    let holdId: number | null = null;
    let prog = 0;
    let stall = -1; // ≥ 0 while stalled (seconds elapsed)
    let stalled = false; // the stall already happened
    let panic = 0;
    let paid = false;
    let paidT = 0;
    const inR = (p: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }, slop = 0) =>
      p.x >= r.x - slop && p.x <= r.x + r.w + slop && p.y >= r.y - slop && p.y <= r.y + r.h + slop;
    const cancel = () => {
      audio.play('error');
      haptics.fire('fail');
      fx.text(W / 2, H * 0.42, s.cancelled, C.red, 20);
      ctx.lose({ tag: 'pay.cancel', closeness: clamp(prog, 0, 0.95), focus: { x: W / 2, y: H * 0.45 } });
    };

    ctx.onTouch('down', (p, id) => {
      if (paid) return;
      if (stall >= 0) {
        if (inR(p, retryB, 6)) return cancel();
        if (id !== holdId) {
          panic++;
          audio.play('tick', { pitch: 1.4 });
          if (panic >= T.PANIC_TAPS) return cancel();
        }
      }
      if (holdId === null && inR(p, btn, 12)) holdId = id;
    });
    ctx.onTouch('up', (_p, id) => {
      if (id !== holdId) return;
      holdId = null;
      if (stall < 0 && !stalled && prog < T.STALL_AT) prog = 0; // let go too early: start over
    });

    return {
      update(dt) {
        if (paid) {
          paidT += dt;
          if (paidT > 0.5 && !ctx.over) ctx.win({ x: W / 2, y: H * 0.4 });
          return;
        }
        if (ctx.over) return;
        if (stall >= 0) {
          stall += dt;
          if (stall >= T.STALL) {
            stall = -1;
            stalled = true;
            audio.play('beep');
          }
          return;
        }
        if (holdId !== null) {
          prog = Math.min(1, prog + dt / T.HOLD);
          if (!stalled && prog >= T.STALL_AT) {
            prog = T.STALL_AT;
            stall = 0;
            panic = 0;
            audio.play('buzz', { vol: 0.5 });
          }
          if (prog >= 1) {
            paid = true;
            audio.play('clear');
            fx.text(W / 2, H * 0.42, s.paid, C.green, 18);
          }
        }
      },
      render(g) {
        g.fillStyle = '#eef3fb';
        g.fillRect(0, 0, W, H);
        // phone screen with the QR + amount
        g.fillStyle = C.white;
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, 30, 50, W - 60, H * 0.44, 20);
        g.fill();
        g.stroke();
        text(g, s.shop, W / 2, 80, 15, C.ink);
        for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if ((i * 7 + j * 3 + i * j) % 3 !== 0) {
          g.fillStyle = C.ink;
          g.fillRect(W / 2 - 63 + i * 18, 100 + j * 18, 16, 16);
        }
        // progress ring
        const rx = W / 2;
        const ry = H * 0.5;
        g.strokeStyle = 'rgba(45,34,53,0.15)';
        g.lineWidth = 10;
        g.beginPath();
        g.arc(rx, ry, 34, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = stall >= 0 ? C.yellow : C.teal;
        g.beginPath();
        g.arc(rx, ry, 34, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
        g.stroke();
        text(g, `${Math.floor(prog * 100)}%`, rx, ry, 15, C.ink);
        if (stall >= 0) {
          text(g, s.signal, W / 2, ry + 52, 15, C.ink);
          // the tempting "retry"
          const blink = Math.sin(ctx.time * 12) > 0;
          g.fillStyle = blink ? C.red : '#ff8a8a';
          rr(g, retryB.x, retryB.y, retryB.w, retryB.h, 12);
          g.fill();
          g.stroke();
          text(g, s.retry, W / 2, retryB.y + retryB.h / 2 + 1, 16, C.white);
        }
        // the hold button
        const held = holdId !== null;
        g.fillStyle = held ? '#2f9e8e' : C.teal;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, btn.x, btn.y + (held ? 4 : 0), btn.w, btn.h, 24);
        g.fill();
        g.stroke();
        text(g, s.confirm, W / 2, btn.y + btn.h / 2 + (held ? 5 : 1), 24, C.white, { stroke: C.ink, strokeWidth: 4 });
        const mood: Mood = ctx.over && !paid ? 'cry' : paid ? 'happy' : stall >= 0 ? 'nervous' : 'focus';
        drawBoy(g, 50, H * 0.66, 0.45, mood);
      },
      timeoutReason() {
        return { tag: 'pay.slow', closeness: clamp(prog, 0, 0.95) };
      },
      debug: () => ({ prog: +prog.toFixed(3), stalled: stall >= 0, holding: holdId !== null, panic, btnX: W / 2, btnY: Math.round(btn.y + btn.h / 2), retryX: W / 2, retryY: Math.round(retryB.y + retryB.h / 2) }),
    };
  },
});
