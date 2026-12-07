/**
 * LEVEL 62 — "Nhớ Đường Về Nhà" (20 s)  · rules  · content update (61–64)
 *
 * Mom texts the way home: 4 turns (⬅️ ⬆️ ➡️), shown for 3 s, then hidden. At each crossroad, tap the turn she said
 * (three big buttons at the bottom).
 *
 * The trick (one): at the 3rd crossroad a big street sign "ĐƯỜNG TẮT ➡️" points another way. Following the sign
 * instead of Mom → lost (a "fooled" bait).
 *
 * Fair: the route is shown in full before the walk (3 s, the level is frozen meanwhile), the step counter says which
 * crossroad you are at, a wrong tap is the only way to lose a step (no timing), the 3 buttons are big and fixed.
 * Near miss: a wrong turn at the LAST crossroad.
 * Tags: route.lost · route.sign (a "fooled" bait) · route.slow
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  mom: string;
  remember: string;
  step: string;
  shortcut: string;
  lost: string;
  fooled: string;
  home: string;
  soClose: string;
}

const TUNE = {
  STEPS: 4,
  SHOW_T: 3.0, // s the route is shown
  SIGN_AT: 2, // the crossroad (0-based) with the fake sign
  WALK_T: 0.45, // s between two crossroads (taps ignored: no double-tap skips a step)
};

const ARROWS = ['⬅️', '⬆️', '➡️'] as const;

export default defineLevel<S, typeof TUNE>({
  id: '62-route-home',
  mechanic: 'rules',
  tune: TUNE,
  timeLimit: 20,
  strings: {
    vi: {
      title: 'Nhớ Đường Về Nhà',
      instruction: 'Nhớ đường mẹ dặn, rồi rẽ đúng ở từng ngã!',
      hints: [
        'Mẹ chỉ dặn một lần. Biển báo ngoài đường thì nói đủ thứ.',
        'Đọc thầm lời mẹ dặn thành một câu, ví dụ: "trái, thẳng, phải, thẳng".',
        'Ngã thứ 3 có biển "Đường tắt". Kệ nó, cứ rẽ theo lời mẹ.',
      ],
      mom: '📱 Mẹ: Đường về nhà nè con',
      remember: 'Nhớ kỹ nha!',
      step: 'Ngã rẽ {n}/{t}',
      shortcut: 'ĐƯỜNG TẮT',
      lost: 'Lạc đường rồi! 🗺️',
      fooled: 'Đường tắt… dẫn ra chợ! 🗺️',
      home: 'Về tới nhà! 🏠',
      soClose: '😱 Nhà ở ngay ngã rẽ cuối!',
    },
    en: {
      title: 'The Way Home',
      instruction: 'Remember the way Mom texted, then turn right at every crossroad!',
      hints: [
        'Mom says it once. Street signs say all kinds of things.',
        'Say the route in your head as a sentence: "left, straight, right, straight".',
        'Crossroad 3 has a "Shortcut" sign. Ignore it, follow Mom.',
      ],
      mom: '📱 Mom: here is the way home',
      remember: 'Remember it!',
      step: 'Crossroad {n}/{t}',
      shortcut: 'SHORTCUT',
      lost: 'Lost! 🗺️',
      fooled: 'The shortcut… led to the market! 🗺️',
      home: 'Home sweet home! 🏠',
      soClose: '😱 Home was right after the last turn!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const route = Array.from({ length: T.STEPS }, () => Math.floor(Math.random() * 3));
    // the sign points anywhere but the right way
    const signDir = (route[T.SIGN_AT] + 1 + Math.floor(Math.random() * 2)) % 3;
    let show = T.SHOW_T;
    let step = 0;
    let walk = 0; // > 0: walking to the next crossroad
    let done = false;
    type Box = { x: number; y: number; w: number; h: number };
    const btn = (i: number): Box => ({ x: 14 + i * ((W - 28) / 3), y: H * 0.8, w: (W - 28) / 3 - 8, h: 78 });
    const inR = (p: Vec, r: Box) => p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6;
    const center = (r: Box) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

    ctx.on('down', (p) => {
      if (done || ctx.over || show > 0 || walk > 0) return;
      const i = [0, 1, 2].find((k) => inR(p, btn(k)));
      if (i === undefined) return;
      if (i === route[step]) {
        step++;
        audio.play('pop');
        haptics.fire('tap');
        if (step >= T.STEPS) {
          done = true;
          fx.text(W / 2, H * 0.4, s.home, C.green, 20);
          return ctx.win({ x: W / 2, y: H * 0.4 });
        }
        walk = T.WALK_T;
        return;
      }
      done = true;
      const last = step >= T.STEPS - 1;
      const sign = step === T.SIGN_AT && i === signDir;
      if (sign) ctx.cue('reverse_trap');
      else audio.play('error');
      fx.text(W / 2, H * 0.4, sign ? s.fooled : s.lost, C.red, 18);
      if (last) fx.text(W / 2, H * 0.4 + 26, s.soClose, C.purple, 14);
      ctx.lose({ tag: sign ? 'route.sign' : 'route.lost', closeness: last ? 0.9 : 0.2 + (0.6 * step) / T.STEPS, focus: center(btn(i)) });
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (show > 0) show = Math.max(0, show - dt);
        else if (walk > 0) walk = Math.max(0, walk - dt);
      },
      render(g) {
        g.fillStyle = '#e8f0e4';
        g.fillRect(0, 0, W, H);
        if (show > 0) {
          // Mom's text: the whole route
          g.fillStyle = '#ffffff';
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, 20, H * 0.18, W - 40, 150, 18);
          g.fill();
          g.stroke();
          text(g, s.mom, W / 2, H * 0.18 + 28, 15, C.ink);
          text(g, route.map((d) => ARROWS[d]).join('  '), W / 2, H * 0.18 + 78, 34, C.ink);
          text(g, `${s.remember} ${Math.ceil(show)}…`, W / 2, H * 0.18 + 124, 14, C.purple);
        } else {
          // the crossroad: three roads
          g.fillStyle = '#9e9e9e';
          g.fillRect(W / 2 - 30, H * 0.22, 60, H * 0.44);
          g.fillRect(20, H * 0.36, W - 40, 56);
          text(g, s.step.replace('{n}', String(Math.min(step + 1, T.STEPS))).replace('{t}', String(T.STEPS)), W / 2, H * 0.15, 17, C.ink);
          if (step === T.SIGN_AT && walk === 0) {
            // the fake sign
            g.fillStyle = '#2e7d32';
            g.strokeStyle = '#ffffff';
            g.lineWidth = 4;
            rr(g, W - 150, H * 0.2, 130, 64, 10);
            g.fill();
            g.stroke();
            text(g, s.shortcut, W - 85, H * 0.2 + 20, 13, C.white);
            text(g, ARROWS[signDir], W - 85, H * 0.2 + 46, 24, C.white);
          }
          drawBoy(g, W / 2, H * 0.62 + (walk > 0 ? -walk * 40 : 0), 0.3, (ctx.over && done ? (step >= T.STEPS ? 'happy' : 'cry') : 'focus') as Mood);
        }
        for (let i = 0; i < 3; i++) {
          const r = btn(i);
          const off = show > 0 || walk > 0;
          g.fillStyle = off ? '#c9c4cf' : C.teal;
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, r.x, r.y, r.w, r.h, 22);
          g.fill();
          g.stroke();
          text(g, ARROWS[i], r.x + r.w / 2, r.y + r.h / 2 + 2, 32, C.ink);
        }
      },
      timeoutReason() {
        return { tag: 'route.slow', closeness: step >= T.STEPS - 1 ? 0.9 : 0.3 };
      },
      debug: () => ({
        route: route.join(''),
        signDir,
        step,
        show: show > 0 ? Math.max(0.001, +show.toFixed(3)) : 0,
        walk: walk > 0 ? Math.max(0.001, +walk.toFixed(3)) : 0,
        ...Object.fromEntries([0, 1, 2].map((i) => [`b${i}`, `${Math.round(center(btn(i)).x)},${Math.round(center(btn(i)).y)}`])),
        btnTop: Math.round(btn(0).y),
        H: Math.round(H),
      }),
    };
  },
});
