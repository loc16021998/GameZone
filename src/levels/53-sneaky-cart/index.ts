/**
 * LEVEL 53 — "Ví Rỗng Nút Thanh Toán" (16 s)  · troll-ui  · content update v1.2 (1/4)
 *
 * Paying for a bubble tea with 50.000đ in the wallet. The shop PRE-TICKS add-ons (packaging, express ship, "bubble tea
 * insurance", a tip) so the total is 71k. Untick enough of them that the total fits the wallet, then "THANH TOÁN".
 *
 * The trick (one): the moment the total first fits the wallet, the shop RE-TICKS "Bảo hiểm trà sữa" after 0.8 s with a
 * cheerful "✨ Đã thêm lại cho bạn!" (the total turns red again: +9k). Paying then → "Số dư không đủ": a near miss
 * (it fit a second ago). It happens once. A big "HỦY ĐỂ TIẾT KIỆM 💸" pill is a bait (cancelling = no tea).
 *
 * Fair: the total vs the wallet is always on screen (red / green), every row is a 54 px full-width toggle in the
 * thumb zone, the re-tick is loud (toast + ding + the row flashes) and comes once.
 * Near miss: paying while the ONLY thing over budget is the re-ticked insurance (the cart fit a second ago: 0.92), or
 * time running out with a total that fits.
 * Tags: cart.broke · cart.cancel (a "fooled" bait) · cart.slow
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  wallet: string;
  tea: string;
  fees: [string, string, string, string];
  total: string;
  pay: string;
  cancel: string;
  readded: string;
  broke: string;
  cancelled: string;
  paid: string;
  soClose: string;
}

const TUNE = {
  BALANCE: 50, // k đồng in the wallet
  BASE: 42, // the tea itself
  F0: 3, // packaging
  F1: 12, // express shipping
  F2: 9, // "bubble tea insurance" (the one that comes back)
  F3: 5, // tip
  RETICK: 0.8, // s after the total first fits → the insurance ticks itself again (once)
  ROW_H: 54,
  ROW_GAP: 8,
};

const RETICKED = 2; // the insurance row

export default defineLevel<S, typeof TUNE>({
  id: '53-sneaky-cart',
  mechanic: 'troll-ui',
  tune: TUNE,
  timeLimit: 16,
  strings: {
    vi: {
      title: 'Ví Rỗng Nút Thanh Toán',
      instruction: 'Ví còn 50k. Bỏ bớt phí cho vừa ví rồi THANH TOÁN!',
      hints: [
        'Shop này tốt bụng lắm, tốt tới mức tự thêm đồ giùm bạn.',
        'Nhìn dòng TỔNG trước khi bấm. Đỏ là chưa đủ tiền đâu.',
        'Vừa đủ tiền là "Bảo hiểm trà sữa" tự tick lại. Bỏ nó thêm lần nữa rồi mới trả.',
      ],
      wallet: '👛 Ví: {n}.000đ',
      tea: '🧋 Trà sữa trân châu',
      fees: ['📦 Phí đóng gói', '🚀 Ship hỏa tốc', '🛡️ Bảo hiểm trà sữa', '💝 Tip cho shop'],
      total: 'TỔNG: {n}.000đ',
      pay: 'THANH TOÁN',
      cancel: 'HỦY ĐỂ TIẾT KIỆM 💸',
      readded: '✨ Đã thêm lại Bảo hiểm cho bạn!',
      broke: 'SỐ DƯ KHÔNG ĐỦ!',
      cancelled: 'Đã hủy. Tiết kiệm được… cơn khát.',
      paid: 'Thanh toán thành công! 🧋',
      soClose: '😱 Vừa nãy còn đủ tiền mà!',
    },
    en: {
      title: 'Empty Wallet Checkout',
      instruction: '50k in the wallet. Drop fees until it fits, then PAY!',
      hints: [
        'This shop is so kind it adds things for you.',
        'Look at the TOTAL before paying. Red means not enough money.',
        'The moment it fits, "Bubble tea insurance" ticks itself again. Untick it once more, then pay.',
      ],
      wallet: '👛 Wallet: {n}k',
      tea: '🧋 Pearl milk tea',
      fees: ['📦 Packaging fee', '🚀 Express shipping', '🛡️ Bubble tea insurance', '💝 Tip the shop'],
      total: 'TOTAL: {n}k',
      pay: 'PAY NOW',
      cancel: 'CANCEL TO SAVE 💸',
      readded: '✨ We added Insurance back for you!',
      broke: 'INSUFFICIENT FUNDS!',
      cancelled: 'Cancelled. You saved… your thirst.',
      paid: 'Payment successful! 🧋',
      soClose: '😱 It fit a second ago!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const fees = [T.F0, T.F1, T.F2, T.F3];
    const ticked = [true, true, true, true];
    let retickIn = -1; // > 0: counting down to the re-tick
    let reticked = false;
    let flashRow = -1;
    let flashT = 0;
    let done = false;
    type Box = { x: number; y: number; w: number; h: number };
    const row = (i: number): Box => ({ x: 24, y: H * 0.36 + i * (T.ROW_H + T.ROW_GAP), w: W - 48, h: T.ROW_H });
    const payB: Box = { x: W / 2 - 120, y: H * 0.83, w: 240, h: 66 };
    const cancelB: Box = { x: W - 196, y: H * 0.17, w: 180, h: 44 };
    const inR = (p: Vec, r: Box) => p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 4 && p.y <= r.y + r.h + 4;
    const center = (r: Box) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    const total = () => T.BASE + fees.reduce((a, f, i) => a + (ticked[i] ? f : 0), 0);
    const fits = () => total() <= T.BALANCE;
    const left = () => ticked.filter(Boolean).length;
    // near = the cart fit a second ago and only the re-ticked insurance broke it, or out of time with a cart that fits
    const closeness = () => (fits() ? 0.9 : reticked && ticked[RETICKED] && total() - fees[RETICKED] <= T.BALANCE ? 0.92 : 0.2 + 0.15 * (4 - left()));
    const lose = (tag: string, msg: string, at: Vec) => {
      done = true;
      const c = closeness();
      fx.text(W / 2, H * 0.3, msg, C.red, 20);
      if (c >= 0.85 && !fits()) fx.text(W / 2, H * 0.3 + 28, s.soClose, C.purple, 15);
      ctx.lose({ tag, closeness: c, focus: at });
    };

    ctx.on('down', (p) => {
      if (done || ctx.over) return;
      if (inR(p, cancelB)) {
        ctx.cue('reverse_trap');
        return lose('cart.cancel', s.cancelled, center(cancelB));
      }
      if (inR(p, payB)) {
        if (fits()) {
          done = true;
          audio.play('ding');
          fx.text(W / 2, H * 0.3, s.paid, C.green, 20);
          return ctx.win(center(payB));
        }
        audio.play('error');
        return lose('cart.broke', s.broke, center(payB));
      }
      for (let i = 0; i < 4; i++) {
        if (!inR(p, row(i))) continue;
        ticked[i] = !ticked[i];
        audio.play('tap');
        // the first time the cart fits the wallet, the shop "helps" once
        if (!reticked && retickIn < 0 && fits()) retickIn = T.RETICK;
        return;
      }
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (flashT > 0) flashT = Math.max(0, flashT - dt);
        if (retickIn > 0) {
          retickIn -= dt;
          if (retickIn <= 0) {
            retickIn = 0;
            reticked = true;
            if (!ticked[RETICKED]) {
              ticked[RETICKED] = true;
              flashRow = RETICKED;
              flashT = 1.8;
              audio.play('ding');
              haptics.fire('tap');
              fx.shake(4, 0.25);
            }
          }
        }
      },
      render(g) {
        g.fillStyle = '#fff7ef';
        g.fillRect(0, 0, W, H);
        text(g, s.wallet.replace('{n}', String(T.BALANCE)), 24, H * 0.17 + 22, 17, C.ink, { align: 'left' });
        // the bait
        g.fillStyle = '#ffe1e1';
        g.strokeStyle = C.red;
        g.lineWidth = 3;
        rr(g, cancelB.x, cancelB.y, cancelB.w, cancelB.h, 22);
        g.fill();
        g.stroke();
        text(g, s.cancel, cancelB.x + cancelB.w / 2, cancelB.y + cancelB.h / 2 + 1, 13, C.red);
        // the tea
        // the tea line; for 1.8 s after the re-tick it becomes the shop's cheerful notice (a clear spot, nothing covered)
        if (flashT > 0) {
          g.fillStyle = '#efe7ff';
          g.strokeStyle = C.purple;
          g.lineWidth = 2;
          rr(g, 20, H * 0.3 - 18, W - 40, 36, 18);
          g.fill();
          g.stroke();
          text(g, s.readded, W / 2, H * 0.3, 15, C.purple);
        } else text(g, `${s.tea} · ${T.BASE}k`, W / 2, H * 0.3, 16, C.ink);
        // the fee rows
        for (let i = 0; i < 4; i++) {
          const r = row(i);
          const flashing = i === flashRow && flashT > 0 && Math.sin(ctx.time * 24) > 0;
          g.fillStyle = flashing ? '#ffe9a8' : ticked[i] ? '#ffffff' : '#f1ece6';
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, r.x, r.y, r.w, r.h, 14);
          g.fill();
          g.stroke();
          // checkbox
          g.fillStyle = ticked[i] ? C.teal : '#fff';
          rr(g, r.x + 12, r.y + 13, 28, 28, 8);
          g.fill();
          g.stroke();
          if (ticked[i]) text(g, '✓', r.x + 26, r.y + 28, 20, C.white);
          text(g, s.fees[i], r.x + 52, r.y + r.h / 2 + 1, 15, ticked[i] ? C.ink : 'rgba(45,34,53,0.45)', { align: 'left' });
          text(g, `+${fees[i]}k`, r.x + r.w - 14, r.y + r.h / 2 + 1, 15, ticked[i] ? C.ink : 'rgba(45,34,53,0.45)', { align: 'right' });
        }
        // the total vs the wallet: the true signal
        const ok = fits();
        text(g, `${s.total.replace('{n}', String(total()))} ${ok ? '✅' : '❌'}`, W / 2, H * 0.36 + 4 * (T.ROW_H + T.ROW_GAP) + 16, 20, ok ? C.green : C.red);
        g.fillStyle = ok ? C.green : C.teal;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, payB.x, payB.y, payB.w, payB.h, 24);
        g.fill();
        g.stroke();
        text(g, s.pay, W / 2, payB.y + payB.h / 2 + 1, 22, C.white, { stroke: C.ink, strokeWidth: 4 });
        const mood: Mood = ctx.over && done ? (ok ? 'happy' : 'cry') : ok ? 'smug' : 'nervous';
        drawBoy(g, 28, H * 0.93, 0.26, mood);
      },
      timeoutReason() {
        return { tag: 'cart.slow', closeness: closeness() };
      },
      debug: () => ({
        total: total(),
        fits: fits(),
        left: left(),
        ticked: ticked.map((t) => (t ? 1 : 0)).join(''),
        retickIn: retickIn > 0 ? Math.max(0.001, +retickIn.toFixed(3)) : retickIn,
        reticked,
        rowX: W / 2,
        r0: Math.round(row(0).y + T.ROW_H / 2),
        r1: Math.round(row(1).y + T.ROW_H / 2),
        r2: Math.round(row(2).y + T.ROW_H / 2),
        r3: Math.round(row(3).y + T.ROW_H / 2),
        rowsBottom: Math.round(row(3).y + T.ROW_H),
        payX: W / 2,
        payY: Math.round(payB.y + payB.h / 2),
        payTop: Math.round(payB.y),
        payBottom: Math.round(payB.y + payB.h),
        cancelX: Math.round(cancelB.x + cancelB.w / 2),
        cancelY: Math.round(cancelB.y + cancelB.h / 2),
        cancelBottom: Math.round(cancelB.y + cancelB.h),
        H: Math.round(H),
      }),
    };
  },
});
