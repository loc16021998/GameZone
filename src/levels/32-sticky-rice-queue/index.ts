/**
 * LEVEL 32 — "Xếp Hàng Mua Xôi Sáng Trước Giờ Vào Lớp" (15 s)  · patience
 *
 * Wait in line for sticky rice (one customer is served every 2 s, the pot has 6 portions).
 * Every couple of seconds someone asks to cut in front of you. A big friendly "Ừ, nhường" button,
 * and a small "✋ Giữ chỗ" that must be PRESSED AND HELD to refuse. Ignoring the question = yes
 * ("im lặng là đồng ý").
 *   - each yield puts one more person ahead of you;
 *   - the 3rd yield gets you pushed to the very back (lose);
 *   - if the rice runs out before your turn: lose.
 *
 * Touch edge cases: the hold must start on "Giữ chỗ" and last HOLD seconds (sliding off cancels it);
 * the big "nhường" button reacts on finger-down; one request at a time.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  ask: string[];
  yes: string;
  keep: string;
  back: string;
  out: string;
  got: string;
  left: string;
}

const TUNE = {
  SERVE: 2, // seconds per customer
  AHEAD: 3, // people in front of you at the start
  STOCK: 6, // portions in the pot
  ASK_EVERY: 2.4, // a cutter shows up this often…
  ASK_FIRST: 1.2, // … starting at
  ASK_LEN: 1.7, // you have this long to answer
  HOLD: 0.5, // press-and-hold on "Giữ chỗ" this long to refuse
  YIELD_MAX: 3, // this many yields = pushed to the back
};

export default defineLevel<S, typeof TUNE>({
  id: '32-sticky-rice-queue',
  mechanic: 'patience',
  tune: TUNE,
  timeLimit: 15,
  strings: {
    vi: {
      title: 'Xếp Hàng Mua Xôi Sáng',
      instruction: 'Giữ chỗ trong hàng! NHẤN GIỮ "Giữ chỗ" khi bị xin chen.',
      hints: ['Im lặng là đồng ý cho người ta chen.', 'Nút "Giữ chỗ" nhỏ thôi nhưng phải NHẤN GIỮ.', 'Nhường tối đa hai lần. Lần thứ ba là xuống cuối hàng.'],
      ask: ['Cho tớ chen tí nhé?', 'Em đang vội lắm…', 'Cho anh lên trước nhé?', 'Mình mua có 1 gói thôi!'],
      yes: 'Ừ, nhường 😊',
      keep: '✋ Giữ chỗ',
      back: 'Xuống cuối hàng đi em!',
      out: 'HẾT XÔI!',
      got: 'Xôi của mình! 🍙',
      left: 'còn {n} suất',
    },
    en: {
      title: 'The Morning Sticky Rice Queue',
      instruction: 'Keep your place! PRESS AND HOLD "Keep my spot" when someone cuts in.',
      hints: ['Silence means yes: they will cut in.', 'The "Keep my spot" button is small, and you must HOLD it.', 'Yield twice at most. The third time you go to the back.'],
      ask: ['Can I cut in a sec?', "I'm in a huge rush…", 'Let me go first?', 'I only need one!'],
      yes: 'Sure, go 😊',
      keep: '✋ Keep my spot',
      back: 'Back of the line, kid!',
      out: 'SOLD OUT!',
      got: 'My sticky rice! 🍙',
      left: '{n} left',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    let ahead = T.AHEAD;
    let stock = T.STOCK;
    let serveT = T.SERVE;
    let yields = 0;
    let refusals = 0;
    let ask: { t: number; line: string } | null = null;
    let nextAsk = T.ASK_FIRST;
    let holdT = -1; // ≥ 0 while "keep" is held
    let served = false;
    let servedT = 0;
    let asks = 0;
    const yesB = { x: 20, y: H * 0.74, w: W - 40, h: 60 };
    const keepB = { x: W - 150, y: H * 0.86, w: 130, h: 44 };
    const inR = (p: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

    const yieldOnce = () => {
      ask = null;
      holdT = -1;
      yields++;
      ahead++;
      audio.play('pop', { pitch: 0.7 });
      if (yields >= T.YIELD_MAX) {
        // pushed to the back of the line… where the rice runs out. So close if it was almost your turn.
        fx.text(W / 2, H * 0.3, `${s.back} ${s.out}`, C.red, 18);
        haptics.fire('fail');
        ctx.lose({ tag: 'queue.yield', closeness: clamp(1 - (ahead - 1) / (T.AHEAD + 2), 0, 0.95), focus: { x: W / 2, y: H * 0.45 } });
      }
    };

    ctx.on('down', (p) => {
      if (!ask || served) return;
      if (inR(p, keepB)) holdT = 0;
      else if (inR(p, yesB)) yieldOnce();
    });
    ctx.on('move', (p) => {
      if (holdT >= 0 && !inR(p, { x: keepB.x - 16, y: keepB.y - 16, w: keepB.w + 32, h: keepB.h + 32 })) holdT = -1;
    });
    ctx.on('up', () => (holdT = -1));

    return {
      update(dt) {
        if (served) {
          servedT += dt;
          if (servedT > 0.5 && !ctx.over) ctx.win({ x: W / 2, y: H * 0.45 });
          return;
        }
        if (ctx.over) return;
        // the queue moves
        serveT -= dt;
        if (serveT <= 0) {
          serveT = T.SERVE;
          stock--;
          if (ahead === 0) {
            served = true;
            ask = null;
            audio.play('ding');
            fx.text(W / 2, H * 0.3, s.got, C.green, 22);
            return;
          }
          ahead--;
          audio.play('tick');
        }
        // cutters
        if (!ask && ctx.time >= nextAsk) {
          ask = { t: 0, line: s.ask[asks % s.ask.length] };
          asks++;
          nextAsk = ctx.time + T.ASK_EVERY;
          audio.play('beep', { pitch: 1.2 });
        }
        if (ask) {
          ask.t += dt;
          if (holdT >= 0) {
            holdT += dt;
            if (holdT >= T.HOLD) {
              ask = null;
              holdT = -1;
              refusals++;
              audio.play('swat', { vol: 0.5 });
            }
          }
          if (ask && ask.t >= T.ASK_LEN) yieldOnce(); // silence means yes
        }
      },
      render(g) {
        g.fillStyle = '#fff3dd';
        g.fillRect(0, 0, W, H);
        // the stall
        g.fillStyle = C.red;
        rr(g, 20, 40, W - 40, 70, 12);
        g.fill();
        text(g, '🍙 XÔI 🍙', W / 2, 75, 24, C.white, { stroke: C.ink, strokeWidth: 4 });
        text(g, s.left.replace('{n}', String(Math.max(0, stock))), W / 2, 126, 14, C.ink);
        // the queue: people ahead, then the kid
        const y = H * 0.42;
        for (let i = 0; i < Math.min(ahead, 7); i++) {
          g.fillStyle = [C.blue, C.purple, C.teal, C.green][i % 4];
          rr(g, 40 + i * 40, y - 30, 30, 60, 12);
          g.fill();
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          g.stroke();
        }
        const kx = 40 + Math.min(ahead, 7) * 40 + 30;
        const mood: Mood = ctx.over && !served ? 'cry' : served ? 'happy' : ask ? 'nervous' : 'neutral';
        drawBoy(g, Math.min(W - 40, kx), y, 0.5, mood);
        // the request
        if (ask) {
          bubble(g, W / 2 - 60, H * 0.62, ask.line, 15);
          g.fillStyle = 'rgba(45,34,53,0.15)';
          rr(g, 20, H * 0.69, W - 40, 6, 3);
          g.fill();
          g.fillStyle = C.red;
          rr(g, 20, H * 0.69, (W - 40) * (1 - ask.t / T.ASK_LEN), 6, 3);
          g.fill();
          g.fillStyle = C.yellow;
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, yesB.x, yesB.y, yesB.w, yesB.h, 18);
          g.fill();
          g.stroke();
          text(g, s.yes, W / 2, yesB.y + yesB.h / 2 + 1, 22, C.ink);
          g.fillStyle = holdT >= 0 ? C.teal : C.white;
          rr(g, keepB.x, keepB.y, keepB.w, keepB.h, 12);
          g.fill();
          g.stroke();
          if (holdT >= 0) {
            g.fillStyle = 'rgba(255,255,255,0.5)';
            rr(g, keepB.x, keepB.y, keepB.w * clamp(holdT / T.HOLD, 0, 1), keepB.h, 12);
            g.fill();
          }
          text(g, s.keep, keepB.x + keepB.w / 2, keepB.y + keepB.h / 2 + 1, 14, C.ink);
        }
        // yields so far
        for (let i = 0; i < T.YIELD_MAX; i++) text(g, i < yields ? '😓' : '·', 30 + i * 22, H - 24, 16, C.ink);
      },
      timeoutReason() {
        return { tag: 'queue.out', closeness: clamp(1 - ahead / (T.AHEAD + 2), 0, 0.9) };
      },
      debug: () => ({ ahead, stock, yields, refusals, asking: !!ask, keepX: keepB.x + keepB.w / 2, keepY: keepB.y + keepB.h / 2, yesX: W / 2, yesY: yesB.y + yesB.h / 2 }),
    };
  },
});
