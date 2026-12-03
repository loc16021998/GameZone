/**
 * LEVEL 10 — "Follow the Sign"  (finale: everything at once)
 *
 * ONE rule that is always true: only the SIGN the kid is holding tells the truth.
 * The sign changes three times (rule changes), while huge flashing banners shout
 * the opposite (visual misdirection):
 *   Phase 1 "DON'T PRESS"  (6 s)          banners: "PRESS NOW!!!"
 *   Phase 2 "PRESS 5 TIMES" (≤ 8 s)       the button drifts around; banner: "STOP!"
 *   Phase 3 "HOLD 3 SECONDS"              banners: "LET GO!", screen shakes, last-seconds ticking
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { el, px, setText, setTransform } from '../../ui/dom';
import { defineLevel, type LevelStrings } from '../types';
import './style.css';

interface S extends LevelStrings {
  signs: string[];
  fakes: string[];
  change: string;
  button: string;
}

type Phase = 0 | 1 | 2;
const BR = 58; // button radius

/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  P1: 6,
  P2_MAX: 8,
  TAPS: 5,
  HOLD: 3,
  DRIFT_X: 90,
  DRIFT_Y: 60,
  FINAL_AT: 5,
};

export default defineLevel<S, typeof TUNE>({
  id: '10-final-sign',
  mechanic: 'mixed',
  tune: TUNE,
  timeLimit: 21,
  effects: { nearMiss: { threshold: 0.8, slowTime: 1.1 } },
  strings: {
    vi: {
      title: 'Tấm Biển Của Cậu Bé',
      instruction: 'Chỉ làm theo TẤM BIỂN cậu bé cầm!',
      hints: [
        'Những dòng chữ to nhấp nháy... có đáng tin không?',
        'Chỉ nhìn tấm biển ở dưới. Biển đổi luật 3 lần: Đừng bấm → Bấm 5 lần → Giữ 3 giây.',
        'Đợi biển đổi mới bấm. Lúc giữ, đừng nhấc tay dù màn hình rung hay chữ to bảo "THẢ RA".',
      ],
      signs: ['🚫 ĐỪNG BẤM', '👆 BẤM 5 LẦN', '✋ GIỮ 3 GIÂY'],
      fakes: ['BẤM NGAY!!!', 'NHANH, BẤM ĐI!', 'DỪNG LẠI!', 'THẢ RA!', 'BẤM 5 LẦN!'],
      change: 'ĐỔI LUẬT!',
      button: 'NÚT',
    },
    en: {
      title: 'Follow the Sign',
      instruction: 'Only obey the SIGN the kid is holding!',
      hints: [
        'Those big flashing words... can you trust them?',
        'Only read the sign at the bottom. It changes 3 times: Don\'t press → Press 5× → Hold 3 s.',
        'Wait for the sign before pressing. While holding, don\'t let go even if it shakes or says "LET GO".',
      ],
      signs: ['🚫 DON\'T PRESS', '👆 PRESS 5 TIMES', '✋ HOLD 3 SECONDS'],
      fakes: ['PRESS NOW!!!', 'HURRY, PRESS IT!', 'STOP!', 'LET GO!', 'PRESS 5 TIMES!'],
      change: 'NEW RULE!',
      button: 'PRESS',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, input, audio, fx, s, haptics } = ctx;
    let phase: Phase = 0;
    let phaseStart = 0;
    let taps = 0;
    let hold = 0;
    let flip = 0;
    let tickT = 0;
    let b = { x: W / 2, y: H * 0.44 };

    const btn = ctx.addDom(el('button', 'l10-btn', s.button));
    const banner = ctx.addDom(el('div', 'l10-fake'));
    const place = () => setTransform(btn, `translate(${px(b.x - BR)}px, ${px(b.y - BR)}px)`);
    place();

    // fake banners: [phase, seconds after phase start, duration, text index]
    const fakes: [Phase, number, number, number][] = [
      [0, 1.6, 1.1, 0],
      [0, 3.8, 1.2, 1],
      [1, 1.4, 1.0, 2],
      [2, 0.8, 1.2, 3],
      [2, 2.4, 1.0, 4],
    ];
    const pt = () => ctx.time - phaseStart;
    const activeFake = () => fakes.find(([ph, at, dur]) => ph === phase && pt() >= at && pt() < at + dur);
    const remaining = () => ctx.timeLimit - ctx.time;
    const onButton = (x: number, y: number) => Math.hypot(x - b.x, y - b.y) < BR + 8;

    function next(p: Phase) {
      phase = p;
      phaseStart = ctx.time;
      flip = 0.5;
      audio.play('flip');
      audio.play('ding');
      haptics.fire('bump');
      fx.text(W / 2, H - 230, s.change, C.red, 24);
    }

    function closeness() {
      if (phase === 0) return (pt() / T.P1) * 0.3;
      if (phase === 1) return 0.3 + (taps / T.TAPS) * 0.3;
      return 0.6 + (hold / T.HOLD) * 0.4;
    }

    ctx.on('down', (p, target) => {
      const onBtn = target === btn || onButton(p.x, p.y);
      if (phase === 0) {
        audio.play('error');
        return ctx.lose({ tag: activeFake() ? 'mixed.fake' : 'patience.touched', closeness: closeness(), focus: p });
      }
      if (phase === 1 && onBtn) {
        taps++;
        audio.play('press', { pitch: 1 + taps * 0.1 });
        haptics.fire('tap');
        fx.burst(b.x, b.y, { count: 6, colors: [C.yellow, C.white], speed: 150, grav: 0, life: 0.3 });
        if (taps >= T.TAPS) next(2);
      }
    });

    return {
      update(dt) {
        flip = Math.max(0, flip - dt);
        if (ctx.over) return;
        if (phase === 0 && pt() >= T.P1) next(1);
        if (phase === 1) {
          // gentle drift: always reachable, never faster than a finger
          b = { x: W / 2 + Math.sin(pt() * 1.3) * T.DRIFT_X, y: H * 0.44 + Math.sin(pt() * 1.9) * T.DRIFT_Y };
          place();
          if (pt() > T.P2_MAX) {
            audio.play('error');
            return ctx.lose({ tag: 'mixed.slow', closeness: closeness(), focus: b });
          }
        }
        if (phase === 2) {
          if (input.down && onButton(input.x, input.y)) {
            hold += dt;
            if (Math.floor(hold * 4) !== Math.floor((hold - dt) * 4)) haptics.fire('tap');
            if (hold >= T.HOLD) return ctx.win(b);
          } else if (hold > 0) {
            hold = 0; // must be continuous
            audio.play('error', { vol: 0.5 });
          }
          if (remaining() < T.FINAL_AT) {
            fx.shake(2.5, 0.1);
            tickT -= dt;
            if (tickT <= 0) {
              tickT = 1;
              audio.play('tick', { pitch: 1.3 });
            }
          }
        }
        const f = activeFake();
        setText(banner, f ? s.fakes[f[3]] : '');
        banner.classList.toggle('on', !!f);
        btn.classList.toggle('held', phase === 2 && hold > 0);
      },

      render(g) {
        const t = ctx.time;
        g.fillStyle = phase === 2 && remaining() < T.FINAL_AT ? '#ffe1dc' : '#f3ecff';
        g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(123,92,255,0.08)';
        for (let i = 0; i < 8; i++) {
          g.beginPath();
          g.arc(W / 2, H * 0.44, 60 + i * 40 + ((t * 30) % 40), 0, Math.PI * 2);
          g.fill();
        }

        // hold ring / tap counter around the button
        g.lineWidth = 8;
        g.strokeStyle = C.green;
        if (phase === 2 && hold > 0) {
          g.beginPath();
          g.arc(b.x, b.y, BR + 14, -Math.PI / 2, -Math.PI / 2 + (hold / T.HOLD) * Math.PI * 2);
          g.stroke();
        }
        if (phase === 1) {
          for (let i = 0; i < T.TAPS; i++) {
            g.fillStyle = i < taps ? C.green : 'rgba(45,34,53,0.2)';
            g.beginPath();
            g.arc(W / 2 - 48 + i * 24, H * 0.44 + 140, 8, 0, Math.PI * 2);
            g.fill();
          }
        }

        // the kid and THE sign (the only truth)
        const mood: Mood = ctx.over ? 'happy' : phase === 2 ? (hold > 0 ? 'focus' : 'nervous') : 'smug';
        drawBoy(g, W / 2, H - 92, 0.7, mood, { t });
        const sw = 230;
        const sy = H - 196;
        g.save();
        g.translate(W / 2, sy);
        g.scale(Math.max(0.05, Math.abs(Math.cos(flip * Math.PI * 2))), 1);
        g.fillStyle = C.white;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, -sw / 2, -30, sw, 60, 12);
        g.fill();
        g.stroke();
        text(g, s.signs[phase], 0, 1, 22, phase === 0 ? C.red : C.ink);
        g.restore();
        g.fillStyle = '#8a6a4a';
        g.fillRect(W / 2 - 3, sy + 30, 6, 40);
        // phase timer for phase 1 / 2
        if (phase === 0) text(g, `${Math.ceil(T.P1 - pt())}`, W / 2 + sw / 2 - 18, sy - 40, 18, C.purple);
        if (phase === 1) text(g, `${Math.max(0, Math.ceil(T.P2_MAX - pt()))}s`, W / 2 + sw / 2 - 18, sy - 40, 18, C.purple);
      },

      timeoutReason() {
        return { tag: phase === 2 ? 'mixed.hold' : 'time.out', closeness: closeness(), focus: b };
      },
    };
  },
});
