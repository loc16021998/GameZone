/**
 * LEVEL 4 — "Mom's Laundry"  (visual misdirection + rule change + last-seconds pressure)
 *
 * Mom asks for a shirt. Every shirt has a COLOR and a printed WORD naming a different color,
 * and Mom's request word is printed in a misleading ink (a Stroop-style trap).
 *   Rounds 1–3: pick by COLOR (🎨).   Rounds 4–6: pick by WORD (🔤).
 * Rule change is announced: Mom says "Wait!", the icon swaps, taps are ignored for a beat.
 * Last 5 seconds: wind picks up and the shirts swing.
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  colors: string[];
  byColor: string;
  byWord: string;
  change: string;
  wrong: string;
}

const INK = ['#ff4d4d', '#3d7bff', '#9b5cff', '#ffc93c']; // red, blue, purple, yellow

interface Shirt { color: number; word: number; x: number; gone: number }

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  ROUNDS: 6,
  SWITCH_AT: 3,
  RULE_PAUSE: 1.1,
  WIND_AT: 5,
  WIND_AMP: 16,
};

export default defineLevel<S, typeof TUNE>({
  id: '04-laundry',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 18,
  strings: {
    vi: {
      title: 'Mẹ Bảo Lấy Áo',
      instruction: 'Lấy đúng cái áo mẹ bảo!',
      hints: [
        'Đọc kỹ mẹ bảo lấy theo MÀU hay theo CHỮ.',
        'Chữ in trên áo đang lừa bạn. Màu của chữ trong lời mẹ cũng vậy.',
        '3 áo đầu: chọn theo MÀU VẢI. Mẹ nói "Khoan!" xong thì chọn theo CHỮ IN.',
      ],
      colors: ['ĐỎ', 'XANH', 'TÍM', 'VÀNG'],
      byColor: '🎨 Lấy áo MÀU',
      byWord: '🔤 Lấy áo có CHỮ',
      change: 'Khoan! Đổi cách lấy!',
      wrong: 'Không phải cái đó!',
    },
    en: {
      title: 'Mom\'s Laundry',
      instruction: 'Grab the shirt Mom asks for!',
      hints: [
        'Read carefully: does Mom want a COLOR or a WORD?',
        'The printed words are lying. So is the ink of Mom\'s word.',
        'First 3 shirts: pick by FABRIC COLOR. After Mom says "Wait!", pick by PRINTED WORD.',
      ],
      colors: ['RED', 'BLUE', 'PURPLE', 'YELLOW'],
      byColor: '🎨 The shirt COLORED',
      byWord: '🔤 The shirt that SAYS',
      change: 'Wait! New rule!',
      wrong: 'Not that one!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const lineY = Math.round(H * 0.42);
    let round = 0;
    let rule: 'color' | 'word' = 'color';
    let pause = 0;
    let target = 0;
    let promptInk = 1;
    let shirts: Shirt[] = [];
    let flying: { x: number; y: number; color: number; word: number; t: number }[] = [];
    let wrongAt = -1;
    let sky: CanvasGradient | null = null;

    function deal() {
      target = Math.floor(Math.random() * 4);
      promptInk = (target + 1 + Math.floor(Math.random() * 3)) % 4; // never the honest color
      const colors = shuffle([0, 1, 2, 3]);
      let words: number[];
      do words = shuffle([0, 1, 2, 3]);
      while (words.some((w, i) => w === colors[i])); // every word lies about its shirt
      shirts = colors.map((c, i) => ({ color: c, word: words[i], x: W * (0.14 + i * 0.24), gone: 0 }));
    }
    deal();

    const remaining = () => ctx.timeLimit - ctx.time;
    const sway = (i: number) => {
      const windy = remaining() < T.WIND_AT;
      const amp = windy ? T.WIND_AMP : 3;
      return Math.sin(ctx.time * (windy ? 5.5 : 1.6) + i * 1.3) * amp;
    };
    const isAnswer = (sh: Shirt) => (rule === 'color' ? sh.color : sh.word) === target;

    ctx.on('down', (p) => {
      if (pause > 0) return;
      const i = shirts.findIndex((sh, k) => Math.abs(p.x - (sh.x + sway(k))) < 38 && Math.abs(p.y - (lineY + 40)) < 50);
      if (i < 0) return;
      const sh = shirts[i];
      if (isAnswer(sh)) {
        round++;
        audio.play('pop', { pitch: 1 + round * 0.08 });
        haptics.fire('tap');
        flying.push({ x: sh.x + sway(i), y: lineY + 40, color: sh.color, word: sh.word, t: 0 });
        if (round >= T.ROUNDS) return ctx.win({ x: W - 60, y: H - 120 });
        if (round === T.SWITCH_AT) {
          rule = 'word';
          pause = T.RULE_PAUSE;
          audio.play('flip');
          audio.play('ding');
          haptics.fire('bump');
          fx.text(W / 2, lineY - 40, s.change, C.red, 26);
        }
        deal();
      } else {
        wrongAt = i;
        audio.play('error');
        fx.shake(6, 0.3);
        fx.text(sh.x, lineY - 10, s.wrong, C.red, 18);
        ctx.lose({ tag: 'misdirect.wrong', closeness: round / T.ROUNDS, focus: { x: sh.x, y: lineY + 40 } });
      }
    });

    return {
      update(dt) {
        pause = Math.max(0, pause - dt);
        for (const f of flying) f.t += dt;
        flying = flying.filter((f) => f.t < 0.6);
      },

      render(g) {
        const t = ctx.time;
        if (!sky) {
          sky = g.createLinearGradient(0, 0, 0, H);
          sky.addColorStop(0, '#bfe6ff');
          sky.addColorStop(1, '#f1fbff');
        }
        g.fillStyle = sky;
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#9ed36a';
        g.fillRect(0, H - 130, W, 130);
        g.lineWidth = 3;
        g.strokeStyle = C.ink;
        g.fillStyle = C.ink;
        g.fillRect(0, H - 132, W, 3);

        // clothesline
        g.strokeStyle = '#6b5a4a';
        g.beginPath();
        g.moveTo(0, lineY - 6);
        g.quadraticCurveTo(W / 2, lineY + 12 + (remaining() < 5 ? Math.sin(t * 5) * 6 : 0), W, lineY - 6);
        g.stroke();

        shirts.forEach((sh, i) => drawShirt(g, sh.x + sway(i), lineY, sh.color, s.colors[sh.word], i === wrongAt));

        // shirts flying to the basket
        for (const f of flying) {
          const k = f.t / 0.6;
          const x = f.x + (W - 60 - f.x) * k;
          const y = f.y + (H - 110 - f.y) * k - Math.sin(k * Math.PI) * 80;
          g.save();
          g.translate(x, y);
          g.scale(1 - k * 0.5, 1 - k * 0.5);
          g.rotate(k * 6);
          drawShirt(g, 0, -40, f.color, '', false);
          g.restore();
        }

        // basket
        g.fillStyle = '#c8955c';
        g.strokeStyle = C.ink;
        rr(g, W - 105, H - 120, 90, 56, 12);
        g.fill();
        g.stroke();
        text(g, `${round}/${T.ROUNDS}`, W - 60, H - 92, 22, C.white, { stroke: C.ink, strokeWidth: 4 });

        // mom + her (misleading) request
        drawAdult(g, 52, 120, 0.6, { hair: 'dark', shirt: '#ff8fb1', eyes: ctx.over && round < T.ROUNDS ? 'angry' : 'open', mouth: pause > 0 ? 'open' : 'smile' });
        const bx = 100;
        const by = 66;
        g.fillStyle = pause > 0 ? '#fff1c9' : C.white;
        g.strokeStyle = C.ink;
        rr(g, bx, by, W - bx - 14, 86, 16);
        g.fill();
        g.stroke();
        g.beginPath();
        g.moveTo(bx + 2, by + 44);
        g.lineTo(bx - 14, by + 58);
        g.lineTo(bx + 2, by + 58);
        g.fill();
        if (pause > 0) {
          text(g, s.change, bx + (W - bx - 14) / 2, by + 43, 20, C.red);
        } else {
          text(g, rule === 'color' ? s.byColor : s.byWord, bx + (W - bx - 14) / 2, by + 24, 17, C.ink);
          text(g, s.colors[target], bx + (W - bx - 14) / 2, by + 58, 32, INK[promptInk], { stroke: C.ink, strokeWidth: 3 });
        }

        const mood: Mood = ctx.over ? (round >= T.ROUNDS ? 'happy' : 'shock') : remaining() < 5 ? 'panic' : 'focus';
        drawBoy(g, 60, H - 150, 0.7, mood, { t });
        const frac = clamp(remaining() / ctx.timeLimit, 0, 1);
        if (frac < 0.28 && !ctx.over) text(g, '💨', 20 + ((t * 120) % W), lineY - 60, 24, C.ink);
      },

      timeoutReason() {
        return { tag: 'time.out', closeness: round / T.ROUNDS };
      },
    };
  },
});

function drawShirt(g: CanvasRenderingContext2D, x: number, y: number, color: number, word: string, wrong: boolean) {
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  g.fillStyle = INK[color];
  const top = y + 4;
  g.beginPath();
  g.moveTo(x - 14, top);
  g.lineTo(x - 30, top + 8);
  g.lineTo(x - 38, top + 26);
  g.lineTo(x - 25, top + 32);
  g.lineTo(x - 24, top + 76);
  g.lineTo(x + 24, top + 76);
  g.lineTo(x + 25, top + 32);
  g.lineTo(x + 38, top + 26);
  g.lineTo(x + 30, top + 8);
  g.lineTo(x + 14, top);
  g.quadraticCurveTo(x, top + 10, x - 14, top);
  g.fill();
  g.stroke();
  // pegs
  g.fillStyle = '#e9d3b0';
  g.fillRect(x - 20, y - 4, 6, 14);
  g.fillRect(x + 14, y - 4, 6, 14);
  g.strokeRect(x - 20, y - 4, 6, 14);
  g.strokeRect(x + 14, y - 4, 6, 14);
  if (word) text(g, word, x, top + 46, word.length > 4 ? 11 : 14, C.white, { stroke: C.ink, strokeWidth: 4 });
  if (wrong) text(g, '✖', x, top + 40, 40, C.red, { stroke: C.white });
}
