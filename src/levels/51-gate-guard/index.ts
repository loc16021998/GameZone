/**
 * LEVEL 51 — MINI-BOSS "Bác Bảo Vệ Gác Cổng" (30 s)  · mixed · 3 phases  · extra pack 2 (6/6)
 *
 * Getting home past the gate guard. Three trials in a row, each with its own budget; every phase change is
 * announced by a "PHA n/3" banner + a flashing border (taps during the banner are ignored: never misread).
 *
 *   P1 "Mật Khẩu Màu" (9 s)   The word ĐỎ / XANH / VÀNG is printed in a DIFFERENT ink colour and changes on a
 *                              beat. Tap the swatch that matches the WORD (not the ink). 3 right answers.
 *                              Wrong swatch → lose.
 *   P2 "Ký Sổ Ra Vào" (9 s)   HOLD "KÝ SỔ" for 2.4 s (letting go starts it over, no loss). At 75 % the guard
 *                              shouts "Ê! Đứng lại!" and a big "XIN LỖI BÁC 🙇" button pops up: touching it → lose.
 *   P3 "Chạy Qua Cổng" (12 s) The barrier goes up and down on a rhythm. Tap "CHẠY!" only while it is FULLY up
 *                              (green light). 2 runs. After the 1st run the rhythm turns: the barrier rises halfway
 *                              and drops back (a fake-out) before really opening. Running into it → lose.
 *
 * Fair-rage tuning (phone, one hand):
 *   - the banner (1.1 s) also shows the phase's ONE rule; budgets only start after it; taps meanwhile are ignored
 *   - GRACE 0.15 s: a tap that lands just as the P1 word changes counts for the word you saw; a tap just as the P3
 *     barrier starts dropping still counts as "up" (no un-reactable millisecond flips)
 *   - LOCK 0.2 s after a right answer / a run: a double-tap can't hit the next word / the falling barrier
 *   - swatches 92 px, 22 px apart, 6 px slop each (a 10 px dead zone between two answers); every button lives in
 *     the lower half (thumb zone); the P2 bait sits ≥ 90 px above the hold button
 *
 * Near miss: any loss in phase 3 (≥ 0.92), the P2 bait once the signature passed 75 %. The level then shows a
 * short "😱 Sát nút!" line (how little was left) and focuses the zoom on what beat you (the barrier tip / the bait).
 * Tags: guard.p1.wrong · guard.p2.bait · guard.p3.bonk · guard.pN.late (multi_phase_boss excuses).
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  phases: [string, string, string];
  /** the ONE rule of each phase, shown on its banner */
  rules: [string, string, string];
  phaseTag: string;
  words: [string, string, string];
  byWord: string;
  sign: string;
  shout: string;
  sorry: string;
  run: string;
  wrong: string;
  bonk: string;
  /** near-miss line: {n} = what was left */
  soClose: string;
  soCloseSign: string;
}

const TUNE = {
  B1: 9, // phase budgets (s)
  B2: 9,
  B3: 12,
  FLASH: 1.1, // phase banner with its rule (inputs ignored, the budget waits)
  GRACE: 0.15, // s: a tap right at a change still counts for what you saw (P1 word, P3 barrier)
  LOCK: 0.2, // s: taps ignored right after a right answer / a run (no double-tap accidents)
  SW_SIZE: 92, // P1 swatch size (px)
  SW_GAP: 22, // P1 gap between swatches (px)
  SLOP: 6, // px of extra touch area around every button (≤ half the gap: no overlap)
  ANSWERS: 3, // P1 right answers needed
  WORD_T: 1.8, // P1: the word changes every… (s)
  SIGN: 2.4, // P2: hold time
  SHOUT_AT: 0.75, // P2: the bait pops at this progress
  RUNS: 2, // P3 crossings
  UP_T: 1.0, // P3: barrier fully up (s)
  DOWN_T: 1.1, // P3: barrier down (s)
  MOVE_T: 0.35, // P3: barrier going up / down (s)
  FAKE_T: 0.5, // P3 (after the 1st run): the half-way fake-out (s)
};

const PHASE_COLORS = [C.purple, C.blue, C.red];
const SW = [C.red, C.blue, C.yellow]; // swatches: ĐỎ, XANH, VÀNG

type Arm = 'down' | 'rising' | 'up' | 'falling' | 'fake';

export default defineLevel<S, typeof TUNE>({
  id: '51-gate-guard',
  mechanic: 'mixed',
  tune: TUNE,
  timeLimit: 30,
  strings: {
    vi: {
      title: 'MINI-BOSS: Bác Bảo Vệ Gác Cổng',
      instruction: '3 pha để về nhà. Mỗi pha một luật, đọc kỹ từng pha!',
      hints: [
        'Pha 1 bấm theo CHỮ, đừng theo màu mực. Pha 2 thì nhả tay chỉ phải ký lại thôi.',
        'Pha 2: tiếng "Ê! Đứng lại!" với nút "Xin lỗi bác" là để dọa thôi, cứ giữ tiếp.',
        'Pha 3: barie phải dựng HẲN lên, đèn xanh mới chạy. Lần 2 nó hay lên lưng chừng rồi sập.',
      ],
      phases: ['Mật Khẩu Màu', 'Ký Sổ Ra Vào', 'Chạy Qua Cổng'],
      rules: ['Bấm theo CHỮ, không theo màu', 'Giữ để ký, đừng xin lỗi', 'Chỉ chạy khi đèn XANH'],
      phaseTag: 'PHA {n}/3',
      words: ['ĐỎ', 'XANH', 'VÀNG'],
      byWord: 'Bấm theo CHỮ, không theo màu!',
      sign: 'GIỮ ĐỂ KÝ SỔ',
      shout: 'Ê! Đứng lại!',
      sorry: 'XIN LỖI BÁC 🙇',
      run: 'CHẠY!',
      wrong: 'SAI MẬT KHẨU!',
      bonk: 'CỘP! Barie chưa mở!',
      soClose: '😱 Sát nút! Còn {n} lần chạy là về nhà',
      soCloseSign: '😱 Sát nút! Ký sắp xong rồi',
    },
    en: {
      title: 'MINI-BOSS: The Gate Guard',
      instruction: '3 phases to get home. Each has its own rule: read every phase!',
      hints: [
        'Phase 1: tap by the WORD, not the ink colour. Phase 2: letting go only means signing again.',
        'Phase 2: the "Hey! Stop!" and the "Sorry sir" button are just scare tactics. Keep holding.',
        'Phase 3: the barrier must be FULLY up, green light, before you run. The 2nd time it fakes half-way.',
      ],
      phases: ['Colour Password', 'Sign the Logbook', 'Run the Gate'],
      rules: ['Tap by the WORD, not the colour', 'Hold to sign, don\'t apologise', 'Only run on GREEN'],
      phaseTag: 'PHASE {n}/3',
      words: ['RED', 'BLUE', 'YELLOW'],
      byWord: 'Tap by the WORD, not the colour!',
      sign: 'HOLD TO SIGN',
      shout: 'Hey! Stop right there!',
      sorry: 'SORRY SIR 🙇',
      run: 'RUN!',
      wrong: 'WRONG PASSWORD!',
      bonk: 'BONK! Not open yet!',
      soClose: '😱 So close! {n} more run and you\'re home',
      soCloseSign: '😱 So close! The signature was almost done',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const budgets = [T.B1, T.B2, T.B3];
    let phase = 0;
    let phaseT = 0;
    let flash = T.FLASH; // the first banner too
    let done = false;
    // P1
    // centred row (the old one used the centre as the left edge: the 3rd swatch ran 12 px off the screen)
    const swatch = (i: number) => ({ x: W / 2 + (i - 1) * (T.SW_SIZE + T.SW_GAP) - T.SW_SIZE / 2, y: H * 0.72, w: T.SW_SIZE, h: T.SW_SIZE });
    let word = 0;
    let ink = 1;
    let wordT = 0;
    let prevWord = -1; // the word shown just before the last beat change (−1 = none: after a right answer)
    let lock = 0;
    let answers = 0;
    const newWord = (onBeat = false) => {
      prevWord = onBeat ? word : -1;
      const w = Math.floor(Math.random() * 3);
      let k = Math.floor(Math.random() * 2);
      if (k >= w) k++;
      word = w;
      ink = k; // never the same colour as the word
      wordT = 0;
    };
    newWord();
    // P2
    const signB = { x: W / 2 - 110, y: H * 0.74, w: 220, h: 84 };
    const sorryB = { x: W / 2 - 100, y: H * 0.46, w: 200, h: 56 };
    let holdId: number | null = null;
    let sign = 0;
    let shouted = false;
    // P3
    const runB = { x: W / 2 - 110, y: H * 0.78, w: 220, h: 80 };
    let arm: Arm = 'down';
    let armT = 0;
    let lift = 0; // 0 down … 1 up
    let runs = 0;
    const inR = (p: Vec, r: { x: number; y: number; w: number; h: number }, slop = T.SLOP) =>
      p.x >= r.x - slop && p.x <= r.x + r.w + slop && p.y >= r.y - slop && p.y <= r.y + r.h + slop;
    const center = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    /** how close to getting home: phase 3 = always a near miss; phase 2 past the shout = near; else partial */
    const closeness = () => {
      if (phase >= 2) return 0.93;
      if (phase === 1) return sign >= T.SHOUT_AT ? Math.max(0.88, sign) : 0.33 + 0.3 * sign;
      return 0.1 + (0.2 * answers) / Math.max(1, T.ANSWERS);
    };
    const lose = (tag: string, msg: string, at: Vec) => {
      done = true;
      const c = closeness();
      fx.text(W / 2, H * 0.4, msg, C.red, 20);
      // a near miss says how little was left, in one short line (the engine adds the slow-mo + "SUÝT!!!")
      if (c >= 0.85) fx.text(W / 2, H * 0.4 + 30, phase >= 2 ? s.soClose.replace('{n}', String(Math.max(1, T.RUNS - runs))) : s.soCloseSign, C.purple, 15);
      ctx.lose({ tag, closeness: c, focus: at });
    };
    const next = () => {
      phase++;
      phaseT = 0;
      flash = T.FLASH;
      // a clean slate for the new phase: no held finger, no lock, the barrier down, no word grace
      holdId = null;
      lock = 0;
      prevWord = -1;
      arm = 'down';
      armT = 0;
      lift = 0;
      audio.play('ding');
      haptics.fire('tap');
      if (phase >= 3) {
        done = true;
        ctx.win({ x: W / 2, y: H * 0.4 });
      }
    };

    ctx.onTouch('down', (p, id) => {
      if (done || ctx.over || flash > 0 || lock > 0) return; // the banner / right after a success: taps ignored
      if (phase === 0) {
        for (let i = 0; i < 3; i++) {
          if (!inR(p, swatch(i))) continue;
          // the word you saw: the current one, or the one that changed under your finger a moment ago
          if (i === word || (i === prevWord && wordT < T.GRACE)) {
            answers++;
            lock = T.LOCK;
            audio.play('pop');
            if (answers >= T.ANSWERS) next();
            else newWord();
          } else {
            ctx.cue('reverse_trap');
            lose('guard.p1.wrong', s.wrong, center(swatch(i)));
          }
          return;
        }
      } else if (phase === 1) {
        if (shouted && inR(p, sorryB)) {
          ctx.cue('reverse_trap');
          return lose('guard.p2.bait', s.shout, center(sorryB));
        }
        if (holdId === null && inR(p, signB)) holdId = id;
      } else if (phase === 2) {
        if (!inR(p, runB)) return;
        // fully up, or it only just started to drop (GRACE): a run
        if (arm === 'up' || (arm === 'falling' && armT < T.GRACE)) {
          runs++;
          lock = T.LOCK;
          audio.play('whoosh');
          if (runs >= T.RUNS) next();
          else {
            arm = 'falling';
            armT = 0;
            audio.play('shout', { vol: 0.5 }); // the guard's whistle: the rhythm changes now
          }
        } else {
          ctx.cue('physics_wobble');
          audio.play('crash', { vol: 0.6 });
          // the zoom goes to the barrier tip: that's what beat you
          lose('guard.p3.bonk', s.bonk, { x: 60 + Math.cos(-lift * (Math.PI / 2.2)) * 200, y: H * 0.6 + Math.sin(-lift * (Math.PI / 2.2)) * 200 });
        }
      }
    });
    ctx.onTouch('up', (_p, id) => {
      if (id !== holdId) return;
      holdId = null;
      if (phase === 1 && !done && sign < 1) sign = 0; // let go: sign again (never a loss)
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (flash > 0) {
          flash = Math.max(0, flash - dt);
          return; // the banner does not eat the phase budget
        }
        phaseT += dt;
        if (lock > 0) lock = Math.max(0, lock - dt);
        if (phaseT >= budgets[phase]) {
          const tag = ['guard.p1.late', 'guard.p2.late', 'guard.p3.late'][phase];
          return lose(tag, '⏰', { x: W / 2, y: H * 0.5 });
        }
        if (phase === 0) {
          wordT += dt;
          if (wordT >= T.WORD_T) {
            newWord(true);
            audio.play('tick', { vol: 0.4 });
          }
        } else if (phase === 1) {
          if (holdId !== null) sign = Math.min(1, sign + dt / T.SIGN);
          if (!shouted && sign >= T.SHOUT_AT) {
            shouted = true;
            audio.play('shout');
          }
          if (sign >= 1) next();
        } else if (phase === 2) {
          armT += dt;
          const fakeOut = runs >= 1; // after the 1st run the barrier fakes half-way first
          switch (arm) {
            case 'down':
              lift = 0;
              if (armT >= T.DOWN_T) {
                arm = fakeOut ? 'fake' : 'rising';
                armT = 0;
              }
              break;
            case 'fake': {
              // up to half, then back down
              const k = armT / T.FAKE_T;
              lift = 0.5 * Math.sin(Math.PI * clamp(k, 0, 1));
              if (k >= 1) {
                arm = 'rising';
                armT = 0;
              }
              break;
            }
            case 'rising':
              lift = clamp(armT / T.MOVE_T, 0, 1);
              if (armT >= T.MOVE_T) {
                arm = 'up';
                armT = 0;
                audio.play('ding', { vol: 0.5 });
              }
              break;
            case 'up':
              lift = 1;
              if (armT >= T.UP_T) {
                arm = 'falling';
                armT = 0;
              }
              break;
            case 'falling':
              lift = 1 - clamp(armT / T.MOVE_T, 0, 1);
              if (armT >= T.MOVE_T) {
                arm = 'down';
                armT = 0;
              }
              break;
          }
        }
      },
      render(g) {
        const col = PHASE_COLORS[Math.min(phase, 2)];
        g.fillStyle = '#f7f1e6';
        g.fillRect(0, 0, W, H);
        // phase strip + budget
        const left = Math.max(0, budgets[Math.min(phase, 2)] - phaseT);
        g.fillStyle = col;
        rr(g, 16, H * 0.1, W - 32, 34, 12);
        g.fill();
        text(g, `${s.phaseTag.replace('{n}', String(Math.min(phase, 2) + 1))} · ${s.phases[Math.min(phase, 2)]} · ${Math.ceil(left)}s`, W / 2, H * 0.1 + 17, 14, C.white);
        // the guard
        drawAdult(g, W - 70, H * 0.36, 0.5, { eyes: shouted && phase === 1 ? 'grumpy' : 'open', hair: 'gray', mustache: true, shirt: '#3d4f6e', mouth: shouted && phase === 1 ? 'open' : 'flat' });
        if (phase === 0) {
          text(g, s.byWord, W / 2, H * 0.24, 15, C.ink);
          text(g, s.words[word], W / 2 - 30, H * 0.42, 54, SW[ink], { stroke: C.ink, strokeWidth: 5 });
          for (let i = 0; i < 3; i++) {
            const r = swatch(i);
            g.fillStyle = SW[i];
            g.strokeStyle = C.ink;
            g.lineWidth = 4;
            rr(g, r.x, r.y, r.w, r.h, 20);
            g.fill();
            g.stroke();
          }
          text(g, `${answers}/${T.ANSWERS}`, W / 2, H * 0.66, 16, C.ink);
        } else if (phase === 1) {
          g.fillStyle = 'rgba(45,34,53,0.12)';
          rr(g, 40, H * 0.64, W - 80, 16, 8);
          g.fill();
          g.fillStyle = C.teal;
          rr(g, 40, H * 0.64, (W - 80) * sign, 16, 8);
          g.fill();
          g.fillStyle = holdId !== null ? '#2f9e8e' : C.teal;
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, signB.x, signB.y, signB.w, signB.h, 24);
          g.fill();
          g.stroke();
          text(g, s.sign, W / 2, signB.y + signB.h / 2 + 1, 20, C.white, { stroke: C.ink, strokeWidth: 4 });
          if (shouted) {
            text(g, s.shout, W / 2, H * 0.44, 22, C.red, { stroke: C.white, strokeWidth: 5 });
            g.fillStyle = C.red;
            rr(g, sorryB.x, sorryB.y, sorryB.w, sorryB.h, 16);
            g.fill();
            g.stroke();
            text(g, s.sorry, W / 2, sorryB.y + sorryB.h / 2 + 1, 18, C.white, { stroke: C.ink, strokeWidth: 3 });
          }
        } else {
          // the barrier: a pivot on the left, the arm rotates up
          const px = 60;
          const py = H * 0.6;
          const ang = -lift * (Math.PI / 2.2);
          g.strokeStyle = C.ink;
          g.lineWidth = 14;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px + Math.cos(ang) * 230, py + Math.sin(ang) * 230);
          g.stroke();
          g.strokeStyle = C.red;
          g.lineWidth = 8;
          g.stroke();
          g.fillStyle = arm === 'up' ? C.green : C.red;
          g.beginPath();
          g.arc(px, py - 40, 12, 0, Math.PI * 2);
          g.fill();
          g.lineWidth = 3;
          g.strokeStyle = C.ink;
          g.stroke();
          text(g, `${runs}/${T.RUNS}`, W / 2, H * 0.68, 16, C.ink);
          g.fillStyle = arm === 'up' ? C.green : C.teal;
          g.lineWidth = 4;
          rr(g, runB.x, runB.y, runB.w, runB.h, 24);
          g.fill();
          g.stroke();
          text(g, s.run, W / 2, runB.y + runB.h / 2 + 1, 26, C.white, { stroke: C.ink, strokeWidth: 4 });
        }
        // phase banner + flashing border
        // not while the engine's instruction card is up (ctx.time = 0): the phase banner then shows in full, uncovered
        if (flash > 0 && phase < 3 && ctx.time > 0) {
          g.strokeStyle = col;
          g.lineWidth = Math.sin(ctx.time * 30) > 0 ? 12 : 4;
          g.strokeRect(4, 4, W - 8, H - 8);
          g.fillStyle = 'rgba(45,34,53,0.85)';
          rr(g, 30, H * 0.3, W - 60, 118, 18);
          g.fill();
          text(g, s.phaseTag.replace('{n}', String(phase + 1)), W / 2, H * 0.3 + 28, 18, C.yellow);
          text(g, s.phases[phase], W / 2, H * 0.3 + 60, 24, C.white);
          text(g, s.rules[phase], W / 2, H * 0.3 + 92, 15, C.yellow);
        }
        const mood: Mood = ctx.over && done && phase < 3 ? 'cry' : phase >= 3 ? 'happy' : phase === 2 ? 'focus' : 'nervous';
        drawBoy(g, 50, H * 0.92, 0.32, mood);
      },
      timeoutReason() {
        return { tag: ['guard.p1.late', 'guard.p2.late', 'guard.p3.late'][Math.min(phase, 2)], closeness: closeness() };
      },
      debug: () => {
        const sw = (i: number) => center(swatch(i));
        return {
          phase,
          // never rounds a still-showing banner down to 0 (taps are ignored until it is really gone)
          flash: flash > 0 ? Math.max(0.01, +flash.toFixed(2)) : 0,
          phaseT: +phaseT.toFixed(2),
          word,
          prevWord,
          wordT: +wordT.toFixed(3),
          lock: lock > 0 ? Math.max(0.001, +lock.toFixed(3)) : 0, // never rounds an active lock down to 0
          ink,
          answers,
          sign: +sign.toFixed(3),
          shouted,
          arm,
          armT: +armT.toFixed(3),
          lift: +lift.toFixed(2),
          runs,
          s0: `${sw(0).x},${Math.round(sw(0).y)}`,
          s1: `${sw(1).x},${Math.round(sw(1).y)}`,
          s2: `${sw(2).x},${Math.round(sw(2).y)}`,
          swSize: T.SW_SIZE,
          swGap: T.SW_GAP,
          swLeft: Math.round(swatch(0).x),
          swRight: Math.round(swatch(2).x + T.SW_SIZE),
          signTop: Math.round(signB.y),
          sorryBottom: Math.round(sorryB.y + sorryB.h),
          H: Math.round(H),
          signX: W / 2,
          signY: Math.round(signB.y + signB.h / 2),
          sorryX: W / 2,
          sorryY: Math.round(sorryB.y + sorryB.h / 2),
          runX: W / 2,
          runY: Math.round(runB.y + runB.h / 2),
        };
      },
    };
  },
});
