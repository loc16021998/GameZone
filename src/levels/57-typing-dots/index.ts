/**
 * LEVEL 57 — "Đang Soạn Tin…" (18 s)  · patience  · content update (1/4, after 53–56)
 *
 * Your crush is typing. Reply ("GỬI 💌") only once their message has ARRIVED, and before they leave you on "seen".
 * Two messages in a row.
 *
 * The trick (one): on the 2nd message the "…" STOPS, as if they were done, for 0.8 s, then starts again. No bubble,
 * the button stays grey "ĐỢI…". Sending then → "Người ta đang soạn mà!" (lose).
 *
 * Fair: the dots, the message bubble and the button state are always visible; the button turns pink only when a
 * message really arrived; a tap is only judged on the button (big, in the thumb zone).
 * Near miss: sending ≤ 0.35 s before the message lands, falling for the fake stop on the LAST message, or being slow
 * to reply to the last one ("Đã xem").
 * Tags: typing.interrupt · typing.fake (a "fooled" bait) · typing.slow
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  crush: string;
  typing: string;
  messages: [string, string];
  send: string;
  wait: string;
  sent: string;
  interrupt: string;
  fooled: string;
  seen: string;
  soClose: string;
}

const TUNE = {
  ROUNDS: 2,
  TYPE_MIN: 1.6, // s of typing before a message
  TYPE_MAX: 2.4,
  FAKE_AT: 1.0, // 2nd message: the dots stop after this long…
  FAKE_T: 0.8, // …for this long, then type again
  AFTER_FAKE: 1.1, // s of typing after the fake stop
  REPLY_T: 3.0, // s to reply once a message arrived
  NEAR_T: 0.35, // s before arrival: a send that close is a near miss
};

type Phase = 'typing' | 'paused' | 'arrived' | 'gap';

export default defineLevel<S, typeof TUNE>({
  id: '57-typing-dots',
  mechanic: 'patience',
  tune: TUNE,
  timeLimit: 18,
  strings: {
    vi: {
      title: 'Đang Soạn Tin…',
      instruction: 'Crush đang soạn tin. Đợi tin tới rồi mới GỬI, đừng để người ta "đã xem"!',
      hints: [
        'Ba chấm tắt chưa chắc là xong đâu, người ta đang nghĩ thêm thôi.',
        'Chỉ gửi khi bong bóng tin nhắn đã hiện ra và nút chuyển hồng.',
        'Tin thứ hai sẽ giả vờ dừng soạn một chút. Chờ thêm, đừng chen ngang.',
      ],
      crush: '💗 Crush',
      typing: 'đang soạn tin',
      messages: ['Mai đi học sớm không? 🙈', 'Tớ có cái này muốn nói…'],
      send: 'GỬI 💌',
      wait: 'ĐỢI…',
      sent: 'Đã gửi ✓',
      interrupt: 'Chen ngang lúc người ta đang soạn! 😳',
      fooled: 'Người ta đang soạn mà! 😳',
      seen: 'Đã xem 👀',
      soClose: '😱 Tin nhắn tới ngay sau đó!',
    },
    en: {
      title: 'Typing…',
      instruction: 'Your crush is typing. Wait for the message, then SEND before you leave them on "seen"!',
      hints: [
        "The dots stopping doesn't mean they're done, they're just thinking.",
        'Only send once the message bubble shows up and the button turns pink.',
        'The second message fakes a pause. Wait a bit longer, don\'t butt in.',
      ],
      crush: '💗 Crush',
      typing: 'is typing',
      messages: ['Going to school early tomorrow? 🙈', 'There\'s something I want to tell you…'],
      send: 'SEND 💌',
      wait: 'WAIT…',
      sent: 'Sent ✓',
      interrupt: 'You butted in while they were typing! 😳',
      fooled: 'They were still typing! 😳',
      seen: 'Seen 👀',
      soClose: '😱 The message came right after!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    let phase: Phase = 'typing';
    let round = 0; // messages answered
    let left = T.TYPE_MIN + Math.random() * (T.TYPE_MAX - T.TYPE_MIN); // typing: seconds until the message
    let fakeDone = false; // the 2nd message's fake stop already happened
    let typedFor = 0;
    let phaseT = 0;
    let done = false;
    const arrived: number[] = []; // messages shown (indexes)
    const replies: number[] = [];
    type Box = { x: number; y: number; w: number; h: number };
    const sendB: Box = { x: W / 2 - 120, y: H * 0.8, w: 240, h: 76 };
    const inR = (p: Vec, r: Box) => p.x >= r.x - 6 && p.x <= r.x + r.w + 6 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6;
    const last = () => round >= T.ROUNDS - 1;
    const lose = (tag: string, msg: string, c: number) => {
      done = true;
      fx.text(W / 2, H * 0.7, msg, C.red, 18);
      if (c >= 0.85) fx.text(W / 2, H * 0.7 + 26, s.soClose, C.purple, 14);
      ctx.lose({ tag, closeness: c, focus: { x: W / 2, y: H * 0.45 } });
    };
    const startTyping = () => {
      phase = 'typing';
      left = T.TYPE_MIN + Math.random() * (T.TYPE_MAX - T.TYPE_MIN);
      typedFor = 0;
      phaseT = 0;
      fakeDone = false;
    };

    ctx.on('down', (p) => {
      if (done || ctx.over || !inR(p, sendB)) return;
      if (phase === 'arrived') {
        replies.push(round);
        round++;
        audio.play('pop');
        haptics.fire('tap');
        if (round >= T.ROUNDS) {
          done = true;
          return ctx.win({ x: W / 2, y: H * 0.45 });
        }
        phase = 'gap';
        phaseT = 0;
        return;
      }
      if (phase === 'gap') return; // your reply is flying: nothing to judge
      if (phase === 'paused') {
        ctx.cue('reverse_trap');
        return lose('typing.fake', s.fooled, last() ? 0.9 : 0.55);
      }
      audio.play('error');
      lose('typing.interrupt', s.interrupt, left <= T.NEAR_T ? 0.9 : 0.25 + 0.3 * round);
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        phaseT += dt;
        if (phase === 'typing') {
          typedFor += dt;
          left -= dt;
          // the 2nd message: a fake "done typing"
          if (round === 1 && !fakeDone && typedFor >= T.FAKE_AT) {
            fakeDone = true;
            phase = 'paused';
            phaseT = 0;
            return;
          }
          if (left <= 0) {
            phase = 'arrived';
            phaseT = 0;
            arrived.push(round);
            audio.play('ding');
          }
        } else if (phase === 'paused') {
          if (phaseT >= T.FAKE_T) {
            phase = 'typing';
            left = T.AFTER_FAKE;
            phaseT = 0;
          }
        } else if (phase === 'arrived') {
          if (phaseT >= T.REPLY_T) lose('typing.slow', s.seen, last() ? 0.9 : 0.5);
        } else if (phase === 'gap' && phaseT >= 0.6) startTyping();
      },
      render(g) {
        g.fillStyle = '#f2f4fb';
        g.fillRect(0, 0, W, H);
        // chat header
        g.fillStyle = '#ffffff';
        g.fillRect(0, H * 0.1, W, 48);
        text(g, s.crush, 24, H * 0.1 + 24, 17, C.ink, { align: 'left' });
        const typingNow = phase === 'typing';
        if (typingNow) text(g, s.typing, W - 24, H * 0.1 + 24, 13, C.purple, { align: 'right' });
        // conversation
        let y = H * 0.24;
        for (let i = 0; i < T.ROUNDS; i++) {
          if (arrived.includes(i)) {
            g.fillStyle = '#ffffff';
            g.strokeStyle = 'rgba(45,34,53,0.2)';
            g.lineWidth = 2;
            rr(g, 20, y, W * 0.72, 46, 18);
            g.fill();
            g.stroke();
            text(g, s.messages[i], 34, y + 23, 15, C.ink, { align: 'left' });
            y += 58;
          }
          if (replies.includes(i)) {
            g.fillStyle = '#ff8fb1';
            rr(g, W - 20 - 120, y, 120, 40, 18);
            g.fill();
            text(g, s.sent, W - 80, y + 20, 14, C.white);
            y += 52;
          }
        }
        // the typing bubble (or its fake stop: nothing there)
        if (typingNow) {
          g.fillStyle = '#ffffff';
          rr(g, 20, y, 78, 40, 18);
          g.fill();
          for (let k = 0; k < 3; k++) {
            const a = 0.35 + 0.65 * Math.max(0, Math.sin(ctx.time * 8 - k * 0.8));
            g.fillStyle = `rgba(45,34,53,${a})`;
            g.beginPath();
            g.arc(40 + k * 18, y + 20, 5, 0, Math.PI * 2);
            g.fill();
          }
        }
        // the button: pink only when a message really arrived
        const ready = phase === 'arrived';
        g.fillStyle = ready ? '#ff6f9f' : '#b9b3bf';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, sendB.x, sendB.y, sendB.w, sendB.h, 26);
        g.fill();
        g.stroke();
        text(g, ready ? s.send : s.wait, W / 2, sendB.y + sendB.h / 2 + 1, 24, C.white, { stroke: C.ink, strokeWidth: 4 });
        const mood: Mood = ctx.over && done ? (round >= T.ROUNDS ? 'happy' : 'cry') : ready ? 'focus' : 'nervous';
        drawBoy(g, 30, H * 0.93, 0.26, mood);
      },
      timeoutReason() {
        return { tag: 'typing.slow', closeness: 0.3 + 0.3 * round };
      },
      debug: () => ({
        phase,
        round,
        left: phase === 'typing' ? Math.max(0.001, +left.toFixed(3)) : 0,
        phaseT: +phaseT.toFixed(3),
        fakeDone,
        sendX: W / 2,
        sendY: Math.round(sendB.y + sendB.h / 2),
        sendTop: Math.round(sendB.y),
        H: Math.round(H),
      }),
    };
  },
});
