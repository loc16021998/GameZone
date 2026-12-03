/**
 * LEVEL 50 — "Nút Thật Biết Nghĩ" (20 s)  · troll-ui  · extra pack 2 (5/6)
 *
 * Two mechanics: BAIT buttons + a REAL button that reacts to you and changes its rhythm.
 *   - the real button ("bấm tôi") wanders around; every so often it STOPS to think (🤔 bubble). Only then can it
 *     be pressed. Hit it 3 times.
 *   - it "learns": after each hit its thinking pauses get shorter (the rhythm speeds up)
 *   - tapping it while it moves = it dodges to a new spot (no loss, "Hụt!")
 *   - two BAIT buttons shout "TÔI MỚI THẬT ✅": tapping one → lose. NEAR when only one hit was left.
 *   - running out of time → lose (slow; near with one hit left)
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  real: string;
  bait: string;
  miss: string;
  hit: string;
}

const TUNE = {
  HITS: 3,
  MOVE: 0.8, // s of wandering between two thinking pauses
  THINK: 1.1, // s of the first thinking pause
  LEARN: 0.8, // each hit: the thinking pause × LEARN
  BAIT_SPEED: 70, // px/s the bait buttons drift
};

export default defineLevel<S, typeof TUNE>({
  id: '50-thinking-button',
  mechanic: 'troll-ui',
  tune: TUNE,
  timeLimit: 20,
  strings: {
    vi: {
      title: 'Nút Thật Biết Nghĩ',
      instruction: 'Bấm trúng nút thật 3 lần, đừng tin mấy nút tự xưng "thật"!',
      hints: [
        'Nút thật chỉ chịu đứng yên lúc đang 🤔 suy nghĩ thôi.',
        'Mấy nút la "TÔI MỚI THẬT" là nút mồi đấy.',
        'Mỗi lần trúng là nó nghĩ nhanh hơn, canh sẵn để chạm ngay khi 🤔 hiện ra.',
      ],
      real: 'bấm tôi',
      bait: 'TÔI MỚI THẬT ✅',
      miss: 'Hụt! 😝',
      hit: '+1',
    },
    en: {
      title: 'The Button That Thinks',
      instruction: 'Hit the real button 3 times. Don\'t trust buttons that call themselves "real"!',
      hints: [
        'The real button only stands still while it is 🤔 thinking.',
        'The ones yelling "I\'M THE REAL ONE" are bait.',
        'Every hit makes it think faster: be ready to tap the moment the 🤔 shows.',
      ],
      real: 'press me',
      bait: "I'M THE REAL ONE ✅",
      miss: 'Missed! 😝',
      hit: '+1',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s } = ctx;
    const HITS = Math.max(1, Math.round(T.HITS));
    const area = { x0: 70, x1: W - 70, y0: H * 0.3, y1: H * 0.82 };
    const randPt = (): Vec => ({ x: area.x0 + Math.random() * (area.x1 - area.x0), y: area.y0 + Math.random() * (area.y1 - area.y0) });
    const real = { pos: randPt(), from: { x: 0, y: 0 }, to: randPt(), t: 0, thinking: false, think: T.THINK };
    real.from = { ...real.pos };
    const baits = [0, 1].map(() => ({ pos: randPt(), vx: (Math.random() < 0.5 ? -1 : 1) * T.BAIT_SPEED, vy: (Math.random() < 0.5 ? -1 : 1) * T.BAIT_SPEED * 0.7 }));
    let hits = 0;
    let dodges = 0;
    let done = false;
    const R = { w: 104, h: 52 };
    const BW = 134;
    const on = (p: Vec, c: Vec, w: number, h: number) => Math.abs(p.x - c.x) <= w / 2 + 6 && Math.abs(p.y - c.y) <= h / 2 + 6;
    const near = () => (hits >= HITS - 1 ? 0.92 : 0.3 + (0.3 * hits) / HITS);
    const newLeg = () => {
      real.from = { ...real.pos };
      real.to = randPt();
      real.t = 0;
      real.thinking = false;
    };

    ctx.on('down', (p) => {
      if (done || ctx.over) return;
      // the real button first (it is drawn on top)
      if (on(p, real.pos, R.w, R.h)) {
        if (real.thinking) {
          hits++;
          audio.play('pop');
          fx.text(real.pos.x, real.pos.y - 40, s.hit, C.green, 20);
          real.think *= T.LEARN; // it learns: shorter pauses
          if (hits >= HITS) {
            done = true;
            ctx.win({ ...real.pos });
            return;
          }
        } else {
          dodges++;
          ctx.cue('dodge_button');
          fx.text(real.pos.x, real.pos.y - 40, s.miss, C.purple, 16);
          real.pos = randPt();
        }
        newLeg();
        return;
      }
      for (const b of baits) {
        if (!on(p, b.pos, BW, 46)) continue;
        done = true;
        ctx.cue('reverse_trap');
        ctx.lose({ tag: 'think.bait', closeness: near(), focus: { ...b.pos } });
        return;
      }
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        real.t += dt;
        if (!real.thinking) {
          const k = Math.min(1, real.t / T.MOVE);
          const e = k * k * (3 - 2 * k);
          real.pos = { x: real.from.x + (real.to.x - real.from.x) * e, y: real.from.y + (real.to.y - real.from.y) * e };
          if (k >= 1) {
            real.thinking = true;
            real.t = 0;
            audio.play('tick', { vol: 0.4 });
          }
        } else if (real.t >= real.think) newLeg();
        for (const b of baits) {
          b.pos.x += b.vx * dt;
          b.pos.y += b.vy * dt;
          if (b.pos.x < area.x0 || b.pos.x > area.x1) b.vx *= -1;
          if (b.pos.y < area.y0 || b.pos.y > area.y1) b.vy *= -1;
        }
      },
      render(g) {
        g.fillStyle = '#eef0ff';
        g.fillRect(0, 0, W, H);
        text(g, `${hits}/${HITS}`, W / 2, H * 0.2, 28, C.ink);
        for (const b of baits) {
          g.fillStyle = C.yellow;
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, b.pos.x - BW / 2, b.pos.y - 23, BW, 46, 14);
          g.fill();
          g.stroke();
          text(g, s.bait, b.pos.x, b.pos.y + 1, 13, C.ink);
        }
        g.fillStyle = real.thinking ? C.teal : '#7fd8cb';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, real.pos.x - R.w / 2, real.pos.y - R.h / 2, R.w, R.h, 16);
        g.fill();
        g.stroke();
        text(g, s.real, real.pos.x, real.pos.y + 1, 16, C.white, { stroke: C.ink, strokeWidth: 3 });
        if (real.thinking) text(g, '🤔', real.pos.x + R.w / 2, real.pos.y - R.h / 2 - 4, 22, C.ink);
        const mood: Mood = ctx.over && !done ? 'cry' : done ? 'happy' : real.thinking ? 'focus' : 'smug';
        drawBoy(g, W / 2, H * 0.92, 0.32, ctx.over && hits < HITS ? 'cry' : mood);
      },
      timeoutReason() {
        return { tag: 'think.slow', closeness: near() };
      },
      debug: () => ({
        hits,
        dodges,
        thinking: real.thinking,
        think: +real.think.toFixed(3),
        rx: Math.round(real.pos.x),
        ry: Math.round(real.pos.y),
        b0: `${Math.round(baits[0].pos.x)},${Math.round(baits[0].pos.y)}`,
        b1: `${Math.round(baits[1].pos.x)},${Math.round(baits[1].pos.y)}`,
      }),
    };
  },
});
