/**
 * LEVEL 46 — "Nháy Mắt Đổi Chỗ" (20 s)  · misdirection  · extra pack 2 (1/6)
 *
 * Two mechanics: TRACKING a hidden target through swaps on a steady beat + a BAIT cup.
 *   1. show:    the cat peeks out from under one of 4 cups and winks 😉 (cups are not tappable yet)
 *   2. shuffle: two cups swap places, again and again, on a steady beat (every swap slides visibly)
 *   3. pick:    "Chọn đi!" — tap the cup hiding the cat. One cup (never the cat's) wiggles and goes "Meo~" (the bait).
 * Lose:
 *   - the wiggling bait cup → lose (bait)
 *   - another wrong cup → lose; NEAR when it is where the cat sat right before the LAST swap (you tracked it
 *     all the way, the very last swap fooled you)
 *   - no pick in time → lose (slow)
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  watch: string;
  pick: string;
  meow: string;
}

const TUNE = {
  SHOW: 1.4, // s the cat is shown before the shuffle
  SWAPS: 6, // swaps in the shuffle
  SWAP_T: 0.5, // s per swap (slide)
  GAP: 0.18, // s between two swaps (the beat = SWAP_T + GAP)
  PICK_T: 5, // s to pick a cup
  BAIT_AT: 0.6, // s into the pick phase when the bait cup starts wiggling
};

type Phase = 'show' | 'shuffle' | 'pick';
const CUPS = 4;

export default defineLevel<S, typeof TUNE>({
  id: '46-wink-shuffle',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 20,
  strings: {
    vi: {
      title: 'Nháy Mắt Đổi Chỗ',
      instruction: 'Nhớ ly có con mèo nháy mắt 😉, xem nó đổi chỗ rồi chọn đúng ly!',
      hints: [
        'Các ly đổi chỗ đều đặn từng cặp một. Dán mắt vào đúng một cái ly thôi.',
        'Cái ly tự lắc với kêu "Meo~" lúc chọn là ly mồi, mèo thật thì im re.',
        'Lần đổi chỗ CUỐI CÙNG mới là lần quan trọng nhất, đừng chớp mắt.',
      ],
      watch: 'Nhìn kỹ nhé… 👀',
      pick: 'Chọn đi!',
      meow: 'Meo~',
    },
    en: {
      title: 'The Winking Shuffle',
      instruction: 'Remember the cup with the winking cat 😉, watch the swaps, pick the right cup!',
      hints: [
        'The cups swap two at a time, on a steady beat. Keep your eyes on ONE cup.',
        'The cup that wiggles and says "Meow~" when you pick is the bait. The real cat stays quiet.',
        'The LAST swap matters most. Don\'t blink.',
      ],
      watch: 'Watch closely… 👀',
      pick: 'Pick one!',
      meow: 'Meow~',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s } = ctx;
    const cupW = 66;
    const cupH = 78;
    const cupY = H * 0.5;
    const slotX = (i: number) => W / 2 + (i - (CUPS - 1) / 2) * 82;
    // slot → cup id; the cat is under cup `cat`
    const order = [0, 1, 2, 3];
    const cat = Math.floor(Math.random() * CUPS);
    // the swap sequence (pairs of slots), drawn up front (seeded in tests)
    const swaps: [number, number][] = [];
    for (let i = 0; i < Math.round(T.SWAPS); i++) {
      const a = Math.floor(Math.random() * CUPS);
      let b = Math.floor(Math.random() * (CUPS - 1));
      if (b >= a) b++;
      swaps.push([a, b]);
    }
    let phase: Phase = 'show';
    let phaseT = 0;
    let swapI = 0;
    let swapT = 0; // 0..1 slide progress of the current swap (−GAP..0 = waiting between swaps)
    let prevCatSlot = order.indexOf(cat); // where the cat sat before the last swap
    let baitSlot = -1;
    let done = false;
    const catSlot = () => order.indexOf(cat);
    const lose = (tag: string, closeness: number, slot: number) => {
      done = true;
      fx.text(W / 2, cupY - 80, '❌', C.red, 30);
      ctx.lose({ tag, closeness, focus: { x: slotX(slot), y: cupY } });
    };

    ctx.on('down', (p) => {
      if (done || ctx.over || phase !== 'pick') return; // cups can't be picked while showing / shuffling
      for (let i = 0; i < CUPS; i++) {
        if (Math.abs(p.x - slotX(i)) > cupW / 2 + 6 || Math.abs(p.y - cupY) > cupH / 2 + 10) continue;
        if (i === catSlot()) {
          done = true;
          audio.play('meow');
          ctx.win({ x: slotX(i), y: cupY });
        } else if (i === baitSlot && phaseT >= T.BAIT_AT) {
          ctx.cue('reverse_trap');
          lose('wink.bait', 0.5, i);
        } else {
          // fooled by the very last swap = you tracked it all the way: a near miss
          lose('wink.wrong', i === prevCatSlot ? 0.92 : 0.4, i);
        }
        return;
      }
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        phaseT += dt;
        if (phase === 'show') {
          if (phaseT >= T.SHOW) {
            phase = 'shuffle';
            phaseT = 0;
            swapT = 0;
            audio.play('whoosh', { vol: 0.5 });
          }
          return;
        }
        if (phase === 'shuffle') {
          swapT += dt / T.SWAP_T;
          if (swapT >= 1) {
            const [a, b] = swaps[swapI];
            prevCatSlot = catSlot();
            [order[a], order[b]] = [order[b], order[a]];
            audio.play('tick', { vol: 0.5 });
            swapI++;
            // the LAST swap always moves the cat: tracking it to the end is what the level is about
            if (swapI === swaps.length - 1) {
              const c = catSlot();
              let o = Math.floor(Math.random() * (CUPS - 1));
              if (o >= c) o++;
              swaps[swapI] = [c, o];
            }
            swapT = -T.GAP / T.SWAP_T;
            if (swapI >= swaps.length) {
              phase = 'pick';
              phaseT = 0;
              // the bait: any cup but the cat's (and not where it just was, so a near miss stays a near miss)
              const others = [0, 1, 2, 3].filter((i) => i !== catSlot() && i !== prevCatSlot);
              baitSlot = others[Math.floor(Math.random() * others.length)];
              audio.play('ding');
            }
          }
          return;
        }
        // pick
        if (phaseT >= T.PICK_T) lose('wink.slow', 0.3, catSlot());
      },
      render(g) {
        g.fillStyle = '#f4ecff';
        g.fillRect(0, 0, W, H);
        g.fillStyle = C.wood;
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, 16, cupY + cupH / 2 - 4, W - 32, 22, 8);
        g.fill();
        g.stroke();
        text(g, phase === 'pick' ? s.pick : s.watch, W / 2, H * 0.24, 22, C.ink);
        // the cat, visible while showing
        if (phase === 'show') {
          const x = slotX(catSlot());
          text(g, Math.sin(ctx.time * 6) > 0.3 ? '😺' : '😉', x, cupY - 52, 34, C.ink);
        }
        for (let i = 0; i < CUPS; i++) {
          let x = slotX(i);
          // sliding during a swap
          if (phase === 'shuffle' && swapI < swaps.length && swapT > 0) {
            const [a, b] = swaps[swapI];
            const k = clamp(swapT, 0, 1);
            const ease = k * k * (3 - 2 * k);
            if (i === a) x = slotX(a) + (slotX(b) - slotX(a)) * ease;
            if (i === b) x = slotX(b) + (slotX(a) - slotX(b)) * ease;
          }
          const wiggle = phase === 'pick' && i === baitSlot && phaseT >= T.BAIT_AT ? Math.sin(ctx.time * 30) * 4 : 0;
          const lift = phase === 'show' && i === catSlot() ? -26 : 0;
          g.fillStyle = '#e76f51';
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          g.beginPath();
          g.moveTo(x - cupW / 2 + 8 + wiggle, cupY - cupH / 2 + lift);
          g.lineTo(x + cupW / 2 - 8 + wiggle, cupY - cupH / 2 + lift);
          g.lineTo(x + cupW / 2 + wiggle, cupY + cupH / 2 + lift);
          g.lineTo(x - cupW / 2 + wiggle, cupY + cupH / 2 + lift);
          g.closePath();
          g.fill();
          g.stroke();
          if (wiggle) text(g, s.meow, x, cupY - cupH / 2 - 18, 15, C.purple, { stroke: C.white, strokeWidth: 4 });
        }
        const mood: Mood = done && ctx.over ? 'happy' : phase === 'shuffle' ? 'focus' : phase === 'pick' ? 'nervous' : 'smug';
        drawBoy(g, W / 2, H * 0.84, 0.42, ctx.over && !done ? 'cry' : mood);
      },
      timeoutReason() {
        return { tag: 'wink.slow', closeness: 0.3 };
      },
      debug: () => ({
        phase,
        catSlot: catSlot(),
        prevCatSlot,
        baitSlot,
        swapsDone: swapI,
        cupY: Math.round(cupY),
        x0: Math.round(slotX(0)),
        x1: Math.round(slotX(1)),
        x2: Math.round(slotX(2)),
        x3: Math.round(slotX(3)),
      }),
    };
  },
});
