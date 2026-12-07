/**
 * LEVEL 64 — "Mẹ Duyệt Đồ Ăn Vặt" (20 s)  · misdirection  · content update (61–64)
 *
 * Six snacks, one at a time. SWIPE the card right to KEEP it (Mom approves) or left to DROP it, or tap the two big
 * buttons at the bottom (one thumb). The round sticker on each card tells: 🟢 Mom says yes, 🔴 Mom says no.
 *
 * The trick (one): one late card has a very healthy NAME ("Bánh Rau Xanh 🥬", "Nước Ép Cà Rốt"…) but a 🔴 sticker: it is
 * sugar in disguise. Keeping it → lose (a "fooled" bait). The sticker is the truth, the name is marketing.
 *
 * Fair: the sticker is big, in the same corner on every card; one card at a time; no timer per card (only the level
 * limit); a swipe needs 70 px (a tap never swipes); taps on the buttons work the same.
 * Near miss: a wrong call on the LAST card.
 * Tags: snack.wrong · snack.disguise (a "fooled" bait) · snack.slow
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  keep: string;
  drop: string;
  card: string;
  healthy: [string, string, string, string];
  sweet: [string, string, string, string];
  disguised: [string, string, string];
  wrongKeep: string;
  wrongDrop: string;
  fooled: string;
  ok: string;
  soClose: string;
}

const TUNE = {
  CARDS: 6,
  DISGUISE_AT: 4, // 0-based: the card in disguise
  SWIPE_PX: 70,
  NEXT_T: 0.35, // s between cards (input ignored: no double decision)
};

interface Card {
  name: string;
  ok: boolean;
  disguise: boolean;
}

export default defineLevel<S, typeof TUNE>({
  id: '64-snack-swipe',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 20,
  strings: {
    vi: {
      title: 'Mẹ Duyệt Đồ Ăn Vặt',
      instruction: 'Vuốt phải (GIỮ) món mẹ cho, vuốt trái (BỎ) món mẹ cấm!',
      hints: [
        'Tên món ăn vặt nào cũng nghe rất ngoan.',
        'Nhìn cái nhãn tròn ở góc thẻ: xanh là mẹ cho, đỏ là mẹ cấm.',
        'Có một món tên nghe rất bổ nhưng nhãn đỏ. Tin nhãn, đừng tin tên.',
      ],
      keep: 'GIỮ 👉',
      drop: '👈 BỎ',
      card: 'Món {n}/{t}',
      healthy: ['🍎 Táo', '🥛 Sữa tươi', '🍌 Chuối', '🥜 Đậu phộng'],
      sweet: ['🍭 Kẹo mút', '🍫 Sô-cô-la', '🥤 Nước ngọt', '🍩 Bánh rán'],
      disguised: ['🥬 Bánh Rau Xanh', '🥕 Nước Ép Cà Rốt', '🌾 Bánh Ngũ Cốc Healthy'],
      wrongKeep: 'Mẹ thấy rồi! Món này cấm mà 😠',
      wrongDrop: 'Bỏ món mẹ cho, tiếc ghê 😩',
      fooled: 'Tên thì rau, ruột toàn đường! 😠',
      ok: 'Mẹ duyệt hết! 👍',
      soClose: '😱 Sai đúng món cuối cùng!',
    },
    en: {
      title: "Mom's Snack Check",
      instruction: 'Swipe right (KEEP) what Mom allows, left (DROP) what she forbids!',
      hints: [
        'Every snack name sounds well-behaved.',
        'Look at the round sticker in the corner: green yes, red no.',
        'One snack has a super healthy name but a red sticker. Trust the sticker.',
      ],
      keep: 'KEEP 👉',
      drop: '👈 DROP',
      card: 'Snack {n}/{t}',
      healthy: ['🍎 Apple', '🥛 Fresh milk', '🍌 Banana', '🥜 Peanuts'],
      sweet: ['🍭 Lollipop', '🍫 Chocolate', '🥤 Soda', '🍩 Donut'],
      disguised: ['🥬 Green Veggie Cake', '🥕 Carrot Juice Drink', '🌾 Healthy Cereal Bar'],
      wrongKeep: "Mom saw it! That one's forbidden 😠",
      wrongDrop: 'You dropped one Mom allowed 😩',
      fooled: 'Veggie name, sugar inside! 😠',
      ok: 'Mom approves everything! 👍',
      soClose: '😱 Wrong on the very last snack!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const pick = <X,>(a: readonly X[]) => a[Math.floor(Math.random() * a.length)];
    const cards: Card[] = Array.from({ length: T.CARDS }, (_, i) => {
      if (i === T.DISGUISE_AT) return { name: pick(s.disguised), ok: false, disguise: true };
      const ok = Math.random() < 0.5;
      return { name: pick(ok ? s.healthy : s.sweet), ok, disguise: false };
    });
    let idx = 0;
    let next = 0; // > 0: the next card slides in
    let dragId: number | null = null;
    let dragX0 = 0;
    let dx = 0;
    let done = false;
    type Box = { x: number; y: number; w: number; h: number };
    const dropB: Box = { x: 16, y: H * 0.8, w: W / 2 - 24, h: 76 };
    const keepB: Box = { x: W / 2 + 8, y: H * 0.8, w: W / 2 - 24, h: 76 };
    const cardB: Box = { x: 40, y: H * 0.22, w: W - 80, h: H * 0.42 };
    const inR = (p: Vec, r: Box) => p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6;

    const decide = (keep: boolean) => {
      if (done || ctx.over || next > 0) return;
      const c = cards[idx];
      dx = 0;
      if (keep === c.ok) {
        idx++;
        audio.play(keep ? 'pop' : 'whoosh');
        haptics.fire('tap');
        if (idx >= T.CARDS) {
          done = true;
          fx.text(W / 2, H * 0.4, s.ok, C.green, 20);
          return ctx.win({ x: W / 2, y: H * 0.4 });
        }
        next = T.NEXT_T;
        return;
      }
      done = true;
      const last = idx >= T.CARDS - 1;
      if (c.disguise && keep) ctx.cue('reverse_trap');
      else audio.play('error');
      fx.text(W / 2, H * 0.7, c.disguise && keep ? s.fooled : keep ? s.wrongKeep : s.wrongDrop, C.red, 17);
      if (last) fx.text(W / 2, H * 0.7 + 26, s.soClose, C.purple, 14);
      ctx.lose({ tag: c.disguise && keep ? 'snack.disguise' : 'snack.wrong', closeness: last ? 0.9 : 0.2 + (0.6 * idx) / T.CARDS, focus: { x: W / 2, y: cardB.y + cardB.h / 2 } });
    };

    ctx.onTouch('down', (p, id) => {
      if (done || ctx.over || next > 0) return;
      if (inR(p, dropB)) return decide(false);
      if (inR(p, keepB)) return decide(true);
      if (dragId === null && inR(p, cardB)) {
        dragId = id;
        dragX0 = p.x;
        dx = 0;
      }
    });
    ctx.onTouch('move', (p, id) => {
      if (id === dragId) dx = p.x - dragX0;
    });
    ctx.onTouch('up', (p, id) => {
      if (id !== dragId) return;
      dragId = null;
      const d = p.x - dragX0;
      if (Math.abs(d) >= T.SWIPE_PX) decide(d > 0);
      else dx = 0; // not a swipe: the card springs back
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (next > 0) next = Math.max(0, next - dt);
      },
      render(g) {
        g.fillStyle = '#fdf1f6';
        g.fillRect(0, 0, W, H);
        text(g, s.card.replace('{n}', String(Math.min(idx + 1, T.CARDS))).replace('{t}', String(T.CARDS)), W / 2, H * 0.15, 16, C.ink);
        if (idx < T.CARDS) {
          const c = cards[idx];
          const off = clamp(dx, -140, 140);
          g.save();
          g.translate(off, 0);
          g.fillStyle = '#ffffff';
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, cardB.x, cardB.y + (next > 0 ? next * 120 : 0), cardB.w, cardB.h, 22);
          g.fill();
          g.stroke();
          const cy = cardB.y + (next > 0 ? next * 120 : 0);
          // the sticker: the truth
          g.fillStyle = c.ok ? C.green : C.red;
          g.beginPath();
          g.arc(cardB.x + cardB.w - 34, cy + 34, 22, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          text(g, c.ok ? '✓' : '✗', cardB.x + cardB.w - 34, cy + 35, 22, C.white);
          const [emoji, ...rest] = c.name.split(' ');
          text(g, emoji, W / 2, cy + cardB.h * 0.42, 64, C.ink);
          text(g, rest.join(' '), W / 2, cy + cardB.h * 0.78, 20, C.ink);
          g.restore();
        }
        for (const [b, label, col] of [[dropB, s.drop, '#ef9a9a'], [keepB, s.keep, '#a5d6a7']] as const) {
          g.fillStyle = col;
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, b.x, b.y, b.w, b.h, 24);
          g.fill();
          g.stroke();
          text(g, label, b.x + b.w / 2, b.y + b.h / 2 + 1, 22, C.ink);
        }
        const mood: Mood = ctx.over && done ? (idx >= T.CARDS ? 'happy' : 'cry') : 'focus';
        drawBoy(g, 40, H * 0.73, 0.24, mood);
      },
      timeoutReason() {
        return { tag: 'snack.slow', closeness: idx >= T.CARDS - 1 ? 0.9 : 0.3 };
      },
      debug: () => ({
        idx,
        ok: idx < T.CARDS ? cards[idx].ok : false,
        disguise: idx < T.CARDS ? cards[idx].disguise : false,
        deck: cards.map((c) => (c.disguise ? 'D' : c.ok ? 'G' : 'R')).join(''),
        next: next > 0 ? Math.max(0.001, +next.toFixed(3)) : 0,
        cardX: W / 2,
        cardY: Math.round(cardB.y + cardB.h / 2),
        dropX: Math.round(dropB.x + dropB.w / 2),
        keepX: Math.round(keepB.x + keepB.w / 2),
        btnY: Math.round(dropB.y + dropB.h / 2),
        btnTop: Math.round(dropB.y),
        H: Math.round(H),
      }),
    };
  },
});
