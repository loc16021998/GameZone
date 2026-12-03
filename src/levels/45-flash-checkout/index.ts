/**
 * LEVEL 45 — "Chốt Đơn Phút Cuối" (14 s)  · misdirection  · extra pack ("Đời Thường", 5/5)
 *
 * Flash sale! TAP the big button while it says the green "CHỐT ĐƠN" before the sale ends.
 *   - first ~3 s: "⏳ Sắp mở bán" (tapping it does nothing, just a shake)
 *   - then the button cycles on a beat: GREEN "CHỐT ĐƠN" (the real one) → a FAKE warning → GREEN → …
 *       red "⚠️ HẾT HÀNG?"  /  yellow "GIÁ +50%"   (random, never two fakes in a row)
 *     The beat speeds up a little as the deadline gets closer.
 * The trick: tapping a fake warning cancels / overpays → lose.
 *   - tapping a fake within ~0.25 s after it replaced the green ("bấm vội": you aimed at green) → NEAR
 *   - the sale ends without an order → lose (slow)
 * Solution: watch the rhythm, tap right as it turns green.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  soon: string;
  buy: string;
  soldOut: string;
  pricey: string;
  sale: string;
  ordered: string;
  cancelled: string;
}

const TUNE = {
  OPEN_AT: 3, // s of "coming soon"
  GREEN_T: 0.75, // s the real green state lasts (at the start)
  FAKE_T: 0.65, // s a fake warning lasts (at the start)
  SPEEDUP: 0.6, // at the deadline the beat runs at this fraction of its starting length
  RUSH: 0.25, // s: a fake tapped this soon after the green went away = "bấm vội" (near miss)
};

type State = 'soon' | 'green' | 'red' | 'yellow';

export default defineLevel<S, typeof TUNE>({
  id: '45-flash-checkout',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 14,
  strings: {
    vi: {
      title: 'Chốt Đơn Phút Cuối',
      instruction: 'Chốt đơn lúc nút XANH "CHỐT ĐƠN" trước khi hết giờ sale!',
      hints: [
        'Chỉ nút xanh "CHỐT ĐƠN" là thật thôi.',
        'Đỏ "Hết hàng?" với vàng "Giá +50%" là cảnh báo giả để bạn bấm vội.',
        'Nút đổi màu theo nhịp. Đếm nhịp, chạm ngay lúc nó vừa xanh.',
      ],
      soon: '⏳ Sắp mở bán',
      buy: 'CHỐT ĐƠN',
      soldOut: '⚠️ HẾT HÀNG?',
      pricey: 'GIÁ +50% 💸',
      sale: 'FLASH SALE',
      ordered: 'Đặt hàng thành công! 📦',
      cancelled: 'ĐƠN BỊ HUỶ',
    },
    en: {
      title: 'Last-Second Checkout',
      instruction: 'Order while the button is GREEN "BUY NOW" before the sale ends!',
      hints: [
        'Only the green "BUY NOW" is real.',
        'Red "Sold out?" and yellow "Price +50%" are fake alarms to rush you.',
        'The button changes on a beat. Count it, tap right as it turns green.',
      ],
      soon: '⏳ Opening soon',
      buy: 'BUY NOW',
      soldOut: '⚠️ SOLD OUT?',
      pricey: 'PRICE +50% 💸',
      sale: 'FLASH SALE',
      ordered: 'Order placed! 📦',
      cancelled: 'ORDER CANCELLED',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, timeLimit } = ctx;
    const btn = { x: W / 2 - 125, y: H * 0.72, w: 250, h: 92 };
    let state: State = 'soon';
    let stateT = 0;
    let lastFake: State = Math.random() < 0.5 ? 'red' : 'yellow';
    let done = false;
    let shakes = 0;
    const inBtn = (p: { x: number; y: number }) => p.x >= btn.x - 8 && p.x <= btn.x + btn.w + 8 && p.y >= btn.y - 8 && p.y <= btn.y + btn.h + 8;
    /** the beat gets faster towards the deadline */
    const pace = () => 1 - (1 - T.SPEEDUP) * clamp((ctx.time - T.OPEN_AT) / Math.max(1, timeLimit - T.OPEN_AT), 0, 1);
    const len = (st: State) => (st === 'green' ? T.GREEN_T : T.FAKE_T) * pace();

    ctx.on('down', (p) => {
      if (done || ctx.over || !inBtn(p)) return;
      if (state === 'soon') {
        shakes++;
        audio.play('tick', { pitch: 0.7 });
        return;
      }
      if (state === 'green') {
        done = true;
        audio.play('clear');
        fx.text(W / 2, H * 0.6, s.ordered, C.green, 18);
        ctx.win({ x: W / 2, y: btn.y + btn.h / 2 });
        return;
      }
      // a fake warning: you cancelled / overpaid
      done = true;
      const rushed = stateT <= T.RUSH;
      ctx.cue('reverse_trap');
      fx.text(W / 2, H * 0.6, s.cancelled, C.red, 20);
      ctx.lose({ tag: state === 'red' ? 'order.panic' : 'order.overpay', closeness: rushed ? 0.93 : 0.45, focus: { x: W / 2, y: btn.y + btn.h / 2 } });
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        stateT += dt;
        if (state === 'soon') {
          if (ctx.time >= T.OPEN_AT) {
            state = 'green';
            stateT = 0;
            audio.play('ding');
          }
          return;
        }
        if (stateT < len(state)) return;
        stateT = 0;
        if (state === 'green') {
          // a fake warning, the other kind than last time half of the time
          state = Math.random() < 0.5 ? lastFake : lastFake === 'red' ? 'yellow' : 'red';
          lastFake = state;
          audio.play('buzz', { vol: 0.45 });
        } else {
          state = 'green';
          audio.play('pop', { vol: 0.6 });
        }
      },
      render(g) {
        g.fillStyle = '#fff1f4';
        g.fillRect(0, 0, W, H);
        // the shop page
        g.fillStyle = C.white;
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, 24, H * 0.08, W - 48, H * 0.5, 18);
        g.fill();
        g.stroke();
        g.fillStyle = C.red;
        rr(g, 24, H * 0.08, W - 48, 44, 18);
        g.fill();
        text(g, `⚡ ${s.sale} ⚡`, W / 2, H * 0.08 + 22, 20, C.white);
        const left = Math.max(0, timeLimit - ctx.time);
        text(g, `00:${String(Math.ceil(left)).padStart(2, '0')}`, W / 2, H * 0.24, 44, left < 4 ? C.red : C.ink, { stroke: C.white, strokeWidth: 5 });
        text(g, '👟', W / 2, H * 0.4, 60, C.ink);
        // the button
        const look: Record<State, { bg: string; label: string; size: number }> = {
          soon: { bg: '#c9c3d3', label: s.soon, size: 22 },
          green: { bg: C.green, label: s.buy, size: 30 },
          red: { bg: C.red, label: s.soldOut, size: 24 },
          yellow: { bg: C.yellow, label: s.pricey, size: 24 },
        };
        const L = look[state];
        const shake = state === 'red' || state === 'yellow' ? Math.sin(ctx.time * 50) * 3 : 0;
        g.fillStyle = L.bg;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, btn.x + shake, btn.y, btn.w, btn.h, 26);
        g.fill();
        g.stroke();
        text(g, L.label, W / 2 + shake, btn.y + btn.h / 2 + 1, L.size, state === 'yellow' ? C.ink : C.white, { stroke: state === 'yellow' ? undefined : C.ink, strokeWidth: 4 });
        const mood: Mood = done && ctx.over && state !== 'green' ? 'cry' : done ? 'happy' : state === 'red' ? 'panic' : 'focus';
        drawBoy(g, 52, H * 0.66, 0.4, mood);
      },
      timeoutReason() {
        return { tag: 'order.slow', closeness: 0.5 };
      },
      debug: () => ({ state, stateT: +stateT.toFixed(3), shakes, btnX: W / 2, btnY: Math.round(btn.y + btn.h / 2) }),
    };
  },
});
