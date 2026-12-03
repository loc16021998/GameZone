/**
 * LEVEL 52 — FINAL BOSS of extra pack 2 "Ảo Thuật Gia Lắm Chiêu" (28 s)  · misdirection · 3 phases
 *
 * The wrap-up boss of 46–51: every trick of the pack (bait buttons, hold / rhythm, fake-outs) comes back as MISDIRECTION.
 * The magician shouts, points, flashes fake "you won!" screens, but every phase has ONE true signal, printed on
 * its banner, and that signal never lies. A hasty player gets fooled; a calm one sees the rule in 1–2 attempts.
 *
 *   P1 "Lá Bài Thật" (7 s)     Fake labels. 3 face-down cards. The REAL one always carries a small ⭐ in its
 *                               corner. A big "CHỌN TÔI!" label hops between the two decoys on a beat, and one decoy
 *                               sparkles. 3 right picks; the cards re-deal after each. On the last pick the label
 *                               becomes "⭐ LÁ THẬT": a star, but floating ABOVE a decoy, not in a card's corner.
 *                               Wrong card → lose (magic.p1.label, a "fooled" bait).
 *   P2 "Mũ Phép" (8 s)         Fake rhythm / fake win. HOLD "GIỮ MŨ PHÉP": the bar fills (2.4 s) to a drum roll.
 *                               At 45 % and 80 % a fake "🎉 TA-DA! XONG RỒI!" flashes with a ding: letting go then
 *                               → lose (magic.p2.fake). The real end: the bar is full, the rabbit 🐰 pops out, and the
 *                               button turns green "THẢ TAY!". Let go then → next phase. Letting go any other time
 *                               only empties the bar (never a loss). Hold on too long and the rabbit hides again
 *                               (the bar drops back to 60 %: time lost, not the level).
 *   P3 "Hộp Bí Mật" (9 s)      Fake drum + fake victory. A ring closes onto "MỞ HỘP 🎁" every 1.1 s: tap when it
 *                               closes (± 0.2 s). 3 hits. After the 1st hit an off-beat drum joins in (the ring is
 *                               the truth). Before the LAST hit a fake "🏆 CHÚC MỪNG! BẠN ĐÃ THẮNG" pops up with a
 *                               "NHẬN CÚP" button: tapping it → lose (magic.p3.fakewin). A tap on the box off the ring
 *                               → lose (magic.p3.offbeat).
 *
 * Fair rage (same tuning as the mini-boss 51):
 *   - every phase opens with a 1.1 s banner with its ONE rule; the phase budget waits; taps meanwhile are ignored
 *   - REACT 0.18 s: a bait that appears under a finger that was already moving does not count (P2 fake TA-DA, P3
 *     popup): you are only punished for REACTING to it
 *   - LOCK 0.25 s after a right pick / a hit; a ring close can only be scored once (a double-tap never loses)
 *   - a cancelled touch (app switch, edge swipe) is never a release: no fake-release loss, no free success
 *   - every button in the lower half (thumb zone); every bait ≥ 90 px from the real button; cards 92 px, 22 px apart,
 *     6 px slop (a dead zone between two cards)
 *
 * Near miss: any loss in phase 3 (0.93), a P2 fake release past 75 % of the bar. Then a short "😱 Sát nút!" line and
 * the zoom goes to the trick that got you.
 * Tags: magic.p1.label · magic.p2.fake · magic.p3.offbeat · magic.p3.fakewin · magic.pN.late
 * (multi_phase_boss + bait_trap excuses; near_miss on a near loss).
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  phases: [string, string, string];
  /** the ONE true signal of each phase, shown on its banner */
  rules: [string, string, string];
  phaseTag: string;
  pickReal: string;
  label: string;
  labelStar: string;
  hold: string;
  letGo: string;
  taDa: string;
  rabbitHid: string;
  box: string;
  onRing: string;
  popupTitle: string;
  popupBtn: string;
  wrongCard: string;
  fakeTaDa: string;
  offBeat: string;
  fakeCup: string;
  soClose: string;
  soCloseHat: string;
}

const TUNE = {
  B1: 7, // phase budgets (s); B1 + B2 + B3 + 3 × FLASH ≤ the time limit
  B2: 8,
  B3: 9,
  FLASH: 1.1, // phase banner with its rule (inputs ignored, the budget waits)
  LOCK: 0.25, // s: taps ignored right after a right pick / a hit
  REACT: 0.18, // s: a bait that just appeared does not punish a finger already on its way
  SLOP: 6, // px of extra touch area (≤ half the card gap: no overlap)
  CARD_W: 92,
  CARD_H: 120,
  CARD_GAP: 22,
  PICKS: 3, // P1 right picks
  LABEL_T: 0.8, // P1: the fake label hops every… (s)
  FILL: 2.4, // P2: hold time to fill the hat
  FAKE_1: 0.45, // P2: fake TA-DA at this progress…
  FAKE_2: 0.8, // …and this one
  FAKE_T: 0.8, // P2: a fake TA-DA lasts (s)
  RABBIT_T: 1.4, // P2: the rabbit waits this long for you to let go
  HITS: 3, // P3 hits on the ring
  BEAT: 1.1, // P3: the ring closes every… (s)
  WINDOW: 0.2, // P3: ± tap window around a close (s)
  POPUP_T: 1.8, // P3: the fake victory popup stays (s) (> one beat: it overlaps the last close)
};

const PHASE_COLORS = [C.purple, C.blue, C.red];
const CARD_BACK = '#5b3f8c';

export default defineLevel<S, typeof TUNE>({
  id: '52-magic-show',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 28,
  strings: {
    vi: {
      title: 'BOSS: Ảo Thuật Gia Lắm Chiêu',
      instruction: '3 pha, mỗi pha một tín hiệu thật. Đừng tin những gì ông ấy hô!',
      hints: [
        'Ảo thuật gia hô càng to thì càng đáng ngờ. Mỗi pha có một dấu hiệu nhỏ không bao giờ nói dối.',
        'Ngôi sao thật nằm TRONG góc lá bài, không bay lơ lửng. Thỏ chưa ló tai thì chưa "TA-DA" thật đâu.',
        'Pha 3: nghe trống thì sai, nhìn VÒNG TRÒN khép lại mới đúng. Cúp hiện ra trước khi xong là cúp giả.',
      ],
      phases: ['Lá Bài Thật', 'Mũ Phép', 'Hộp Bí Mật'],
      rules: ['Lá thật có ⭐ nhỏ ở GÓC lá bài', 'Chỉ thả tay khi THỎ 🐰 ló ra', 'Bấm khi VÒNG khép, kệ tiếng trống'],
      phaseTag: 'PHA {n}/3',
      pickReal: 'Tìm lá có ⭐ ở góc',
      label: 'CHỌN TÔI! ✨',
      labelStar: '⭐ LÁ THẬT',
      hold: 'GIỮ MŨ PHÉP',
      letGo: 'THẢ TAY! 🐰',
      taDa: '🎉 TA-DA! XONG RỒI!',
      rabbitHid: 'Thỏ chui vào lại rồi…',
      box: 'MỞ HỘP 🎁',
      onRing: 'Bấm khi vòng khép lại',
      popupTitle: '🏆 CHÚC MỪNG! BẠN ĐÃ THẮNG',
      popupBtn: 'NHẬN CÚP 🏆',
      wrongCard: 'LÁ GIẢ! Ảo thuật gia cười khẩy',
      fakeTaDa: 'TA-DA GIẢ! Thỏ còn chưa ra mà!',
      offBeat: 'LỆCH NHỊP! Hộp đóng sập',
      fakeCup: 'CÚP GIẢ! Hộp còn chưa mở!',
      soClose: '😱 Sát nút! Còn {n} nhịp là mở hộp',
      soCloseHat: '😱 Sát nút! Thỏ sắp ló ra rồi',
    },
    en: {
      title: 'BOSS: The Tricky Magician',
      instruction: '3 phases, one true signal each. Don\'t believe what he shouts!',
      hints: [
        'The louder the magician shouts, the more suspicious it is. Every phase has one small sign that never lies.',
        'The real star sits IN the card\'s corner, it never floats. No rabbit ears, no real "TA-DA".',
        'Phase 3: the drum lies, the closing RING tells the truth. A trophy before you\'re done is a fake.',
      ],
      phases: ['The Real Card', 'The Magic Hat', 'The Secret Box'],
      rules: ['The real card has a small ⭐ in its CORNER', 'Let go only when the RABBIT 🐰 pops', 'Tap when the RING closes, ignore the drum'],
      phaseTag: 'PHASE {n}/3',
      pickReal: 'Find the ⭐ in a corner',
      label: 'PICK ME! ✨',
      labelStar: '⭐ REAL ONE',
      hold: 'HOLD THE HAT',
      letGo: 'LET GO! 🐰',
      taDa: '🎉 TA-DA! ALL DONE!',
      rabbitHid: 'The rabbit hid again…',
      box: 'OPEN BOX 🎁',
      onRing: 'Tap as the ring closes',
      popupTitle: '🏆 CONGRATS! YOU WON',
      popupBtn: 'CLAIM CUP 🏆',
      wrongCard: 'FAKE CARD! The magician smirks',
      fakeTaDa: 'FAKE TA-DA! No rabbit yet!',
      offBeat: 'OFF BEAT! The box slams shut',
      fakeCup: 'FAKE CUP! The box isn\'t open!',
      soClose: '😱 So close! {n} more beat to open the box',
      soCloseHat: '😱 So close! The rabbit was almost out',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics, input } = ctx;
    const budgets = [T.B1, T.B2, T.B3];
    type Box = { x: number; y: number; w: number; h: number };
    const inR = (p: Vec, r: Box, slop = T.SLOP) => p.x >= r.x - slop && p.x <= r.x + r.w + slop && p.y >= r.y - slop && p.y <= r.y + r.h + slop;
    const center = (r: Box) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    let phase = 0;
    let phaseT = 0;
    let flash = T.FLASH;
    let lock = 0;
    let done = false;

    // ---------------------------------------------------------------- P1: the real card (fake labels)
    const card = (i: number): Box => ({ x: W / 2 + (i - 1) * (T.CARD_W + T.CARD_GAP) - T.CARD_W / 2, y: H * 0.6, w: T.CARD_W, h: T.CARD_H });
    let real = 0;
    let labelOn = 1; // always a decoy
    let glowOn = 2; // the other decoy sparkles
    let labelT = 0;
    let picks = 0;
    const decoys = () => [0, 1, 2].filter((i) => i !== real);
    const deal = () => {
      real = Math.floor(Math.random() * 3);
      const d = decoys();
      const k = Math.floor(Math.random() * 2);
      labelOn = d[k];
      glowOn = d[1 - k];
      labelT = 0;
    };
    deal();

    // ---------------------------------------------------------------- P2: the magic hat (fake TA-DA)
    const holdB: Box = { x: W / 2 - 110, y: H * 0.74, w: 220, h: 84 };
    let holdId: number | null = null;
    let prog = 0; // 0..1
    let fakeT = 0; // > 0: a fake TA-DA is showing (time since it appeared, counts up to FAKE_T)
    let fakeShown = 0; // how many fakes this fill (re-armed when the bar empties)
    let rabbit = 0; // > 0: the rabbit is out (time it has been waiting)

    // ---------------------------------------------------------------- P3: the secret box (fake drum, fake win)
    const boxB: Box = { x: W / 2 - 100, y: H * 0.76, w: 200, h: 84 };
    const cupB: Box = { x: W / 2 - 95, y: H * 0.42, w: 190, h: 52 };
    let beatT = 0; // time inside the current beat; the ring closes at BEAT
    let sinceClose = 99; // time since the last close
    let beatN = 0; // closes so far
    let scoredBeat = -1; // the close that was already scored (a double-tap never loses)
    let hits = 0;
    let popup = 0; // > 0: the fake victory shows (time since it appeared)
    let popupDone = false;
    let offDrum = false; // the off-beat drum of this beat already played
    const toClose = () => T.BEAT - beatT;
    const inWindow = () => toClose() <= T.WINDOW || sinceClose <= T.WINDOW;
    /** the close a tap right now belongs to (the coming one, or the one just passed) */
    const closeIdx = () => (toClose() <= T.WINDOW ? beatN : beatN - 1);

    /** how close to the end: phase 3 = always near; P2 past 75 % = near; else partial */
    const closeness = () => {
      if (phase >= 2) return 0.93;
      if (phase === 1) return prog >= 0.75 ? Math.max(0.88, prog) : 0.33 + 0.3 * prog;
      return 0.1 + (0.2 * picks) / Math.max(1, T.PICKS);
    };
    const lose = (tag: string, msg: string, at: Vec) => {
      done = true;
      holdId = null;
      const c = closeness();
      fx.text(W / 2, H * 0.36, msg, C.red, 19);
      if (c >= 0.85) fx.text(W / 2, H * 0.36 + 30, phase >= 2 ? s.soClose.replace('{n}', String(Math.max(1, T.HITS - hits))) : s.soCloseHat, C.purple, 15);
      ctx.lose({ tag, closeness: c, focus: at });
    };
    const next = () => {
      phase++;
      phaseT = 0;
      flash = T.FLASH;
      // a clean slate for the new phase
      lock = 0;
      holdId = null;
      fakeT = 0;
      rabbit = 0;
      beatT = 0;
      sinceClose = 99;
      beatN = 0;
      scoredBeat = -1;
      popup = 0;
      audio.play('ding');
      haptics.fire('tap');
      if (phase >= 3) {
        done = true;
        fx.confetti(W / 2, H * 0.4);
        ctx.win({ x: W / 2, y: H * 0.4 });
      }
    };

    ctx.onTouch('down', (p, id) => {
      if (done || ctx.over || flash > 0 || lock > 0) return; // the banner / right after a success: ignored
      if (phase === 0) {
        for (let i = 0; i < 3; i++) {
          if (!inR(p, card(i))) continue;
          if (i === real) {
            picks++;
            lock = T.LOCK;
            audio.play('sparkle');
            fx.burst(center(card(i)).x, center(card(i)).y, { colors: [C.yellow, C.white], count: 14 });
            if (picks >= T.PICKS) next();
            else deal();
          } else {
            ctx.cue('reverse_trap');
            lose('magic.p1.label', s.wrongCard, center(card(i)));
          }
          return;
        }
      } else if (phase === 1) {
        if (holdId === null && inR(p, holdB)) holdId = id;
      } else if (phase === 2) {
        // the fake victory's button (only once you could have seen it)
        if (popup >= T.REACT && popup < T.POPUP_T && inR(p, cupB)) {
          ctx.cue('reverse_trap');
          return lose('magic.p3.fakewin', s.fakeCup, center(cupB));
        }
        if (!inR(p, boxB)) return;
        if (inWindow()) {
          const k = closeIdx();
          if (k === scoredBeat) return; // that close is already scored: a double-tap does nothing
          scoredBeat = k;
          hits++;
          lock = T.LOCK;
          audio.play('pop');
          haptics.fire('tap');
          if (hits >= T.HITS) next();
        } else {
          ctx.cue('physics_wobble');
          audio.play('crash', { vol: 0.6 });
          lose('magic.p3.offbeat', s.offBeat, center(boxB));
        }
      }
    });
    ctx.onTouch('up', (_p, id) => {
      if (id !== holdId) return;
      holdId = null;
      if (phase !== 1 || done || ctx.over) return;
      // a cancelled touch (app switch, edge swipe) is never a release: no fake-release loss, no free success
      if (input.cancelled) {
        prog = rabbit > 0 ? prog : 0;
        return;
      }
      if (rabbit > 0) return next(); // the real end
      if (fakeT >= T.REACT && fakeT < T.FAKE_T) {
        ctx.cue('reverse_trap');
        return lose('magic.p2.fake', s.fakeTaDa, { x: W / 2, y: H * 0.3 });
      }
      prog = 0; // let go: the hat empties (never a loss)
      fakeShown = 0;
      fakeT = 0;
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
          const tag = ['magic.p1.late', 'magic.p2.late', 'magic.p3.late'][phase];
          return lose(tag, '⏰', { x: W / 2, y: H * 0.5 });
        }
        if (phase === 0) {
          labelT += dt;
          if (labelT >= T.LABEL_T) {
            // the label hops to the other decoy (never onto the real card)
            labelT = 0;
            [labelOn, glowOn] = [glowOn, labelOn];
            audio.play('tick', { vol: 0.35 });
          }
        } else if (phase === 1) {
          if (fakeT > 0) {
            fakeT += dt;
            if (fakeT >= T.FAKE_T) fakeT = 0;
          }
          if (rabbit > 0) {
            rabbit += dt;
            if (rabbit >= T.RABBIT_T) {
              // held too long: the rabbit hides again (time lost, never the level)
              rabbit = 0;
              prog = 0.6;
              fakeShown = 2;
              fx.text(W / 2, H * 0.3, s.rabbitHid, C.ink, 15);
            }
          } else if (holdId !== null) {
            prog = Math.min(1, prog + dt / T.FILL);
            const at = [T.FAKE_1, T.FAKE_2];
            if (fakeShown < 2 && prog >= at[fakeShown]) {
              fakeShown++;
              fakeT = 0.0001;
              audio.play('ding');
            }
            if (prog >= 1) {
              rabbit = 0.0001;
              fakeT = 0;
              audio.play('boing');
              haptics.fire('tap');
            }
          }
        } else if (phase === 2) {
          beatT += dt;
          sinceClose += dt;
          if (hits >= 1 && !offDrum && beatT >= T.BEAT / 2) {
            offDrum = true;
            audio.play('rimshot', { vol: 0.5 }); // the fake drum: half a beat off
          }
          if (beatT >= T.BEAT) {
            beatT -= T.BEAT;
            sinceClose = beatT;
            beatN++;
            offDrum = false;
            audio.play('tick', { vol: 0.6 }); // the real beat
          }
          // the fake victory: once, as soon as only the last hit is left (after its lock)
          if (!popupDone && hits === T.HITS - 1 && lock === 0) {
            popupDone = true;
            popup = 0.0001;
            audio.play('win', { vol: 0.5 });
          }
          if (popup > 0) {
            popup += dt;
            if (popup >= T.POPUP_T) popup = 0;
          }
        }
      },
      render(g) {
        const col = PHASE_COLORS[Math.min(phase, 2)];
        g.fillStyle = '#f3eefa';
        g.fillRect(0, 0, W, H);
        // phase strip + budget
        const left = Math.max(0, budgets[Math.min(phase, 2)] - phaseT);
        g.fillStyle = col;
        rr(g, 16, H * 0.1, W - 32, 34, 12);
        g.fill();
        text(g, `${s.phaseTag.replace('{n}', String(Math.min(phase, 2) + 1))} · ${s.phases[Math.min(phase, 2)]} · ${Math.ceil(left)}s`, W / 2, H * 0.1 + 17, 14, C.white);
        // the magician + his top hat
        const mx = W - 70;
        const my = H * 0.34;
        drawAdult(g, mx, my, 0.5, { eyes: 'open', hair: 'dark', mustache: true, shirt: '#2d2235', mouth: done && phase < 3 ? 'smile' : 'o' });
        g.fillStyle = '#1c1424';
        g.fillRect(mx - 16, my - 56, 32, 26);
        g.fillRect(mx - 26, my - 32, 52, 6);
        if (phase === 0) {
          text(g, s.pickReal, W / 2, H * 0.24, 15, C.ink);
          text(g, `${picks}/${T.PICKS}`, W / 2, H * 0.54, 16, C.ink);
          for (let i = 0; i < 3; i++) {
            const r = card(i);
            g.fillStyle = CARD_BACK;
            g.strokeStyle = C.ink;
            g.lineWidth = 4;
            rr(g, r.x, r.y, r.w, r.h, 14);
            g.fill();
            g.stroke();
            text(g, '?', r.x + r.w / 2, r.y + r.h / 2 + 2, 40, 'rgba(255,255,255,0.35)');
            if (i === real) text(g, '⭐', r.x + 16, r.y + 18, 18, C.yellow); // the true signal, always there
            if (i === glowOn) {
              g.strokeStyle = Math.sin(ctx.time * 18) > 0 ? C.yellow : C.white;
              g.lineWidth = 3;
              rr(g, r.x - 5, r.y - 5, r.w + 10, r.h + 10, 18);
              g.stroke();
            }
            if (i === labelOn) {
              // the fake label floats ABOVE a decoy (the last pick: with a star of its own)
              const lb = picks === T.PICKS - 1 ? s.labelStar : s.label;
              g.fillStyle = C.red;
              rr(g, r.x - 8, r.y - 40, r.w + 16, 30, 10);
              g.fill();
              text(g, lb, r.x + r.w / 2, r.y - 25, 13, C.white);
            }
          }
        } else if (phase === 1) {
          // the hat on the table, the rabbit pops when the bar is full
          const hx = W / 2 - 30;
          const hy = H * 0.5;
          if (rabbit > 0) text(g, '🐰', hx, hy - 30, 46, C.ink);
          g.fillStyle = '#1c1424';
          g.fillRect(hx - 40, hy - 10, 80, 60);
          g.fillRect(hx - 56, hy + 46, 112, 10);
          g.fillStyle = 'rgba(45,34,53,0.12)';
          rr(g, 40, H * 0.66, W - 80, 16, 8);
          g.fill();
          g.fillStyle = rabbit > 0 ? C.green : C.teal;
          rr(g, 40, H * 0.66, (W - 80) * prog, 16, 8);
          g.fill();
          g.fillStyle = rabbit > 0 ? C.green : holdId !== null ? '#2f9e8e' : C.teal;
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, holdB.x, holdB.y, holdB.w, holdB.h, 24);
          g.fill();
          g.stroke();
          text(g, rabbit > 0 ? s.letGo : s.hold, W / 2, holdB.y + holdB.h / 2 + 1, 20, C.white, { stroke: C.ink, strokeWidth: 4 });
          if (fakeT > 0) {
            // the fake win flash: loud, but no rabbit and the button stays "GIỮ"
            g.fillStyle = 'rgba(255,214,64,0.9)';
            rr(g, 26, H * 0.24, W - 52, 56, 16);
            g.fill();
            text(g, s.taDa, W / 2, H * 0.24 + 29, 20, C.ink);
          }
        } else {
          text(g, s.onRing, W / 2, H * 0.24, 15, C.ink);
          text(g, `${hits}/${T.HITS}`, W / 2, H * 0.68, 16, C.ink);
          // the box button + the closing ring (the truth)
          const c = center(boxB);
          const win = inWindow();
          g.fillStyle = win ? C.green : '#c8873a';
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, boxB.x, boxB.y, boxB.w, boxB.h, 22);
          g.fill();
          g.stroke();
          text(g, s.box, c.x, c.y + 1, 22, C.white, { stroke: C.ink, strokeWidth: 4 });
          const k = clamp(toClose() / T.BEAT, 0, 1);
          g.strokeStyle = win ? C.green : C.purple;
          g.lineWidth = 5;
          g.beginPath();
          // at its widest the ring still fits the 360 px screen (half-width 100 + 10 + 60 = 170)
          g.ellipse(c.x, c.y, boxB.w / 2 + 10 + 60 * k, boxB.h / 2 + 10 + 45 * k, 0, 0, Math.PI * 2);
          g.stroke();
          if (popup > 0) {
            // the fake victory: high up, far from the box (≥ 90 px)
            g.fillStyle = 'rgba(255,255,255,0.96)';
            g.strokeStyle = C.yellow;
            g.lineWidth = 5;
            rr(g, 20, H * 0.27, W - 40, cupB.y + cupB.h + 14 - H * 0.27, 18);
            g.fill();
            g.stroke();
            text(g, s.popupTitle, W / 2, H * 0.27 + 28, 17, C.ink);
            g.fillStyle = C.yellow;
            g.strokeStyle = C.ink;
            g.lineWidth = 3;
            rr(g, cupB.x, cupB.y, cupB.w, cupB.h, 14);
            g.fill();
            g.stroke();
            text(g, s.popupBtn, W / 2, cupB.y + cupB.h / 2 + 1, 17, C.ink);
          }
        }
        // phase banner + flashing border
        // not while the engine's instruction card is up (ctx.time = 0): the phase banner then shows in full, uncovered
        if (flash > 0 && phase < 3 && ctx.time > 0) {
          g.strokeStyle = col;
          g.lineWidth = Math.sin(ctx.time * 30) > 0 ? 12 : 4;
          g.strokeRect(4, 4, W - 8, H - 8);
          g.fillStyle = 'rgba(45,34,53,0.88)';
          rr(g, 24, H * 0.3, W - 48, 118, 18);
          g.fill();
          text(g, s.phaseTag.replace('{n}', String(phase + 1)), W / 2, H * 0.3 + 28, 18, C.yellow);
          text(g, s.phases[phase], W / 2, H * 0.3 + 60, 24, C.white);
          text(g, s.rules[phase], W / 2, H * 0.3 + 92, 14, C.yellow);
        }
        const mood: Mood = ctx.over && done && phase < 3 ? 'cry' : phase >= 3 ? 'happy' : phase === 2 ? 'focus' : 'nervous';
        drawBoy(g, 44, H * 0.93, 0.3, mood);
      },
      timeoutReason() {
        return { tag: ['magic.p1.late', 'magic.p2.late', 'magic.p3.late'][Math.min(phase, 2)], closeness: closeness() };
      },
      debug: () => {
        const cc = (i: number) => center(card(i));
        // active timers never round down to 0 (taps are ignored until they really are)
        const live = (v: number) => (v > 0 ? Math.max(0.001, +v.toFixed(3)) : 0);
        return {
          phase,
          flash: live(flash),
          phaseT: +phaseT.toFixed(2),
          lock: live(lock),
          real,
          labelOn,
          glowOn,
          picks,
          c0: `${cc(0).x},${Math.round(cc(0).y)}`,
          c1: `${cc(1).x},${Math.round(cc(1).y)}`,
          c2: `${cc(2).x},${Math.round(cc(2).y)}`,
          cardLeft: Math.round(card(0).x),
          cardRight: Math.round(card(2).x + T.CARD_W),
          cardTop: Math.round(card(0).y),
          prog: +prog.toFixed(3),
          holding: holdId !== null,
          fakeT: live(fakeT),
          fakeShown,
          rabbit: live(rabbit),
          holdX: W / 2,
          holdY: Math.round(holdB.y + holdB.h / 2),
          holdTop: Math.round(holdB.y),
          beatT: +beatT.toFixed(3),
          toClose: +toClose().toFixed(3),
          sinceClose: +Math.min(99, sinceClose).toFixed(3),
          inWindow: inWindow(),
          beatN,
          hits,
          popup: live(popup),
          boxX: W / 2,
          boxY: Math.round(boxB.y + boxB.h / 2),
          boxTop: Math.round(boxB.y),
          cupX: W / 2,
          cupY: Math.round(cupB.y + cupB.h / 2),
          cupBottom: Math.round(cupB.y + cupB.h),
          H: Math.round(H),
        };
      },
    };
  },
});
