/**
 * LEVEL 9 — "Dad's Phone"  (troll UI + rule change + last-seconds pressure)
 *
 * Type the 4-digit code from Dad's sticky note.
 * Troll keypad: after EVERY press, every key's number goes +1 (9 → 0). Shown by a "+1" badge
 * and a slide animation, so it is learnable: read the key, don't trust muscle memory.
 * Rule change: after the first code, Dad shouts "I changed it: type it BACKWARDS!".
 * Last 6 seconds: low battery, the screen dims and flickers.
 * 3 wrong digits = phone locked.
 */
import { drawAdult } from '../../characters/Adult';
import { bubble, C, rr, text } from '../../core/draw';
import { el } from '../../ui/dom';
import { defineLevel, type LevelStrings } from '../types';
import './style.css';

interface S extends LevelStrings {
  note: string;
  dad1: string;
  dad2: string;
  wrong: string;
  locked: string;
  shift: string;
}


/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  MAX_WRONG: 3,
  DIM_AT: 6,
  RULE_PAUSE: 1.2,
};

export default defineLevel<S, typeof TUNE>({
  id: '09-phone-code',
  mechanic: 'troll-ui',
  tune: TUNE,
  timeLimit: 26,
  strings: {
    vi: {
      title: 'Mở Khoá Điện Thoại Của Bố',
      instruction: 'Nhập mã trên tờ giấy note',
      hints: [
        'Nhìn kỹ bàn phím sau mỗi lần bấm...',
        'Mỗi lần bấm, TẤT CẢ các số +1 (9 thành 0). Đọc số trên phím, đừng bấm theo vị trí cũ.',
        'Bố đổi mã giữa chừng: nhập NGƯỢC (số cuối trước). Mỗi lần bấm, phím chứa số cần bấm lùi 1 ô.',
      ],
      note: 'Mã điện thoại:',
      dad1: 'Nhập mã trên giấy cho bố nhé!',
      dad2: 'À quên! Bố đổi rồi: nhập NGƯỢC lại!',
      wrong: 'Sai!',
      locked: '🔒 Bị khoá 30 giây!',
      shift: 'mỗi lần bấm: +1',
    },
    en: {
      title: 'Dad\'s Phone',
      instruction: 'Type the code from the sticky note',
      hints: [
        'Look closely at the keypad after each press...',
        'Every press, ALL numbers go +1 (9 becomes 0). Read the keys, don\'t press by position.',
        'Dad changes the code midway: type it BACKWARDS (last digit first). The digit you need moves back one key each press.',
      ],
      note: 'Phone code:',
      dad1: 'Type the code on the note for me!',
      dad2: 'Oops! I changed it: type it BACKWARDS!',
      wrong: 'Wrong!',
      locked: '🔒 Locked for 30 s!',
      shift: 'each press: +1',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const maxWrong = Math.round(T.MAX_WRONG);
    const { W, H, audio, fx, s, haptics } = ctx;
    const code = Array.from({ length: 4 }, () => Math.floor(Math.random() * 10));
    let stage: 'forward' | 'backward' = 'forward';
    let entered: number[] = [];
    let shift = 0;
    let wrong = 0;
    let pause = 0;
    let shake = 0;

    const expected = () => (stage === 'forward' ? code : [...code].reverse());
    const dim = () => ctx.timeLimit - ctx.time < T.DIM_AT;

    // keypad (DOM so taps are crisp); base layout 1-9, 0
    const phone = { x: W / 2 - 115, y: Math.round(H * 0.36), w: 230, h: Math.round(H * 0.6) };
    const base = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
    const pad = ctx.addDom(el('div', 'l9-pad'));
    // key size follows screen height so the pad always fits inside the phone (H 600–800)
    const keySize = Math.max(40, Math.min(56, Math.floor((phone.h - 130) / 4.8)));
    pad.style.setProperty('--key', `${keySize}px`);
    pad.style.transform = `translate(${phone.x + 15}px, ${phone.y + 104}px)`;
    const keys = base.map((_, i) => {
      const k = pad.appendChild(el('button', `l9-key${i === 9 ? ' zero' : ''}`));
      k.dataset.idx = String(i);
      return k;
    });
    const badge = pad.appendChild(el('div', 'l9-badge', `↻ ${s.shift}`));
    const label = (i: number) => (base[i] + shift) % 10;
    function paint() {
      keys.forEach((k, i) => (k.textContent = String(label(i))));
    }
    paint();

    ctx.on('down', (_p, target) => {
      const key = (target as Element | null)?.closest?.('.l9-key') as HTMLElement | null;
      if (!key || pause > 0) return;
      const digit = label(Number(key.dataset.idx));
      const want = expected()[entered.length];
      if (digit === want) {
        entered.push(digit);
        audio.play('beep', { pitch: 1 + entered.length * 0.1 });
        haptics.fire('tap');
      } else {
        wrong++;
        entered = [];
        shake = 0.35;
        audio.play('error');
        haptics.fire('bump');
        fx.text(W / 2, phone.y + 90, s.wrong, C.red, 24);
        if (wrong >= maxWrong) {
          fx.text(W / 2, phone.y + 60, s.locked, C.red, 20);
          const progress = (stage === 'backward' ? 4 : 0) + entered.length;
          return ctx.lose({ tag: 'trick.keypad', closeness: progress / 8, focus: { x: W / 2, y: phone.y + 80 } });
        }
      }
      // the troll: every number shifts +1
      shift = (shift + 1) % 10;
      pad.classList.remove('bump');
      void pad.offsetWidth;
      pad.classList.add('bump');
      paint();

      if (entered.length === 4) {
        if (stage === 'forward') {
          stage = 'backward';
          entered = [];
          pause = T.RULE_PAUSE;
          audio.play('flip');
          audio.play('ding');
          haptics.fire('bump');
        } else {
          ctx.win({ x: W / 2, y: phone.y + 60 });
        }
      }
    });

    return {
      update(dt) {
        pause = Math.max(0, pause - dt);
        shake = Math.max(0, shake - dt);
        const d = dim() && !ctx.over;
        pad.classList.toggle('dim', d);
        pad.style.opacity = d ? String(0.45 + Math.random() * 0.1) : '';
        badge.classList.toggle('pulse', shift > 0 && shift < 3);
      },

      render(g) {
        const t = ctx.time;
        g.fillStyle = '#d9c3a5';
        g.fillRect(0, 0, W, H);
        g.lineWidth = 3;
        g.strokeStyle = C.ink;

        // sticky note
        g.save();
        g.translate(74, 120);
        g.rotate(-0.08);
        g.fillStyle = '#fff59a';
        g.fillRect(-56, -40, 112, 80);
        g.strokeRect(-56, -40, 112, 80);
        text(g, s.note, 0, -20, 12, C.ink, { weight: 700 });
        text(g, code.join(' '), 0, 10, 26, '#2a4bd6');
        if (stage === 'backward') text(g, '↩', 44, 30, 18, C.red);
        g.restore();

        // dad
        drawAdult(g, W - 52, 112, 0.48, { hair: 'dark', mustache: true, body: false, mouth: pause > 0 ? 'open' : 'smile' });
        bubble(g, 120, phone.y - 14, stage === 'forward' ? s.dad1 : s.dad2, 12, stage === 'backward' ? '#ffe6e3' : C.white);

        // phone body
        const sx = shake > 0 ? Math.sin(t * 80) * 6 : 0;
        g.fillStyle = '#2d2235';
        rr(g, phone.x + sx, phone.y, phone.w, phone.h, 26);
        g.fill();
        g.fillStyle = dim() ? '#2b3a4a' : '#5b7fa8';
        rr(g, phone.x + 12 + sx, phone.y + 14, phone.w - 24, phone.h - 28, 16);
        g.fill();
        // entered dots
        for (let i = 0; i < 4; i++) {
          g.fillStyle = i < entered.length ? C.white : 'rgba(255,255,255,0.25)';
          g.beginPath();
          g.arc(W / 2 - 45 + i * 30 + sx, phone.y + 60, 9, 0, Math.PI * 2);
          g.fill();
        }
        text(g, stage === 'backward' ? '⟲ 4 3 2 1' : '1 2 3 4 →', W / 2 + sx, phone.y + 92, 13, 'rgba(255,255,255,0.7)', { weight: 600 });
        if (dim() && !ctx.over) text(g, '🪫', phone.x + phone.w - 30, phone.y + 30, 16, C.red);
        // wrong attempts
        text(g, '❌'.repeat(wrong) + '▫️'.repeat(maxWrong - wrong), W / 2, phone.y + phone.h + 22, 14, C.ink);
      },

      timeoutReason() {
        return { tag: 'time.out', closeness: ((stage === 'backward' ? 4 : 0) + entered.length) / 8 };
      },
    };
  },
});
