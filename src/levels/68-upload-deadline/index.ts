/**
 * LEVEL 68 — "Nộp Bài Lúc 23:59" (18 s)  · patience  · content update (65–68)
 *
 * Homework is due at midnight. The file uploads; tap "NỘP BÀI" once the bar says 100 % ✓, before the clock hits
 * 00:00.
 *
 * The trick (one): the bar races to 99 % and the button lights up with "99%! Nộp luôn?". Submitting at 99 % sends
 * a broken file (a "fooled" bait). The bar then sits at 99 % for STALL_T seconds (the longest 1 % on earth) before
 * the real 100 % ✓ (the bar turns green).
 *
 * Fair: the percentage is big and always on screen; 100 % is green with a ✓; after 100 % there are still LATE_T s
 * before midnight; the button never moves.
 * Near miss: submitting at 99 % in the last NEAR_T s before it completes, or letting the clock hit 00:00 after 100 %.
 * Tags: upload.early · upload.fake (a "fooled" bait) · upload.late
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  send: string;
  tempt: string;
  done: string;
  early: string;
  fake: string;
  late: string;
  ok: string;
  soClose: string;
}

const TUNE = {
  START_T: 0.5, // s before the upload starts
  FILL_T: 2.5, // s: 0 → 60 %
  FAKE_AT: 3.4, // s: the jump to 99 %
  STALL_T: 3.0, // s at 99 %
  LATE_T: 4.0, // s after 100 % before midnight
  NEAR_T: 0.4, // s before 100 %: a 99 % submit is a near miss
};

export default defineLevel<S, typeof TUNE>({
  id: '68-upload-deadline',
  mechanic: 'patience',
  tune: TUNE,
  timeLimit: 18,
  strings: {
    vi: {
      title: 'Nộp Bài Lúc 23:59',
      instruction: 'Đợi file tải lên đủ 100% ✓ rồi bấm NỘP BÀI trước 00:00!',
      hints: [
        '1% cuối cùng luôn dài bằng 99% đầu tiên.',
        'Nút sáng lên chưa chắc file đã tải xong. Nhìn con số.',
        'Ở 99%, thanh tải đứng im vài giây. Đợi 100% màu xanh ✓ rồi bấm, vẫn còn kịp giờ.',
      ],
      send: 'NỘP BÀI 📤',
      tempt: '99%! Nộp luôn? 😏',
      done: '100% ✓',
      early: 'File còn đang tải lên! 😅',
      fake: 'Nộp lúc 99%, thầy nhận file lỗi! 📄💥',
      late: '00:00, cổng nộp bài đóng rồi! 😭',
      ok: 'Đã nộp bài lúc 23:59! 🎉',
      soClose: '😱 Chỉ thiếu đúng 1% cuối!',
    },
    en: {
      title: 'Submit at 11:59 PM',
      instruction: 'Wait for 100% ✓, then tap SUBMIT before midnight!',
      hints: [
        'The last 1% always takes as long as the first 99%.',
        'A glowing button does not mean the file is up. Read the number.',
        'At 99% the bar freezes for a few seconds. Wait for the green 100% ✓, there is still time.',
      ],
      send: 'SUBMIT 📤',
      tempt: '99%! Send it now? 😏',
      done: '100% ✓',
      early: 'The file has not uploaded yet! 😅',
      fake: 'Sent at 99%: a broken file! 📄💥',
      late: 'Midnight. Submissions are closed! 😭',
      ok: 'Submitted at 11:59 PM! 🎉',
      soClose: '😱 Just the last 1% short!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const DONE_AT = T.FAKE_AT + T.STALL_T; // s: the real 100 %
    const MIDNIGHT = DONE_AT + T.LATE_T;
    let t = 0;
    let done = false;
    let won = false;
    let dinged = false;
    let jumped = false;
    type Box = { x: number; y: number; w: number; h: number };
    const sendB: Box = { x: W / 2 - 120, y: H * 0.8, w: 240, h: 76 };
    const inR = (p: Vec, r: Box) => p.x >= r.x - 6 && p.x <= r.x + r.w + 6 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6;
    const pct = () => {
      if (t >= DONE_AT) return 100;
      if (t >= T.FAKE_AT) return 99;
      const u = Math.max(0, t - T.START_T);
      if (u <= T.FILL_T) return Math.floor((60 * u) / T.FILL_T);
      return Math.min(68, 60 + Math.floor((u - T.FILL_T) * 9)); // crawling, then the jump
    };
    /** the clock: midnight − time left, 1 real s = 4 clock s */
    const clock = () => {
      const left = Math.max(0, MIDNIGHT - t) * 4;
      if (left <= 0) return '00:00:00';
      const sec = 60 - Math.ceil(left);
      return sec >= 0 ? `23:59:${String(sec).padStart(2, '0')}` : `23:58:${String(60 + sec).padStart(2, '0')}`;
    };
    const lose = (tag: string, msg: string, c: number) => {
      done = true;
      fx.text(W / 2, H * 0.62, msg, C.red, 17);
      if (c >= 0.85) fx.text(W / 2, H * 0.62 + 26, s.soClose, C.purple, 14);
      ctx.lose({ tag, closeness: c, focus: { x: W / 2, y: H * 0.42 } });
    };

    ctx.on('down', (p) => {
      if (done || ctx.over || !inR(p, sendB)) return;
      const v = pct();
      if (v >= 100) {
        done = true;
        won = true;
        audio.play('ding');
        haptics.fire('tap');
        fx.text(W / 2, H * 0.62, s.ok, C.green, 18);
        return ctx.win({ x: W / 2, y: H * 0.42 });
      }
      if (v === 99) {
        ctx.cue('reverse_trap');
        return lose('upload.fake', s.fake, DONE_AT - t <= T.NEAR_T ? 0.9 : 0.55);
      }
      audio.play('error');
      lose('upload.early', s.early, 0.2 + (0.4 * v) / 100);
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        t += dt;
        if (!jumped && t >= T.FAKE_AT) {
          jumped = true;
          audio.play('sparkle', { vol: 0.5 }); // the "almost done!" shine
        }
        if (!dinged && t >= DONE_AT) {
          dinged = true;
          audio.play('ding');
        }
        if (t >= MIDNIGHT) lose('upload.late', s.late, 0.9);
      },
      render(g) {
        g.fillStyle = '#e9ecf5';
        g.fillRect(0, 0, W, H);
        const v = pct();
        // the clock
        g.fillStyle = '#1c1424';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, W / 2 - 100, H * 0.12, 200, 56, 14);
        g.fill();
        g.stroke();
        text(g, '🕛 ' + clock(), W / 2, H * 0.12 + 28, 24, t >= DONE_AT ? C.red : '#ffd166');
        // the file + the bar (the truth)
        text(g, '📄 BaiTap_Toan.docx', W / 2, H * 0.32, 18, C.ink);
        const bx = 34;
        const bw = W - 68;
        const by = H * 0.37;
        g.fillStyle = '#ffffff';
        rr(g, bx, by, bw, 34, 12);
        g.fill();
        g.stroke();
        g.fillStyle = v >= 100 ? C.green : C.blue;
        rr(g, bx + 3, by + 3, Math.max(0, ((bw - 6) * v) / 100), 28, 10);
        g.fill();
        text(g, v >= 100 ? s.done : `${v}%`, W / 2, by + 60, 30, v >= 100 ? C.green : C.ink);
        // the tempting bubble at 99 %
        if (v === 99) {
          g.fillStyle = C.yellow;
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, W / 2 - 110, sendB.y - 62, 220, 40, 14);
          g.fill();
          g.stroke();
          text(g, s.tempt, W / 2, sendB.y - 42, 16, C.ink);
        }
        const lit = v >= 99;
        g.fillStyle = lit ? C.teal : '#b9b3c4';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, sendB.x, sendB.y, sendB.w, sendB.h, 26);
        g.fill();
        g.stroke();
        text(g, s.send, W / 2, sendB.y + sendB.h / 2 + 1, 22, C.white, { stroke: C.ink, strokeWidth: 4 });
        const mood: Mood = ctx.over && done ? (won ? 'happy' : 'cry') : v >= 100 ? 'focus' : 'nervous';
        drawBoy(g, 40, H * 0.93, 0.26, mood);
      },
      timeoutReason() {
        return { tag: 'upload.late', closeness: t >= DONE_AT ? 0.9 : 0.4 };
      },
      debug: () => ({
        t: +t.toFixed(3),
        pct: pct(),
        doneAt: +DONE_AT.toFixed(3),
        midnight: +MIDNIGHT.toFixed(3),
        clock: clock(),
        btnX: W / 2,
        btnY: Math.round(sendB.y + sendB.h / 2),
        btnTop: Math.round(sendB.y),
        H: Math.round(H),
      }),
    };
  },
});
