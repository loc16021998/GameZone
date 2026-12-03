/**
 * LEVEL 38 — BOSS "Bài Kiểm Tra Tổng Hợp Không Báo Trước" (20 s)  · mixed · 4 phases
 *
 * Four mini-trials in a row, each with its own 5 s budget (the total can never exceed 20 s).
 * Finishing a phase early starts the next one at once; every change of rules is announced by a
 * flashing border + a "PHA n/4" banner.
 *
 *   P1 "Cánh Cửa Đảo Chiều"   The sign "KÉO (PULL)" is honest, but the handle is a lever: SWIPE
 *                              SIDEWAYS (→). Pulling straight / pushing / swiping ← jams it
 *                              (inputs frozen 0.6 s); the 2nd wrong swipe = lose.
 *   P2 "Nút Đóng & Độ Trễ"     A warning popup. Its [X] flips into a "+" every 0.6 s: tap it while
 *                              it's an X (the "+" opens more = lose), or use the small "skip" line.
 *                              The big [ĐỒNG Ý] = "+3 s of lecture" eaten from the phase budget.
 *   P3 "Ánh Mắt Xuyên Tường"   REVERSED: walk (hold) while the supervisor's eyes are OPEN; when they
 *                              CLOSE he is listening — moving then = caught. Freezing > 2.5 s = sneeze.
 *   P4 "Nút Chốt 99.9%"        "NỘP BÀI VỀ ĐÍCH" loads to 99 %, turns into "HỦY NỘP BÀI" for 0.8 s,
 *                              then settles back to "NỘP BÀI": tap it only once it's stable.
 *
 * Near miss: any loss in phase 4 (closeness ≥ 0.9), or < 1.5 s left (effects.nearMiss.almostSeconds).
 *
 * Touch edge cases: a jam / the lecture freeze inputs (taps then are ignored, never misread); a phase
 * change never consumes the finger that caused it (P2 → P3: that finger may keep walking); taps on
 * the P4 button while it is still loading do nothing.
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rand, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  phases: [string, string, string, string];
  phaseTag: string;
  pull: string;
  jam: string;
  warning: string;
  clauses: string;
  agree: string;
  skip: string;
  lecture: string;
  eyesOpen: string;
  eyesShut: string;
  achoo: string;
  submit: string;
  cancel: string;
  saving: string;
  passed: string;
}

const TUNE = {
  BUDGET: 5, // seconds per phase
  FLASH: 0.45, // phase-change banner
  // P1
  SWIPE: 90, // sideways swipe needed
  WRONG_MIN: 40, // any other swipe this long = wrong way
  JAM: 0.6,
  // P2
  FLIP: 0.6, // [X] ↔ [+] every FLIP seconds
  X_R: 30,
  AGREE_PENALTY: 3, // "+3 s of lecture"
  AGREE_LOCK: 0.8,
  // P3
  WALK: 2, // seconds of walking needed
  OPEN_MIN: 1.3,
  OPEN_MAX: 1.7,
  DROOP: 0.35, // eyelids drooping = about to close
  SHUT_MIN: 0.9,
  SHUT_MAX: 1.2,
  GRACE: 0.15,
  SNEEZE: 2.5,
  // P4
  RUN: 2.2, // 0 → 99 %
  CANCEL: 0.8, // "HỦY NỘP BÀI" shown this long
};

type Eye = 'open' | 'droop' | 'shut';
const PHASE_COLORS = [C.teal, C.purple, C.blue, C.red];

export default defineLevel<S, typeof TUNE>({
  id: '38-boss-gauntlet',
  mechanic: 'mixed',
  tune: TUNE,
  timeLimit: 20,
  effects: { nearMiss: { almostSeconds: 1.5 } },
  strings: {
    vi: {
      title: 'BOSS: Bài Kiểm Tra Tổng Hợp Không Báo Trước',
      instruction: '4 pha, mỗi pha đổi luật. Đọc kỹ từng pha!',
      hints: [
        'Mỗi pha lừa một kiểu khác nhau: đừng mang thói quen pha trước sang pha sau.',
        'Pha 1: cái tay nắm là cần gạt, vuốt NGANG. Pha 2: chạm lúc nó còn là dấu X, hoặc dòng "bỏ qua".',
        'Pha 3: mắt MỞ thì đi, mắt NHẮM thì đứng im. Pha 4: đợi chữ "NỘP BÀI" quay lại hẳn rồi mới chạm.',
      ],
      phases: ['Cánh Cửa Đảo Chiều', 'Nút Đóng & Độ Trễ', 'Ánh Mắt Xuyên Tường', 'Nút Chốt 99.9%'],
      phaseTag: 'PHA {n}/4',
      pull: 'KÉO (PULL)',
      jam: 'KẸT!',
      warning: '⚠️ Thông báo quan trọng về bài kiểm tra',
      clauses: '§1.2.3 … 47 điều khoản …',
      agree: 'ĐỒNG Ý',
      skip: 'Bỏ qua, em đã hiểu ›',
      lecture: '+3s nghe giảng 😴',
      eyesOpen: 'mắt mở: đi!',
      eyesShut: 'mắt nhắm: đứng im!',
      achoo: 'HẮT XÌ!!!',
      submit: 'NỘP BÀI VỀ ĐÍCH',
      cancel: 'HỦY NỘP BÀI',
      saving: 'đang lưu…',
      passed: 'QUA BÀI KIỂM TRA! 🏆',
    },
    en: {
      title: 'BOSS: The Surprise Final Exam',
      instruction: '4 phases, each one changes the rules. Read every phase!',
      hints: [
        "Every phase tricks you differently: don't carry habits from one phase into the next.",
        'Phase 1: the handle is a lever, swipe SIDEWAYS. Phase 2: tap while it is still an X, or the "skip" line.',
        'Phase 3: eyes OPEN = walk, eyes SHUT = freeze. Phase 4: wait until "SUBMIT" is back for good, then tap.',
      ],
      phases: ['The Reversed Door', 'Close Button & Delay', 'Eyes Through the Wall', 'The 99.9% Button'],
      phaseTag: 'PHASE {n}/4',
      pull: 'PULL (KÉO)',
      jam: 'JAMMED!',
      warning: '⚠️ Important notice about the exam',
      clauses: '§1.2.3 … 47 more clauses …',
      agree: 'I AGREE',
      skip: 'Skip, I understand ›',
      lecture: '+3s of lecture 😴',
      eyesOpen: 'eyes open: go!',
      eyesShut: 'eyes shut: freeze!',
      achoo: 'ACHOO!!!',
      submit: 'SUBMIT THE EXAM',
      cancel: 'CANCEL SUBMISSION',
      saving: 'saving…',
      passed: 'EXAM PASSED! 🏆',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics, input } = ctx;
    let phase = 0; // 0..3 = P1..P4
    let phaseT = 0; // time used in this phase (incl. penalties)
    let flash = T.FLASH;
    let lock = 0; // inputs frozen (jam / lecture)
    let won = false;
    let wonT = 0;
    // P1
    const door = { x: W / 2 - 80, y: H * 0.2, w: 160, h: H * 0.46 };
    let swipe: Vec | null = null;
    let jams = 0;
    // P2
    const popup = { x: 24, y: H * 0.24, w: W - 48, h: H * 0.44 };
    const xBtn = { x: popup.x + popup.w - 28, y: popup.y + 28 };
    const agreeB = { x: popup.x + 30, y: popup.y + popup.h - 120, w: popup.w - 60, h: 60 };
    const skipB = { x: popup.x + 40, y: popup.y + popup.h - 46, w: popup.w - 80, h: 30 };
    let cycle = 0;
    let agreed = false;
    // P3
    let eye: Eye = 'open';
    let eyeT = rand(T.OPEN_MIN, T.OPEN_MAX);
    let shutFor = 0;
    let walked = 0;
    let idle = 0;
    // P4
    const btn = { x: W / 2 - 130, y: H * 0.7, w: 260, h: 84 };
    let prog = 0;
    let cancelT = -1; // ≥ 0 while the label says "HỦY NỘP BÀI"
    let settled = false;

    const xState = () => (cycle % (2 * T.FLIP) < T.FLIP ? 'x' : 'plus');
    const label = () => (cancelT >= 0 ? 'cancel' : settled ? 'stable' : 'running');
    const inR = (p: Vec, r: { x: number; y: number; w: number; h: number }, slop = 0) => p.x >= r.x - slop && p.x <= r.x + r.w + slop && p.y >= r.y - slop && p.y <= r.y + r.h + slop;
    const remaining = () => ctx.timeLimit - ctx.time;

    const advance = () => {
      if (phase === 3) {
        won = true;
        audio.play('clear');
        haptics.fire('win');
        fx.confetti(W / 2, H * 0.4);
        fx.text(W / 2, H * 0.3, s.passed, C.green, 22);
        return;
      }
      phase++;
      phaseT = 0;
      flash = T.FLASH;
      lock = 0;
      swipe = null;
      audio.play('whoosh');
      haptics.fire('bump');
    };
    const lose = (tag: string) => {
      // phase 4 or the last 1.5 s = so close; otherwise how far through the exam
      const inPhase = phase === 2 ? clamp(walked / T.WALK, 0, 1) : phase === 3 ? clamp(prog, 0, 1) : 0;
      const closeness = phase === 3 || remaining() < 1.5 ? Math.max(0.92, (3 + inPhase) / 4 * 0.95) : ((phase + inPhase) / 4) * 0.8;
      haptics.fire('fail');
      ctx.lose({ tag, closeness: clamp(closeness, 0, 0.97), focus: { x: W / 2, y: H * 0.45 } });
    };

    ctx.on('down', (p) => {
      if (won || lock > 0) return;
      if (phase === 0) {
        if (inR(p, door, 20)) swipe = { x: p.x, y: p.y };
      } else if (phase === 1) {
        if (Math.hypot(p.x - xBtn.x, p.y - xBtn.y) < T.X_R) {
          if (xState() === 'x') {
            audio.play('pop');
            return advance();
          }
          fx.text(W / 2, popup.y - 10, '+1 ⚠️', C.red, 22);
          ctx.cue('reverse_trap'); // phase 2: the "+" spawns another popup
          return lose('gauntlet.p2.plus');
        }
        if (inR(p, skipB, 6)) {
          audio.play('tick');
          return advance();
        }
        if (inR(p, agreeB)) {
          agreed = true;
          phaseT += T.AGREE_PENALTY;
          lock = T.AGREE_LOCK;
          audio.play('ahem');
          fx.text(W / 2, popup.y - 10, s.lecture, C.purple, 20);
          if (phaseT >= T.BUDGET) return lose('gauntlet.p2.agree');
        }
      } else if (phase === 3) {
        if (!inR(p, btn, 10)) return;
        const l = label();
        if (l === 'cancel') {
          audio.play('error');
          return lose('gauntlet.p4.cancel');
        }
        if (l === 'stable') {
          audio.play('ding');
          return advance();
        }
        fx.text(W / 2, btn.y - 20, s.saving, C.ink, 14); // still loading: ignored
      }
    });
    ctx.on('up', (p) => {
      if (phase !== 0 || !swipe || lock > 0 || won) return;
      const dx = p.x - swipe.x;
      const dy = p.y - swipe.y;
      swipe = null;
      if (dx >= T.SWIPE && Math.abs(dy) < dx * 0.6) {
        audio.play('flip');
        return advance();
      }
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= T.WRONG_MIN) {
        jams++;
        ctx.cue('reverse_trap', { pitch: 0.8 }); // phase 4: swiped the wrong way
        haptics.fire('bump');
        fx.text(W / 2, door.y + door.h / 2, s.jam, C.red, 26);
        if (jams >= 2) return lose('gauntlet.p1.wrongway');
        lock = T.JAM;
      }
    });

    return {
      update(dt) {
        if (won) {
          wonT += dt;
          if (wonT > 0.5 && !ctx.over) ctx.win({ x: W / 2, y: H * 0.45 });
          return;
        }
        if (ctx.over) return;
        phaseT += dt;
        flash = Math.max(0, flash - dt);
        lock = Math.max(0, lock - dt);
        if (phaseT >= T.BUDGET) {
          const late = ['gauntlet.p1.late', agreed ? 'gauntlet.p2.agree' : 'gauntlet.p2.late', 'gauntlet.p3.late', 'gauntlet.p4.late'][phase];
          return lose(late);
        }
        if (phase === 1) cycle += dt;
        if (phase === 2) {
          // the supervisor's eyes: open → droop (warning) → shut (listening) → open …
          eyeT -= dt;
          if (eye === 'shut') shutFor += dt;
          if (eyeT <= 0) {
            if (eye === 'open') (eye = 'droop'), (eyeT = T.DROOP);
            else if (eye === 'droop') (eye = 'shut'), (eyeT = rand(T.SHUT_MIN, T.SHUT_MAX)), (shutFor = 0);
            else (eye = 'open'), (eyeT = rand(T.OPEN_MIN, T.OPEN_MAX));
          }
          if (input.down) {
            if (eye === 'shut' && shutFor > T.GRACE) {
              audio.play('alarm');
              return lose('gauntlet.p3.caught');
            }
            walked += dt;
            idle = 0;
            if (walked >= T.WALK) return advance();
          } else {
            idle += dt;
            if (idle >= T.SNEEZE) {
              audio.play('sneeze');
              fx.text(W / 2, H * 0.62, s.achoo, C.red, 26);
              return lose('gauntlet.p3.sneeze');
            }
          }
        }
        if (phase === 3) {
          if (!settled && cancelT < 0) {
            prog = Math.min(0.99, prog + (0.99 / T.RUN) * dt);
            if (prog >= 0.99) {
              cancelT = 0;
              audio.play('buzz', { vol: 0.5 });
            }
          } else if (cancelT >= 0) {
            cancelT += dt;
            if (cancelT >= T.CANCEL) {
              cancelT = -1;
              settled = true;
            }
          }
        }
      },
      render(g) {
        g.fillStyle = '#f4f1ea';
        g.fillRect(0, 0, W, H);
        const col = PHASE_COLORS[phase];
        if (phase === 0) {
          // the door with the honest PULL sign and a sideways lever
          g.fillStyle = '#2b2140';
          g.fillRect(door.x, door.y, door.w, door.h);
          g.fillStyle = '#b5774a';
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, door.x, door.y, door.w, door.h, 6);
          g.fill();
          g.stroke();
          g.fillStyle = C.white;
          rr(g, door.x + 20, door.y + 30, door.w - 40, 50, 10);
          g.fill();
          g.stroke();
          text(g, s.pull, W / 2, door.y + 56, 20, C.teal);
          g.fillStyle = '#e8c15a';
          rr(g, door.x + 30, door.y + door.h * 0.55, door.w - 60, 14, 7);
          g.fill();
          g.stroke();
          text(g, '→', W / 2, door.y + door.h * 0.55 - 16, 22, C.ink);
          if (lock > 0) text(g, s.jam, W / 2, door.y + door.h * 0.8, 20, C.red);
        } else if (phase === 1) {
          g.fillStyle = C.white;
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, popup.x, popup.y, popup.w, popup.h, 18);
          g.fill();
          g.stroke();
          text(g, s.warning, W / 2, popup.y + 60, 14, C.ink);
          text(g, s.clauses, W / 2, popup.y + 90, 12, 'rgba(45,34,53,0.5)', { weight: 600 });
          const isX = xState() === 'x';
          g.fillStyle = isX ? C.ink : C.red;
          g.beginPath();
          g.arc(xBtn.x, xBtn.y, 18, 0, Math.PI * 2);
          g.fill();
          text(g, isX ? '✕' : '+', xBtn.x, xBtn.y + 1, isX ? 18 : 24, C.white);
          g.fillStyle = C.blue;
          rr(g, agreeB.x, agreeB.y, agreeB.w, agreeB.h, 16);
          g.fill();
          g.stroke();
          text(g, s.agree, W / 2, agreeB.y + agreeB.h / 2 + 1, 24, C.white);
          text(g, s.skip, W / 2, skipB.y + skipB.h / 2, 12, 'rgba(45,34,53,0.6)', { weight: 700 });
          if (lock > 0) text(g, s.lecture, W / 2, popup.y + popup.h + 24, 16, C.purple);
        } else if (phase === 2) {
          // the wall with eyes in it
          g.fillStyle = '#d9d3c4';
          g.fillRect(0, 100, W, H * 0.3);
          drawAdult(g, W / 2, 100 + H * 0.15, 0.8, { eyes: eye === 'shut' ? 'closed' : eye === 'droop' ? 'grumpy' : 'open', glasses: true, hair: 'gray', shirt: '#4b5a6e' });
          text(g, eye === 'shut' ? s.eyesShut : s.eyesOpen, W / 2, 100 + H * 0.3 + 22, 15, eye === 'shut' ? C.red : C.green);
          const kx = 50 + (W - 100) * clamp(walked / T.WALK, 0, 1);
          const mood: Mood = idle > T.SNEEZE - 0.8 ? 'nervous' : input.down ? 'focus' : 'neutral';
          drawBoy(g, kx, H * 0.72, 0.6, mood);
          g.fillStyle = 'rgba(45,34,53,0.15)';
          rr(g, 50, H * 0.84, W - 100, 8, 4);
          g.fill();
          g.fillStyle = col;
          rr(g, 50, H * 0.84, (W - 100) * clamp(walked / T.WALK, 0, 1), 8, 4);
          g.fill();
        } else {
          // a fake time bar shaking / slipping at the top
          const slip = Math.sin(ctx.time * 30) * 3 + clamp(phaseT / T.BUDGET, 0, 1) * 30;
          g.fillStyle = C.white;
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, 40, 110 + slip, W - 80, 16, 8);
          g.fill();
          g.stroke();
          g.fillStyle = C.red;
          rr(g, 44, 114 + slip, (W - 88) * clamp(1 - phaseT / T.BUDGET, 0, 1), 8, 4);
          g.fill();
          const l = label();
          g.fillStyle = l === 'cancel' ? C.red : C.green;
          rr(g, btn.x, btn.y, btn.w, btn.h, 24);
          g.fill();
          g.stroke();
          g.fillStyle = 'rgba(255,255,255,0.3)';
          rr(g, btn.x + 6, btn.y + 6, (btn.w - 12) * prog, btn.h - 12, 18);
          g.fill();
          text(g, l === 'cancel' ? s.cancel : s.submit, W / 2, btn.y + btn.h / 2 - 6, 20, C.white, { stroke: C.ink, strokeWidth: 4 });
          text(g, `${(prog * 100).toFixed(l === 'running' ? 0 : 1)}%`, W / 2, btn.y + btn.h / 2 + 20, 14, C.white);
          drawBoy(g, W / 2, H * 0.42, 0.9, l === 'cancel' ? 'shock' : 'focus');
        }
        // phase header (always) + the phase-change flash
        g.fillStyle = col;
        // below the game HUD (54 px): the phase must always be readable
        rr(g, 16, 60, W - 32, 28, 14);
        g.fill();
        text(g, `${s.phaseTag.replace('{n}', String(phase + 1))} · ${s.phases[phase]}`, W / 2, 74, 14, C.white);
        // budget left in this phase
        g.fillStyle = 'rgba(255,255,255,0.6)';
        rr(g, 26, 90, (W - 52) * clamp(1 - phaseT / T.BUDGET, 0, 1), 3, 2);
        g.fill();
        // not while the engine's instruction card is up (ctx.time = 0): the phase banner then shows in full, uncovered
        if (flash > 0 && ctx.time > 0) {
          g.strokeStyle = col;
          g.globalAlpha = flash / T.FLASH;
          g.lineWidth = 14;
          g.strokeRect(0, 0, W, H);
          text(g, s.phaseTag.replace('{n}', String(phase + 1)), W / 2, H * 0.5, 40, col, { stroke: C.ink, strokeWidth: 6 });
          g.globalAlpha = 1;
        }
      },
      timeoutReason() {
        return { tag: 'gauntlet.p4.late', closeness: 0.92 };
      },
      debug: () => ({
        phase: phase + 1,
        phaseT: +phaseT.toFixed(2),
        flashing: flash > 0,
        budget: +(T.BUDGET - phaseT).toFixed(2),
        locked: lock > 0,
        jams,
        xState: xState(),
        agreed,
        eye,
        walked: +walked.toFixed(2),
        idle: +idle.toFixed(2),
        prog: +prog.toFixed(3),
        label: label(),
        doorX: W / 2,
        doorY: Math.round(door.y + door.h / 2),
        xX: Math.round(xBtn.x),
        xY: Math.round(xBtn.y),
        agreeX: W / 2,
        agreeY: Math.round(agreeB.y + agreeB.h / 2),
        skipX: W / 2,
        skipY: Math.round(skipB.y + skipB.h / 2),
        btnX: W / 2,
        btnY: Math.round(btn.y + btn.h / 2),
      }),
    };
  },
});
