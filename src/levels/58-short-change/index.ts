/**
 * LEVEL 58 — "Cô Ơi Thối Thiếu" (16 s)  · rules  · content update (2/4)
 *
 * Paying with a 100k note: the cashier gives the change back one note at a time onto the counter (5k / 10k). Tap
 * "ĐỦ RỒI Ạ" when the change on the counter equals what you are owed (shown on the till).
 *
 * The trick (one): exactly 5k short, the cashier says "Đủ rồi nha!" with a big smile and pauses 0.9 s… then goes on.
 * Taking the change then → 5k short (lose). The till's "Đã thối / Cần thối" is the truth.
 *
 * Fair: the owed amount and the running total are big and always on screen; notes arrive on a steady beat; once the
 * total is right the cashier really stops ("Xong!") and waits 2.5 s.
 * Near miss: taking it 5k short (the fake "Đủ rồi" or not), or leaving it on the counter too long at the end.
 * Tags: change.short · change.fake (a "fooled" bait) · change.slow
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  owed: string;
  given: string;
  take: string;
  fake: string;
  real: string;
  short: string;
  fooled: string;
  left: string;
  ok: string;
  soClose: string;
}

const TUNE = {
  NOTE_T: 0.6, // s between two notes
  FAKE_T: 0.9, // s the cashier pauses on her fake "Đủ rồi nha!"
  TAKE_T: 2.5, // s she waits once the change is complete
  START_T: 0.8, // s before the first note
};

const OWED = [25, 35, 45, 55];

export default defineLevel<S, typeof TUNE>({
  id: '58-short-change',
  mechanic: 'rules',
  tune: TUNE,
  timeLimit: 16,
  strings: {
    vi: {
      title: 'Cô Ơi Thối Thiếu',
      instruction: 'Đưa tờ 100k. Nhận tiền thối khi ĐỦ đúng số cần thối!',
      hints: [
        'Cô bán hàng rất dễ thương. Máy tính tiền thì còn đáng tin hơn.',
        'Nhìn dòng "Đã thối" so với "Cần thối", đừng nghe câu "đủ rồi".',
        'Thiếu đúng 5k là cô sẽ nói "Đủ rồi nha!". Chờ thêm một tờ nữa.',
      ],
      owed: 'Cần thối',
      given: 'Đã thối',
      take: 'ĐỦ RỒI Ạ 🙏',
      fake: 'Đủ rồi nha! 😊',
      real: 'Xong! Của con đây.',
      short: 'Thiếu tiền rồi! 😭',
      fooled: 'Cô nói đủ mà thiếu 5k! 😭',
      left: 'Không lấy thì cô cất nha!',
      ok: 'Đủ không thiếu một đồng! ✅',
      soClose: '😱 Thiếu đúng một tờ 5k!',
    },
    en: {
      title: 'Short Change',
      instruction: 'You paid 100k. Take the change when it is EXACTLY what you are owed!',
      hints: [
        'The cashier is lovely. The till is even more trustworthy.',
        'Compare "Given" with "Owed", don\'t listen to "that\'s all".',
        'Exactly 5k short, she says "That\'s all!". Wait for one more note.',
      ],
      owed: 'Owed',
      given: 'Given',
      take: "THAT'S ALL 🙏",
      fake: "That's all, dear! 😊",
      real: 'Done! Here you go.',
      short: 'You got short-changed! 😭',
      fooled: 'She said "that\'s all", 5k short! 😭',
      left: "Not taking it? I'll put it away!",
      ok: 'Every last coin! ✅',
      soClose: '😱 Exactly one 5k note short!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const owed = OWED[Math.floor(Math.random() * OWED.length)];
    // the notes: 10k while ≥ 15k is left, then 5k notes (so the last step is always a 5k: the fake sits right before it)
    const notes: number[] = [];
    for (let r = owed; r > 0; ) {
      const n = r >= 15 ? 10 : 5;
      notes.push(n);
      r -= n;
    }
    let given = 0;
    let count = 0;
    let wait = T.START_T;
    let fake = 0; // > 0: the fake "Đủ rồi nha!" is on (time since)
    let fakeDone = false;
    let complete = 0; // > 0: all change given (time since)
    let done = false;
    type Box = { x: number; y: number; w: number; h: number };
    const takeB: Box = { x: W / 2 - 120, y: H * 0.8, w: 240, h: 76 };
    const inR = (p: Vec, r: Box) => p.x >= r.x - 6 && p.x <= r.x + r.w + 6 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6;
    const lose = (tag: string, msg: string, c: number) => {
      done = true;
      fx.text(W / 2, H * 0.62, msg, C.red, 18);
      if (c >= 0.85 && tag !== 'change.slow') fx.text(W / 2, H * 0.62 + 26, s.soClose, C.purple, 14);
      ctx.lose({ tag, closeness: c, focus: { x: W / 2, y: H * 0.5 } });
    };

    ctx.on('down', (p) => {
      if (done || ctx.over || !inR(p, takeB)) return;
      if (given >= owed) {
        done = true;
        audio.play('ding');
        haptics.fire('tap');
        fx.text(W / 2, H * 0.62, s.ok, C.green, 18);
        return ctx.win({ x: W / 2, y: H * 0.5 });
      }
      const near = owed - given <= 5;
      if (fake > 0) {
        ctx.cue('reverse_trap');
        return lose('change.fake', s.fooled, 0.9);
      }
      audio.play('error');
      lose('change.short', s.short, near ? 0.9 : 0.2 + (0.5 * given) / owed);
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (complete > 0) {
          complete += dt;
          if (complete >= T.TAKE_T) lose('change.slow', s.left, 0.9);
          return;
        }
        if (fake > 0) {
          fake += dt;
          if (fake < T.FAKE_T) return;
          fake = 0;
          wait = T.NOTE_T * 0.5;
        }
        wait -= dt;
        if (wait > 0) return;
        // the fake: exactly 5k short, once
        if (!fakeDone && owed - given === 5) {
          fakeDone = true;
          fake = 0.0001;
          audio.play('ding', { vol: 0.5 });
          return;
        }
        given += notes[count++];
        wait = T.NOTE_T;
        audio.play('flip', { vol: 0.6 });
        if (given >= owed) {
          complete = 0.0001;
          audio.play('ding');
        }
      },
      render(g) {
        g.fillStyle = '#fff7ec';
        g.fillRect(0, 0, W, H);
        // the cashier + her bubble
        drawAdult(g, W - 80, H * 0.3, 0.55, { hair: 'dark', shirt: '#ff9f43', mouth: fake > 0 ? 'smile' : 'flat', eyes: 'open' });
        const bubble = fake > 0 ? s.fake : complete > 0 ? s.real : null;
        if (bubble) {
          g.fillStyle = '#ffffff';
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, 16, H * 0.18, W - 140, 44, 16);
          g.fill();
          g.stroke();
          text(g, bubble, 16 + (W - 140) / 2, H * 0.18 + 22, 15, C.ink);
        }
        // the till: the truth
        g.fillStyle = '#2d2235';
        rr(g, 24, H * 0.36, W - 48, 70, 14);
        g.fill();
        text(g, `${s.owed}: ${owed}.000đ`, W / 2, H * 0.36 + 22, 16, C.yellow);
        const ok = given >= owed;
        text(g, `${s.given}: ${given}.000đ`, W / 2, H * 0.36 + 50, 20, ok ? C.green : C.white);
        // the notes on the counter
        for (let i = 0; i < count; i++) {
          const n = notes[i];
          const x = 30 + (i % 6) * 50;
          const y = H * 0.55 + Math.floor(i / 6) * 34;
          g.fillStyle = n === 10 ? '#7ec8a8' : '#c9a7e8';
          g.strokeStyle = C.ink;
          g.lineWidth = 2;
          rr(g, x, y, 44, 26, 5);
          g.fill();
          g.stroke();
          text(g, `${n}k`, x + 22, y + 13, 12, C.ink);
        }
        g.fillStyle = ok ? C.green : C.teal;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, takeB.x, takeB.y, takeB.w, takeB.h, 26);
        g.fill();
        g.stroke();
        text(g, s.take, W / 2, takeB.y + takeB.h / 2 + 1, 22, C.white, { stroke: C.ink, strokeWidth: 4 });
        const mood: Mood = ctx.over && done ? (ok ? 'happy' : 'cry') : fake > 0 ? 'smug' : 'nervous';
        drawBoy(g, 30, H * 0.93, 0.26, mood);
      },
      timeoutReason() {
        return { tag: 'change.slow', closeness: given >= owed ? 0.9 : 0.3 };
      },
      debug: () => ({
        owed,
        given,
        fake: fake > 0 ? Math.max(0.001, +fake.toFixed(3)) : 0,
        fakeDone,
        complete: complete > 0 ? Math.max(0.001, +complete.toFixed(3)) : 0,
        notes: notes.join(','),
        takeX: W / 2,
        takeY: Math.round(takeB.y + takeB.h / 2),
        takeTop: Math.round(takeB.y),
        H: Math.round(H),
      }),
    };
  },
});
