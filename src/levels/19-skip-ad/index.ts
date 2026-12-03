/**
 * LEVEL 19 — "Chiếc Nút Bỏ Qua Quảng Cáo Huyền Thoại" (12 s)  · troll-ui
 *
 * A giant ad covers the kid. Three ✕:
 *   ✕ printed into the ad picture   → it's just ink (nothing happens)
 *   ✕ in the panel corner           → "bigger is better!": the ad GROWS; twice = full screen = lose
 *   × the real one, hidden inside the line "Không cảm ơn, tôi thích đứng ở đây ×"
 *     → it slides away twice when a finger lands near it, and stays put on the 3rd try.
 *
 * Touch edge cases: dodges trigger on finger-DOWN near the real × (phones have no hover);
 * while it slides it can't be hit (no "lucky tap" mid-animation); taps elsewhere do nothing.
 */
import { drawBoy } from '../../characters/Boy';
import { C, clamp, lerp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  sale: string;
  deal: string;
  no: string;
  printed: string;
  bigger: string;
  nope: string;
  free: string;
}

const TUNE = {
  NEAR: 46, // finger this close to the real × = it notices you
  HIT: 30, // finger this close (after it gave up dodging) = closed
  DODGES: 2, // it runs away this many times
  GROW: 0.22, // each fake-✕ tap enlarges the ad by this much
  GROW_MAX: 2, // this many grows = full-screen ad = lose
};

export default defineLevel<S, typeof TUNE>({
  id: '19-skip-ad',
  mechanic: 'troll-ui',
  tune: TUNE,
  timeLimit: 12,
  strings: {
    vi: {
      title: 'Chiếc Nút Bỏ Qua Quảng Cáo Huyền Thoại',
      instruction: 'Đóng cái quảng cáo đang che cậu bé!',
      hints: ['Không phải dấu ✕ nào cũng là nút.', 'Đọc kỹ dòng chữ nhỏ ở dưới cùng.', 'Dấu × thật chạy trốn hai lần thôi. Lần ba nó mệt.'],
      sale: 'SIÊU SALE 99%',
      deal: 'Mua 1 tặng… 0!',
      no: 'Không cảm ơn, tôi thích đứng ở đây',
      printed: 'In chết rồi 😏',
      bigger: 'TO HƠN NỮA!',
      nope: 'hụt!',
      free: 'Tự do!',
    },
    en: {
      title: 'The Legendary Skip-Ad Button',
      instruction: 'Close the ad covering the kid!',
      hints: ['Not every ✕ is a button.', 'Read the tiny line at the bottom.', 'The real × only runs away twice. Third time it gets tired.'],
      sale: 'MEGA SALE 99%',
      deal: 'Buy 1 get… 0!',
      no: "No thanks, I like standing here",
      printed: "It's printed 😏",
      bigger: 'EVEN BIGGER!',
      nope: 'missed!',
      free: 'Free!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    let grow = 0;
    let dodges = 0;
    let slide = 1; // 0..1 slide animation of the real ×
    let closed = false;
    let closeT = 0;
    const panel = () => {
      const sc = 1 + grow * T.GROW;
      const w = (W - 40) * sc;
      const h = H * 0.5 * sc;
      return { x: W / 2 - w / 2, y: H * 0.42 - h / 2, w, h, sc };
    };
    // where the real × can hide: end of the "no thanks" line, then its start, then the middle
    const slots = () => {
      const p = panel();
      const ly = p.y + p.h - 28;
      return [
        { x: p.x + p.w - 22, y: ly },
        { x: p.x + 20, y: ly },
        { x: p.x + p.w / 2, y: ly + 16 },
      ];
    };
    let from = slots()[0];
    const realX = () => {
      const sl = slots();
      const to = sl[Math.min(dodges, sl.length - 1)];
      return { x: lerp(from.x, to.x, slide), y: lerp(from.y, to.y, slide) };
    };
    const fakeX = () => {
      const p = panel();
      return { x: p.x + p.w - 18, y: p.y + 18 };
    };
    const printedX = () => {
      const p = panel();
      return { x: p.x + p.w * 0.72, y: p.y + p.h * 0.36 };
    };

    ctx.on('down', (pt) => {
      if (closed) return;
      const rx = realX();
      const dReal = Math.hypot(pt.x - rx.x, pt.y - rx.y);
      if (slide >= 1 && dReal < T.NEAR) {
        if (dodges < T.DODGES) {
          from = rx;
          dodges++;
          slide = 0;
          ctx.cue('dodge_button'); // the real × slides away
          fx.text(rx.x, rx.y - 20, s.nope, C.ink, 16);
          return;
        }
        if (dReal < T.HIT + 8) {
          closed = true;
          audio.play('pop');
          haptics.fire('tap');
          fx.text(W / 2, H * 0.4, s.free, C.green, 28);
          return;
        }
      }
      const fk = fakeX();
      if (Math.hypot(pt.x - fk.x, pt.y - fk.y) < 30) {
        grow++;
        ctx.cue('reverse_trap', { pitch: 1 - grow * 0.1 }); // the fake × grows the ad
        haptics.fire('bump');
        fx.text(W / 2, 80, s.bigger, C.red, 26);
        if (grow >= T.GROW_MAX) {
          ctx.lose({ tag: 'ad.grow', closeness: clamp(dodges / 3, 0, 0.6), focus: { x: W / 2, y: H / 2 } });
        }
        return;
      }
      const pr = printedX();
      if (Math.hypot(pt.x - pr.x, pt.y - pr.y) < 28) {
        audio.play('tick');
        fx.text(pr.x, pr.y - 26, s.printed, C.ink, 16);
      }
    });

    return {
      update(dt) {
        if (slide < 1) slide = Math.min(1, slide + dt * 4);
        if (closed) {
          closeT += dt;
          if (closeT > 0.35 && !ctx.over) ctx.win({ x: W / 2, y: H * 0.75 });
        }
      },
      render(g) {
        g.fillStyle = '#dff3ff';
        g.fillRect(0, 0, W, H);
        drawBoy(g, W / 2, H * 0.78, 1, closed ? 'happy' : grow ? 'shock' : 'nervous');
        if (closed && closeT > 0.15) return;
        const p = panel();
        const a = closed ? 1 - closeT / 0.15 : 1;
        g.globalAlpha = a;
        g.fillStyle = C.white;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, p.x, p.y, p.w, p.h, 18);
        g.fill();
        g.stroke();
        // ad content
        g.fillStyle = '#ffe07a';
        rr(g, p.x + 14, p.y + 40, p.w - 28, p.h * 0.48, 12);
        g.fill();
        text(g, s.sale, W / 2, p.y + 70, 26 * p.sc, C.red, { stroke: C.ink, strokeWidth: 4 });
        text(g, s.deal, W / 2, p.y + 70 + 34 * p.sc, 16 * p.sc, C.ink);
        // printed ✕ (part of the picture)
        const pr = printedX();
        text(g, '✕', pr.x, pr.y, 28, 'rgba(45,34,53,0.55)');
        // fake corner ✕ (looks the most like a close button)
        const fk = fakeX();
        g.fillStyle = C.ink;
        g.beginPath();
        g.arc(fk.x, fk.y, 15, 0, Math.PI * 2);
        g.fill();
        text(g, '✕', fk.x, fk.y + 1, 16, C.white);
        // "no thanks" line with the real × inside
        const sl = slots();
        text(g, s.no, W / 2, sl[0].y, 12, 'rgba(45,34,53,0.6)', { weight: 600 });
        const rx = realX();
        text(g, '×', rx.x, rx.y, slide < 1 ? 18 : 15, 'rgba(45,34,53,0.75)', { weight: 700 });
        g.globalAlpha = 1;
      },
      timeoutReason() {
        return { tag: dodges > 0 ? 'ad.slow' : 'time.out', closeness: dodges >= T.DODGES ? 0.85 : dodges * 0.35 };
      },
      debug: () => {
        const rx = realX();
        const fk = fakeX();
        return { dodges, grow, sliding: slide < 1, realX: Math.round(rx.x), realY: Math.round(rx.y), fakeX: Math.round(fk.x), fakeY: Math.round(fk.y) };
      },
    };
  },
});
