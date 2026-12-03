/**
 * LEVEL 55 — "Gõ Mã Xác Thực" (15 s)  · misdirection  · content update v1.2 (3/4)
 *
 * The bank texts a 4-digit OTP. Type it on the keypad before it expires.
 *
 * The trick (one): after the 2nd digit (or 3 s), a "🎁 KHUYẾN MÃI" text arrives ON TOP of the bank's one, with a
 * promo code that shares the first 3 digits and differs on the LAST one, plus a "📋 Dán mã …" autofill chip that
 * offers the promo code. Typing the promo's last digit (or tapping the chip) → lose. The bank's message is still right
 * there, one row down, with its sender name.
 *
 * Fair: the keypad never moves (3 × 4, 96 × 52 px keys, 8 px apart, lower half); the chip sits ≥ 90 px above the keys;
 * the codes are big, the senders are labelled; a wrong digit loses only on purpose-sized keys.
 * Near miss: a wrong LAST digit (the promo one, or any), ≥ 0.88.
 * Tags: otp.spam (a "fooled" bait) · otp.paste (a "fooled" bait) · otp.wrong · otp.slow
 */
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  bank: string;
  bankMsg: string;
  promo: string;
  promoMsg: string;
  paste: string;
  enter: string;
  wrong: string;
  spammed: string;
  pasted: string;
  ok: string;
  soClose: string;
}

const TUNE = {
  SPAM_AT: 3, // s: the promo text arrives (or right after the 2nd digit, whichever comes first)
  KEY_W: 96,
  KEY_H: 52,
  KEY_GAP: 8,
};

const digits4 = () => Array.from({ length: 4 }, () => Math.floor(Math.random() * 10));

export default defineLevel<S, typeof TUNE>({
  id: '55-otp-code',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 15,
  strings: {
    vi: {
      title: 'Gõ Mã Xác Thực',
      instruction: 'Gõ đúng mã OTP ngân hàng gửi trước khi hết hạn!',
      hints: [
        'Điện thoại bạn nổi tiếng nhận tin rác đúng lúc quan trọng.',
        'Tin mới nhất chưa chắc là tin của ngân hàng. Đọc tên người gửi.',
        'Mã khuyến mãi giống mã thật 3 số đầu, khác số cuối. Đừng bấm "Dán mã".',
      ],
      bank: '🏦 NGÂN HÀNG',
      bankMsg: 'Mã OTP của bạn: {code}',
      promo: '🎁 KHUYẾN MÃI',
      promoMsg: 'Mã ưu đãi {code}, nhập ngay!',
      paste: '📋 Dán mã {code}',
      enter: 'Nhập mã OTP',
      wrong: 'SAI MÃ! 🔒',
      spammed: 'Đó là mã khuyến mãi! 🎁',
      pasted: 'Dán nhầm mã rác! 📋',
      ok: 'Xác thực thành công! 🔓',
      soClose: '😱 Sai đúng số cuối!',
    },
    en: {
      title: 'Type the OTP',
      instruction: 'Type the OTP your bank sent before it expires!',
      hints: [
        'Your phone is famous for getting spam at the worst moment.',
        'The newest text isn\'t always from the bank. Read the sender.',
        'The promo code matches the first 3 digits, not the last. Don\'t tap "Paste".',
      ],
      bank: '🏦 BANK',
      bankMsg: 'Your OTP: {code}',
      promo: '🎁 PROMO',
      promoMsg: 'Deal code {code}, enter now!',
      paste: '📋 Paste {code}',
      enter: 'Enter the OTP',
      wrong: 'WRONG CODE! 🔒',
      spammed: 'That was the promo code! 🎁',
      pasted: 'Pasted the spam code! 📋',
      ok: 'Verified! 🔓',
      soClose: '😱 Wrong on the very last digit!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const real = digits4();
    const spam = [...real];
    spam[3] = (real[3] + 1 + Math.floor(Math.random() * 9)) % 10; // same first 3, a different last digit
    const code = (d: number[]) => d.join('');
    let typed: number[] = [];
    let spamIn = false;
    let spamAnim = 0; // 0 → 1 slide-in
    let done = false;
    type Box = { x: number; y: number; w: number; h: number };
    const keysTop = H - 4 * (T.KEY_H + T.KEY_GAP) - 14;
    const keysLeft = W / 2 - (3 * T.KEY_W + 2 * T.KEY_GAP) / 2;
    // 1 2 3 / 4 5 6 / 7 8 9 / · 0 ·
    const LABELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, -1, 0, -1];
    const key = (i: number): Box => ({ x: keysLeft + (i % 3) * (T.KEY_W + T.KEY_GAP), y: keysTop + Math.floor(i / 3) * (T.KEY_H + T.KEY_GAP), w: T.KEY_W, h: T.KEY_H });
    const chipB: Box = { x: W / 2 - 110, y: H * 0.33, w: 220, h: 40 };
    const boxesY = H * 0.43;
    const inR = (p: Vec, r: Box, slop = 4) => p.x >= r.x - slop && p.x <= r.x + r.w + slop && p.y >= r.y - slop && p.y <= r.y + r.h + slop;
    const center = (r: Box) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    const notifY = (slot: number) => H * 0.13 + slot * 62;
    const arrive = () => {
      if (spamIn) return;
      spamIn = true;
      audio.play('ding');
      haptics.fire('tap');
    };
    const closeness = (lastDigit: boolean) => (lastDigit ? 0.9 : 0.2 + 0.18 * typed.length);
    const lose = (tag: string, msg: string, at: Vec, lastDigit: boolean) => {
      done = true;
      const c = closeness(lastDigit);
      fx.text(W / 2, boxesY - 24, msg, C.red, 19);
      if (c >= 0.85) fx.text(W / 2, boxesY + 70, s.soClose, C.purple, 15);
      ctx.lose({ tag, closeness: c, focus: at });
    };

    ctx.on('down', (p) => {
      if (done || ctx.over) return;
      if (spamIn && spamAnim >= 1 && inR(p, chipB)) {
        ctx.cue('reverse_trap');
        return lose('otp.paste', s.pasted, center(chipB), false);
      }
      for (let i = 0; i < LABELS.length; i++) {
        const d = LABELS[i];
        if (d < 0 || !inR(p, key(i))) continue;
        const k = typed.length;
        if (d === real[k]) {
          typed.push(d);
          audio.play('tap');
          if (typed.length >= 4) {
            done = true;
            audio.play('ding');
            fx.text(W / 2, boxesY - 24, s.ok, C.green, 19);
            return ctx.win({ x: W / 2, y: boxesY + 25 });
          }
          if (typed.length >= 2) arrive();
        } else if (spamIn && d === spam[k]) {
          typed.push(d);
          ctx.cue('reverse_trap');
          lose('otp.spam', s.spammed, center(key(i)), k === 3);
        } else {
          typed.push(d);
          audio.play('error');
          lose('otp.wrong', s.wrong, center(key(i)), k === 3);
        }
        return;
      }
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (!spamIn && ctx.time >= T.SPAM_AT) arrive();
        if (spamIn && spamAnim < 1) spamAnim = Math.min(1, spamAnim + dt / 0.25);
      },
      render(g) {
        g.fillStyle = '#eef1f8';
        g.fillRect(0, 0, W, H);
        // notifications: newest on top
        const card = (y: number, who: string, msg: string, hot: boolean) => {
          g.fillStyle = '#ffffff';
          g.strokeStyle = hot ? C.purple : C.ink;
          g.lineWidth = 3;
          rr(g, 16, y, W - 32, 54, 14);
          g.fill();
          g.stroke();
          text(g, who, 30, y + 16, 12, hot ? C.purple : C.blue, { align: 'left' });
          text(g, msg, 30, y + 37, 16, C.ink, { align: 'left' });
        };
        const slide = spamIn ? spamAnim : 0;
        card(notifY(slide), s.bank, s.bankMsg.replace('{code}', code(real)), false);
        if (spamIn) card(notifY(0) - (1 - slide) * 70, s.promo, s.promoMsg.replace('{code}', code(spam)), true);
        // the autofill chip (offers the NEWEST code: the promo)
        if (spamIn && spamAnim >= 1) {
          g.fillStyle = '#e6ddff';
          g.strokeStyle = C.purple;
          g.lineWidth = 2;
          rr(g, chipB.x, chipB.y, chipB.w, chipB.h, 20);
          g.fill();
          g.stroke();
          text(g, s.paste.replace('{code}', code(spam)), W / 2, chipB.y + chipB.h / 2 + 1, 15, C.purple);
        }
        // the 4 boxes
        text(g, s.enter, W / 2, boxesY - 16, 13, 'rgba(45,34,53,0.6)');
        for (let i = 0; i < 4; i++) {
          const x = W / 2 - 2 * 58 + i * 58 + 4;
          g.fillStyle = '#fff';
          g.strokeStyle = i === typed.length && !done ? C.blue : C.ink;
          g.lineWidth = 3;
          rr(g, x, boxesY, 50, 54, 12);
          g.fill();
          g.stroke();
          if (typed[i] !== undefined) text(g, String(typed[i]), x + 25, boxesY + 28, 28, C.ink);
        }
        // the keypad (never moves)
        for (let i = 0; i < LABELS.length; i++) {
          if (LABELS[i] < 0) continue;
          const r = key(i);
          g.fillStyle = '#ffffff';
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, r.x, r.y, r.w, r.h, 14);
          g.fill();
          g.stroke();
          text(g, String(LABELS[i]), r.x + r.w / 2, r.y + r.h / 2 + 1, 24, C.ink);
        }
      },
      timeoutReason() {
        return { tag: 'otp.slow', closeness: closeness(false) };
      },
      debug: () => {
        const kc = (d: number) => {
          const c = center(key(LABELS.indexOf(d)));
          return `${Math.round(c.x)},${Math.round(c.y)}`;
        };
        return {
          real: code(real),
          spam: code(spam),
          typed: typed.join(''),
          spamIn,
          chipReady: spamIn && spamAnim >= 1,
          ...Object.fromEntries(Array.from({ length: 10 }, (_, d) => [`k${d}`, kc(d)])),
          chipX: W / 2,
          chipY: Math.round(chipB.y + chipB.h / 2),
          chipBottom: Math.round(chipB.y + chipB.h),
          keysTop: Math.round(keysTop),
          keysLeft: Math.round(keysLeft),
          keysRight: Math.round(keysLeft + 3 * T.KEY_W + 2 * T.KEY_GAP),
          keysBottom: Math.round(keysTop + 4 * T.KEY_H + 3 * T.KEY_GAP),
          H: Math.round(H),
        };
      },
    };
  },
});
