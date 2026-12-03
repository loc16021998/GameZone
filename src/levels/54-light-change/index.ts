/**
 * LEVEL 54 — "Đèn Giao Thông Đổi Ý" (18 s)  · timing  · content update v1.2 (2/4)
 *
 * Two intersections on the way to school. Tap "ĐI!" only while the pedestrian light is GREEN with the walking man 🚶.
 * The red light counts down (3… 2… 1…); green lasts 1.2 s, then red again (a new countdown: just wait).
 *
 * The trick (one): from the 2nd red light on, the light "changes its mind": it FLICKERS green for 0.35 s while the
 * countdown still shows a number > 0. A flicker has no 🚶 and the countdown stays red. Tapping then → lose.
 * Honking cars ("BÍP BÍP! Đi đi!") add pressure but never change anything.
 *
 * Fair: the countdown is always visible and only real green comes at 0; the "ĐI!" button itself turns green only on
 * real green; GRACE 0.12 s: a tap just as green ends still crosses; LOCK 0.3 s after crossing (no double-tap into red).
 * Near miss: tapping red less than 0.45 s before green, or falling for the flicker at the LAST intersection.
 * Tags: light.red · light.fake (a "fooled" bait) · light.slow
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  go: string;
  wait: string;
  honk: string;
  crossing: string;
  ranRed: string;
  fooled: string;
  crossed: string;
  soClose: string;
}

const TUNE = {
  ROUNDS: 2, // intersections
  RED_1: 2.6, // s of red at the first light
  RED_N: 2.2, // s of red afterwards
  GREEN_T: 1.2, // s of green
  FAKE_AT: 1.1, // s left on the countdown when the fake flicker starts (2nd red on)
  FAKE_T: 0.35, // s the flicker lasts
  GRACE: 0.12, // s after green ends: a tap still crosses
  LOCK: 0.3, // s taps are ignored after crossing
  NEAR_EARLY: 0.45, // s before green: a red tap that close is a near miss
};

type Light = 'red' | 'green';

export default defineLevel<S, typeof TUNE>({
  id: '54-light-change',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 18,
  strings: {
    vi: {
      title: 'Đèn Giao Thông Đổi Ý',
      instruction: 'Qua 2 ngã tư. Chỉ bấm ĐI! khi đèn xanh có 🚶!',
      hints: [
        'Đèn này hay đổi ý lắm. Đừng tin nó ngay lần đầu.',
        'Xanh thật thì có hình người đi bộ 🚶. Xanh không có người là đèn đang trêu bạn.',
        'Nhìn số đếm ngược: về 0 mới là xanh thật. Còn số mà nháy xanh là giả.',
      ],
      go: 'ĐI! 🚶',
      wait: 'ĐỢI…',
      honk: 'BÍP BÍP! Đi đi!',
      crossing: 'Ngã tư {n}/{t}',
      ranRed: 'VƯỢT ĐÈN ĐỎ! 🚨',
      fooled: 'Đèn đổi ý rồi! 🚨',
      crossed: 'Qua rồi! ✅',
      soClose: '😱 Sớm có {n} giây!',
    },
    en: {
      title: 'The Indecisive Traffic Light',
      instruction: 'Cross 2 intersections. Tap GO only on green with the 🚶!',
      hints: [
        'This light changes its mind a lot. Don\'t trust it right away.',
        'Real green has the walking man 🚶. Green with no man is the light teasing you.',
        'Watch the countdown: real green only at 0. A green flash while a number is up is fake.',
      ],
      go: 'GO! 🚶',
      wait: 'WAIT…',
      honk: 'HONK HONK! Go go!',
      crossing: 'Crossing {n}/{t}',
      ranRed: 'RAN A RED LIGHT! 🚨',
      fooled: 'The light changed its mind! 🚨',
      crossed: 'Across! ✅',
      soClose: '😱 Only {n} s too early!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    let light: Light = 'red';
    let cd = T.RED_1; // red: seconds to green
    let greenT = 0; // green: seconds of green left
    let sinceGreen = 99; // s since the last green ended
    let reds = 0; // red phases so far (the 1st one has no flicker)
    let fakeT = 0; // > 0: the flicker is showing
    let fakeDone = false; // this red already flickered
    let lock = 0;
    let rounds = 0;
    let honkT = 0.9;
    let done = false;
    type Box = { x: number; y: number; w: number; h: number };
    const goB: Box = { x: W / 2 - 120, y: H * 0.8, w: 240, h: 76 };
    const inR = (p: Vec, r: Box) => p.x >= r.x - 6 && p.x <= r.x + r.w + 6 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6;
    const lightC = { x: W / 2, y: H * 0.36 };
    const isGreen = () => light === 'green';
    const closeness = (fake: boolean) => {
      if (fake) return rounds >= T.ROUNDS - 1 ? 0.9 : 0.55;
      if (light === 'red' && cd <= T.NEAR_EARLY) return 0.9;
      return 0.25 + (0.3 * rounds) / T.ROUNDS;
    };
    const newRed = () => {
      light = 'red';
      reds++;
      cd = T.RED_N;
      fakeT = 0;
      fakeDone = false;
    };
    const lose = (tag: string, msg: string, at: Vec, fake: boolean) => {
      done = true;
      const c = closeness(fake);
      fx.text(W / 2, H * 0.58, msg, C.red, 20);
      if (c >= 0.85 && !fake) fx.text(W / 2, H * 0.58 + 28, s.soClose.replace('{n}', cd.toFixed(1)), C.purple, 15);
      ctx.lose({ tag, closeness: c, focus: at });
    };

    ctx.on('down', (p) => {
      if (done || ctx.over || lock > 0 || !inR(p, goB)) return;
      if (isGreen() || sinceGreen <= T.GRACE) {
        rounds++;
        lock = T.LOCK;
        audio.play('whoosh');
        haptics.fire('tap');
        fx.text(W / 2, H * 0.58, s.crossed, C.green, 18);
        if (rounds >= T.ROUNDS) {
          done = true;
          return ctx.win({ x: W / 2, y: H * 0.6 });
        }
        // the next intersection: red again (this one may flicker)
        sinceGreen = 99;
        greenT = 0;
        return newRed();
      }
      if (fakeT > 0) {
        ctx.cue('reverse_trap');
        return lose('light.fake', s.fooled, lightC, true);
      }
      audio.play('alarm', { vol: 0.5 });
      lose('light.red', s.ranRed, lightC, false);
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (lock > 0) lock = Math.max(0, lock - dt);
        sinceGreen += dt;
        honkT -= dt;
        if (honkT <= 0) {
          honkT = 1.6 + Math.random() * 0.8;
          if (light === 'red') {
            audio.play('beep', { vol: 0.35 });
            fx.text(70 + Math.random() * 60, H * 0.62, s.honk, C.ink, 13);
          }
        }
        if (light === 'red') {
          cd -= dt;
          if (fakeT > 0) {
            fakeT += dt;
            if (fakeT >= T.FAKE_T) fakeT = 0;
          } else if (!fakeDone && reds >= 1 && cd <= T.FAKE_AT) {
            fakeDone = true;
            fakeT = 0.0001;
            audio.play('ding', { vol: 0.4 });
          }
          if (cd <= 0) {
            light = 'green';
            greenT = T.GREEN_T;
            fakeT = 0;
            audio.play('ding');
          }
        } else {
          greenT -= dt;
          if (greenT <= 0) {
            sinceGreen = 0;
            newRed();
          }
        }
      },
      render(g) {
        g.fillStyle = '#e9eef2';
        g.fillRect(0, 0, W, H);
        // the road + zebra crossing
        g.fillStyle = '#5b5f6b';
        g.fillRect(0, H * 0.6, W, H * 0.14);
        g.fillStyle = '#ffffff';
        for (let x = 14; x < W; x += 40) g.fillRect(x, H * 0.62, 22, H * 0.1);
        text(g, s.crossing.replace('{n}', String(Math.min(rounds + 1, T.ROUNDS))).replace('{t}', String(T.ROUNDS)), W / 2, H * 0.16, 16, C.ink);
        // the pedestrian light: red top, green bottom, the countdown under it
        const green = isGreen() || fakeT > 0;
        g.fillStyle = '#2d2235';
        rr(g, lightC.x - 46, lightC.y - 92, 92, 170, 18);
        g.fill();
        g.fillStyle = light === 'red' && fakeT === 0 ? C.red : '#5a2a2a';
        g.beginPath();
        g.arc(lightC.x, lightC.y - 50, 30, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = green ? C.green : '#24452c';
        g.beginPath();
        g.arc(lightC.x, lightC.y + 22, 30, 0, Math.PI * 2);
        g.fill();
        if (isGreen()) text(g, '🚶', lightC.x, lightC.y + 24, 30, C.white); // only the real green walks
        text(g, isGreen() ? '0' : String(Math.max(1, Math.ceil(cd))), lightC.x, lightC.y + 106, 34, isGreen() ? C.green : C.red, { stroke: C.ink, strokeWidth: 4 });
        // the button
        g.fillStyle = isGreen() ? C.green : '#b9b3bf';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, goB.x, goB.y, goB.w, goB.h, 26);
        g.fill();
        g.stroke();
        text(g, isGreen() ? s.go : s.wait, W / 2, goB.y + goB.h / 2 + 1, 24, C.white, { stroke: C.ink, strokeWidth: 4 });
        const mood: Mood = ctx.over && done ? (rounds >= T.ROUNDS ? 'happy' : 'cry') : isGreen() ? 'focus' : 'nervous';
        drawBoy(g, 30, H * 0.56, 0.28, mood);
      },
      timeoutReason() {
        return { tag: 'light.slow', closeness: 0.25 + (0.3 * rounds) / T.ROUNDS };
      },
      debug: () => ({
        light,
        cd: light === 'red' ? Math.max(0.001, +cd.toFixed(3)) : 0,
        greenT: light === 'green' ? Math.max(0.001, +greenT.toFixed(3)) : 0,
        sinceGreen: +Math.min(99, sinceGreen).toFixed(3),
        reds,
        fakeT: fakeT > 0 ? Math.max(0.001, +fakeT.toFixed(3)) : 0,
        fakeDone,
        lock: lock > 0 ? Math.max(0.001, +lock.toFixed(3)) : 0,
        rounds,
        goX: W / 2,
        goY: Math.round(goB.y + goB.h / 2),
        goTop: Math.round(goB.y),
        H: Math.round(H),
      }),
    };
  },
});
