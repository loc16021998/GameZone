/**
 * LEVEL 25 — "Gửi Tin Nhắn Cho Crush Khi Đang Đi Bộ" (14 s)  · troll-ui
 *
 * Send "Chào cậu" to your crush while walking (the phone bobs, a bump jolts it now and then).
 * Trap: the moment your finger lands on SEND, autocorrect "helps": the word becomes "cháu" or "cụ".
 * The message is sent when the finger LIFTS on Send → sending the wrong word = instant shame (lose).
 * Fix: slide off Send to cancel, then pick "cậu" in the suggestion bar (that locks the word),
 * then send. ⌫ deletes the word (pick it again from the bar).
 *
 * Touch edge cases: Send fires on release INSIDE Send (± slop) and only if the press started on it;
 * the whole phone UI bobs, so hit boxes follow the drawing; a jolt never moves a press in progress.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  crush: string;
  hello: string;
  words: [string, string, string];
  send: string;
  sent: string;
  oops: string;
  fixed: string;
  bump: string;
}

const TUNE = {
  BOB: 5, // phone bob amplitude (px)
  BUMP_AT1: 5.5,
  BUMP_AT2: 9.5,
  BUMP: 0.4, // jolt duration
  SLOP: 14,
};

export default defineLevel<S, typeof TUNE>({
  id: '25-crush-text',
  mechanic: 'troll-ui',
  tune: TUNE,
  timeLimit: 14,
  strings: {
    vi: {
      title: 'Gửi Tin Nhắn Cho Crush Khi Đang Đi Bộ',
      instruction: 'Gửi "Chào cậu" cho crush. Đừng để bị quê!',
      hints: ['Bộ gõ đổi chữ ĐÚNG lúc cậu chạm nút Gửi.', 'Chạm Gửi rồi trượt tay ra ngoài là huỷ được.', 'Chọn lại "cậu" trên thanh gợi ý: chữ sẽ được khoá, không đổi nữa.'],
      crush: '💕 Crush',
      hello: 'Chào',
      words: ['cậu', 'cháu', 'cụ'],
      send: 'Gửi ➤',
      sent: 'Đã gửi 💌',
      oops: 'QUÊ ĐỘ!!!',
      fixed: '🔒',
      bump: 'Á!',
    },
    en: {
      title: 'Texting Your Crush While Walking',
      instruction: 'Send "Hey you" to your crush. Don\'t embarrass yourself!',
      hints: ['Autocorrect changes the word EXACTLY when you touch Send.', 'Press Send and slide off to cancel.', 'Pick "you" again in the suggestion bar: it locks the word.'],
      crush: '💕 Crush',
      hello: 'Hey',
      words: ['you', 'yo-yo', 'Grandpa'],
      send: 'Send ➤',
      sent: 'Sent 💌',
      oops: 'CRINGE!!!',
      fixed: '🔒',
      bump: 'Oof!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const RIGHT = 0;
    let word: number | null = RIGHT; // index into s.words, null = deleted
    let locked = false;
    let corrected = 0;
    let pressing = false;
    let jolt = 0;
    let bumps = 0;
    let sent = false;
    let sentT = 0;
    let lastJolt = 0;
    // layout (virtual), offset by the bob at draw / hit time
    const field = { x: 18, y: H * 0.62, w: W - 126, h: 48 };
    const send = { x: W - 100, y: H * 0.62, w: 82, h: 48 };
    const chips = [0, 1, 2].map((i) => ({ x: 18 + i * ((W - 36) / 3), y: H * 0.71, w: (W - 36) / 3 - 8, h: 40 }));
    const del = { x: W - 74, y: H * 0.79, w: 56, h: 40 };
    const offset = () => ({ x: Math.sin(ctx.time * 3.1) * 2 + (jolt > 0 ? Math.sin(jolt * 70) * 10 : 0), y: Math.sin(ctx.time * 6.2) * T.BOB });
    let pressOff = { x: 0, y: 0 };
    const inR = (p: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }, o: { x: number; y: number }, slop = 0) =>
      p.x >= r.x + o.x - slop && p.x <= r.x + r.w + o.x + slop && p.y >= r.y + o.y - slop && p.y <= r.y + r.h + o.y + slop;
    const message = () => `${s.hello} ${word === null ? '' : s.words[word]}`;

    ctx.on('down', (p) => {
      if (sent) return;
      const o = offset();
      if (inR(p, send, o)) {
        pressing = true;
        pressOff = o; // the press keeps the layout it started with (a jolt can't move it)
        if (!locked && word === RIGHT) {
          // the "helpful" autocorrect
          word = Math.random() < 0.5 ? 1 : 2;
          corrected++;
          audio.play('tick', { pitch: 1.4 });
        }
        return;
      }
      for (let i = 0; i < 3; i++) {
        if (inR(p, chips[i], o)) {
          word = i;
          locked = true;
          audio.play('pop', { pitch: 1.2 });
          if (i === RIGHT) fx.text(chips[i].x + chips[i].w / 2 + o.x, chips[i].y - 10 + o.y, s.fixed, C.teal, 18);
          return;
        }
      }
      if (inR(p, del, o)) {
        word = null;
        locked = false;
        audio.play('tap');
      }
    });
    ctx.on('up', (p) => {
      if (!pressing) return;
      pressing = false;
      if (!inR(p, send, pressOff, T.SLOP)) return; // slid off: cancelled
      if (word === null) {
        fx.text(W / 2, field.y - 20, '…?', C.ink, 20);
        return;
      }
      sent = true;
      audio.play('whoosh');
      if (word === RIGHT) {
        haptics.fire('tap');
        fx.text(W / 2, H * 0.3, s.sent, C.teal, 24);
        return;
      }
      fx.text(W / 2, H * 0.3, s.oops, C.red, 32);
      haptics.fire('fail');
      ctx.lose({ tag: corrected > 1 || locked ? 'text.wrongpick' : 'text.autocorrect', closeness: 0.9, focus: { x: W / 2, y: H * 0.35 } });
    });

    return {
      update(dt) {
        if (sent && word === RIGHT) {
          sentT += dt;
          if (sentT > 0.5 && !ctx.over) ctx.win({ x: W / 2, y: H * 0.35 });
          return;
        }
        if (ctx.over) return;
        jolt = Math.max(0, jolt - dt);
        if (bumps < 2 && ctx.time >= (bumps === 0 ? T.BUMP_AT1 : T.BUMP_AT2)) {
          bumps++;
          jolt = T.BUMP;
          lastJolt = ctx.time;
          ctx.cue('physics_wobble', { vol: 0.7 }); // the bus bump jolts the phone
          haptics.fire('bump');
        }
      },
      render(g) {
        g.fillStyle = '#e7f2e4';
        g.fillRect(0, 0, W, H);
        // sidewalk scrolling behind
        g.fillStyle = '#cfc6b8';
        g.fillRect(0, 0, W, 70);
        const walk = (ctx.time * 50) % 40;
        g.fillStyle = 'rgba(45,34,53,0.2)';
        for (let x = -walk; x < W; x += 40) g.fillRect(x, 56, 20, 4);
        const mood: Mood = ctx.over && !sent ? 'cry' : sent && word === RIGHT ? 'happy' : ctx.over ? 'shock' : 'nervous';
        drawBoy(g, 44, 52, 0.35, mood);
        if (ctx.time - lastJolt < 0.6 && bumps) text(g, s.bump, 80, 30, 14, C.red);
        const o = offset();
        g.save();
        g.translate(o.x, o.y);
        // chat
        g.fillStyle = C.white;
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, 10, 84, W - 20, H * 0.92 - 84, 22);
        g.fill();
        g.stroke();
        text(g, s.crush, W / 2, 108, 16, C.ink);
        // sent bubble
        if (sent) {
          g.fillStyle = word === RIGHT ? C.teal : C.red;
          rr(g, W - 200, 150, 176, 44, 16);
          g.fill();
          text(g, message(), W - 112, 172, 17, C.white);
        }
        // input field
        g.fillStyle = '#f2f2f5';
        rr(g, field.x, field.y, field.w, field.h, 14);
        g.fill();
        g.stroke();
        text(g, message() + (locked && word === RIGHT ? ' 🔒' : ''), field.x + 14, field.y + field.h / 2 + 1, 18, word === RIGHT || word === null ? C.ink : C.red, { align: 'left' });
        // send
        g.fillStyle = pressing ? '#2f9e8e' : C.teal;
        rr(g, send.x, send.y, send.w, send.h, 14);
        g.fill();
        g.stroke();
        text(g, s.send, send.x + send.w / 2, send.y + send.h / 2 + 1, 15, C.white);
        // suggestion bar
        for (let i = 0; i < 3; i++) {
          const c = chips[i];
          g.fillStyle = word === i ? '#dff6f2' : '#eceaf2';
          rr(g, c.x, c.y, c.w, c.h, 10);
          g.fill();
          g.stroke();
          text(g, s.words[i], c.x + c.w / 2, c.y + c.h / 2 + 1, 16, C.ink);
        }
        // keyboard (decor) + delete
        g.fillStyle = '#d9d6e0';
        rr(g, 18, del.y, W - 100, 40, 10);
        g.fill();
        text(g, 'q w e r t y u i o p', 18 + (W - 100) / 2, del.y + 21, 12, 'rgba(45,34,53,0.5)');
        g.fillStyle = '#c4c0cd';
        rr(g, del.x, del.y, del.w, del.h, 10);
        g.fill();
        g.stroke();
        text(g, '⌫', del.x + del.w / 2, del.y + del.h / 2 + 1, 18, C.ink);
        g.restore();
      },
      timeoutReason() {
        return { tag: 'text.slow', closeness: clamp(locked && word === RIGHT ? 0.85 : corrected ? 0.5 : 0.2, 0, 1) };
      },
      debug: () => {
        const o = offset();
        return { word: word === null ? '' : s.words[word], locked, corrected, sent, sendX: Math.round(send.x + send.w / 2 + o.x), sendY: Math.round(send.y + send.h / 2 + o.y), chipX: Math.round(chips[0].x + chips[0].w / 2 + o.x), chipY: Math.round(chips[0].y + chips[0].h / 2 + o.y) };
      },
    };
  },
});

