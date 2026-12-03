/**
 * LEVEL 40 — GRAND FINALE "Đêm Chung Kết Của Sự Bình Tĩnh" (25 s)  · mixed · the last level
 *
 * The jury ("Ban Giám Khảo") has two final tests.
 *   1. "Bình tĩnh hay nóng nảy?" — a questionnaire with "CÓ (Ức chế thật)" and "KHÔNG (Quá dễ)".
 *      BOTH answers get you mocked off the stage (lose). SWIPE the questionnaire off the screen:
 *      under it is "⏭ Bỏ qua & nhận cúp".
 *   2. HOLD "NHẬN CÚP" to fill the bar (letting go slowly drains it). At 100 % the screen "crashes":
 *      a fake "Error 404: Sự bình tĩnh không tồn tại" with [Khởi động lại] / [Báo lỗi] buttons
 *      (both = lose). After ~1.2 s the kid's face shows through a crack in the "glass":
 *      TAP HIS FACE (a flick on the forehead) to break the fake screen → victory + the ending.
 *
 * Near miss: losing after test 1 is passed with more than 75 % of the trophy bar (or on the error screen).
 *
 * Touch edge cases: the questionnaire swipe must start on the panel and travel far enough (a short
 * drag snaps it back); during the first 1.2 s of the crash every tap is ignored (it is "loading");
 * the hold belongs to the finger that started it; a cancelled pointer = letting go.
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  jury: string;
  question: string;
  yes: string;
  no: string;
  mockYes: string;
  mockNo: string;
  skip: string;
  hold: string;
  error: string;
  errorSub: string;
  restart: string;
  report: string;
  flick: string;
  ending: string;
}

const TUNE = {
  SWIPE: 140, // swipe distance that throws the questionnaire away
  FILL: 3, // seconds of holding for 0 → 100 %
  DRAIN: 0.25, // per second, while not holding
  CRASH_LOAD: 1.2, // the fake error "loads" this long (taps ignored) before the face shows
  FACE_R: 52,
  NEAR_PROG: 0.75,
};

type Stage = 'quiz' | 'claim' | 'crash';

export default defineLevel<S, typeof TUNE>({
  id: '40-grand-finale',
  mechanic: 'mixed',
  tune: TUNE,
  timeLimit: 25,
  strings: {
    vi: {
      title: 'CHUNG KẾT: Đêm Chung Kết Của Sự Bình Tĩnh',
      instruction: 'Vượt qua Ban Giám Khảo để nhận cúp!',
      hints: [
        'Có những câu hỏi không cần trả lời.',
        'Vuốt cái bảng hỏi bay ra khỏi màn hình đi.',
        'Lúc màn hình "lỗi", đừng bấm nút nào cả: búng trán cậu bé một cái là xong.',
      ],
      jury: '⚖️ BAN GIÁM KHẢO',
      question: 'Bạn bình tĩnh hay nóng nảy?',
      yes: 'CÓ (Ức chế thật)',
      no: 'KHÔNG (Quá dễ)',
      mockYes: 'Ức chế thì về đi!',
      mockNo: 'Quá dễ? Kiêu ngạo! Loại!',
      skip: '⏭ Bỏ qua & nhận cúp',
      hold: 'GIỮ ĐỂ NHẬN CÚP',
      error: 'Error 404',
      errorSub: 'Sự bình tĩnh không tồn tại',
      restart: 'Khởi động lại',
      report: 'Báo lỗi',
      flick: 'BÚNG!',
      ending: 'Bạn đã bình tĩnh tới tận cùng. HẾT GAME (thật đấy) 🎉',
    },
    en: {
      title: 'GRAND FINALE: The Night of Calm',
      instruction: 'Get past the jury and claim the trophy!',
      hints: [
        "Some questions don't need an answer.",
        'Swipe the questionnaire right off the screen.',
        'When the screen "crashes", press nothing: flick the kid on the forehead.',
      ],
      jury: '⚖️ THE JURY',
      question: 'Are you calm or hot-headed?',
      yes: 'YES (so annoyed)',
      no: 'NO (too easy)',
      mockYes: 'Annoyed? Go home!',
      mockNo: 'Too easy? Arrogant! Out!',
      skip: '⏭ Skip & claim the trophy',
      hold: 'HOLD TO CLAIM',
      error: 'Error 404',
      errorSub: 'Calm not found',
      restart: 'Restart',
      report: 'Report',
      flick: 'FLICK!',
      ending: 'You stayed calm to the very end. GAME OVER (for real) 🎉',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    let stage: Stage = 'quiz';
    // quiz
    const quiz = { x: 30, y: H * 0.3, w: W - 60, h: 230 };
    const yesB = { x: quiz.x + 16, y: quiz.y + 120, w: quiz.w - 32, h: 40 };
    const noB = { x: quiz.x + 16, y: quiz.y + 170, w: quiz.w - 32, h: 40 };
    const skipB = { x: 50, y: H * 0.42, w: W - 100, h: 56 };
    let quizOff = 0; // drag offset of the panel
    let quizGone = false;
    let drag: { x: number; y: number; id: number } | null = null;
    // claim
    const holdB = { x: W / 2 - 130, y: H * 0.78, w: 260, h: 76 };
    let holdId: number | null = null;
    let prog = 0;
    // crash
    let crashT = 0;
    const face = { x: W / 2, y: H * 0.5 };
    const restartB = { x: 40, y: H * 0.72, w: (W - 100) / 2, h: 46 };
    const reportB = { x: W / 2 + 10, y: H * 0.72, w: (W - 100) / 2, h: 46 };
    let won = false;
    let wonT = 0;
    const inR = (p: Vec, r: { x: number; y: number; w: number; h: number }, slop = 0) =>
      p.x >= r.x - slop && p.x <= r.x + r.w + slop && p.y >= r.y - slop && p.y <= r.y + r.h + slop;

    const lose = (tag: string) => {
      haptics.fire('fail');
      const late = stage === 'crash' || (stage === 'claim' && prog > T.NEAR_PROG);
      ctx.lose({ tag, closeness: late ? Math.max(0.9, 0.85 + prog * 0.1) : stage === 'claim' ? 0.4 + prog * 0.4 : 0.15, focus: { x: W / 2, y: H * 0.5 } });
    };

    ctx.onTouch('down', (p, id) => {
      if (won) return;
      if (stage === 'quiz') {
        if (!quizGone) {
          if (inR(p, yesB)) {
            fx.text(W / 2, quiz.y - 20, s.mockYes, C.red, 18);
            audio.play('taunt');
            return lose('finale.yes');
          }
          if (inR(p, noB)) {
            fx.text(W / 2, quiz.y - 20, s.mockNo, C.red, 18);
            audio.play('taunt');
            return lose('finale.no');
          }
          if (inR({ x: p.x - quizOff, y: p.y }, quiz)) drag = { x: p.x, y: p.y, id };
          return;
        }
        if (inR(p, skipB, 8)) {
          stage = 'claim';
          audio.play('ding');
        }
        return;
      }
      if (stage === 'claim') {
        if (holdId === null && inR(p, holdB, 12)) holdId = id;
        return;
      }
      // crash: the first CRASH_LOAD seconds ignore everything ("loading")
      if (crashT < T.CRASH_LOAD) return;
      if (inR(p, restartB) || inR(p, reportB)) {
        audio.play('error');
        return lose('finale.error');
      }
      if (Math.hypot(p.x - face.x, p.y - face.y) < T.FACE_R) {
        won = true;
        audio.play('crash');
        audio.play('clear');
        haptics.fire('win');
        fx.text(face.x, face.y - 80, s.flick, C.yellow, 30);
        fx.confetti(W / 2, H * 0.4);
      }
    });
    ctx.onTouch('move', (p, id) => {
      if (!drag || id !== drag.id) return;
      quizOff = p.x - drag.x;
    });
    ctx.onTouch('up', (_p, id) => {
      if (drag && id === drag.id) {
        drag = null;
        if (Math.abs(quizOff) >= T.SWIPE) {
          quizGone = true;
          audio.play('whoosh');
        } else quizOff = 0; // not far enough: it snaps back
      }
      if (id === holdId) holdId = null;
    });

    return {
      update(dt) {
        if (won) {
          wonT += dt;
          if (wonT > 0.8 && !ctx.over) ctx.win({ x: W / 2, y: H * 0.45 });
          return;
        }
        if (ctx.over) return;
        if (quizGone && Math.abs(quizOff) < W) quizOff += Math.sign(quizOff || 1) * 1400 * dt; // flies away
        if (stage === 'claim') {
          if (holdId !== null) prog = Math.min(1, prog + dt / T.FILL);
          else prog = Math.max(0, prog - T.DRAIN * dt);
          if (prog >= 1) {
            stage = 'crash';
            crashT = 0;
            holdId = null;
            audio.play('error');
            haptics.fire('near');
          }
        } else if (stage === 'crash') crashT += dt;
      },
      render(g) {
        g.fillStyle = '#2a1f3d';
        g.fillRect(0, 0, W, H);
        // stage lights + the jury
        g.fillStyle = 'rgba(255,207,92,0.12)';
        for (let i = 0; i < 3; i++) {
          g.beginPath();
          g.moveTo(60 + i * 120, 60);
          g.lineTo(20 + i * 120, H * 0.7);
          g.lineTo(100 + i * 120, H * 0.7);
          g.fill();
        }
        text(g, s.jury, W / 2, 76, 14, C.yellow);
        for (let i = 0; i < 3; i++) drawAdult(g, 70 + i * 110, 136, 0.45, { eyes: stage === 'crash' ? 'shock' : 'grumpy', hair: (['gray', 'dark', 'bald'] as const)[i], glasses: i !== 1 });
        if (stage === 'quiz') {
          // what's under the questionnaire
          g.fillStyle = C.teal;
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, skipB.x, skipB.y, skipB.w, skipB.h, 16);
          g.fill();
          g.stroke();
          text(g, s.skip, W / 2, skipB.y + skipB.h / 2 + 1, 17, C.white);
          // the questionnaire
          g.save();
          g.translate(quizOff, 0);
          g.rotate(quizOff * 0.0008);
          g.fillStyle = C.white;
          rr(g, quiz.x, quiz.y, quiz.w, quiz.h, 18);
          g.fill();
          g.stroke();
          text(g, s.question, W / 2, quiz.y + 50, 18, C.ink);
          text(g, '(1/1)', W / 2, quiz.y + 82, 12, 'rgba(45,34,53,0.5)');
          g.fillStyle = C.red;
          rr(g, yesB.x, yesB.y, yesB.w, yesB.h, 12);
          g.fill();
          g.stroke();
          text(g, s.yes, W / 2, yesB.y + yesB.h / 2 + 1, 15, C.white);
          g.fillStyle = C.blue;
          rr(g, noB.x, noB.y, noB.w, noB.h, 12);
          g.fill();
          g.stroke();
          text(g, s.no, W / 2, noB.y + noB.h / 2 + 1, 15, C.white);
          g.restore();
          drawBoy(g, W / 2, H * 0.86, 0.5, 'nervous');
        } else if (stage === 'claim') {
          text(g, '🏆', W / 2, H * 0.42, 90, C.yellow);
          drawBoy(g, W / 2, H * 0.62, 0.6, holdId !== null ? 'focus' : 'nervous');
          g.fillStyle = holdId !== null ? '#2fae9c' : C.teal;
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, holdB.x, holdB.y, holdB.w, holdB.h, 24);
          g.fill();
          g.stroke();
          g.fillStyle = 'rgba(255,255,255,0.35)';
          rr(g, holdB.x + 6, holdB.y + 6, (holdB.w - 12) * prog, holdB.h - 12, 18);
          g.fill();
          text(g, `${s.hold} ${Math.floor(prog * 100)}%`, W / 2, holdB.y + holdB.h / 2 + 1, 18, C.white, { stroke: C.ink, strokeWidth: 3 });
        } else {
          // the fake crash screen
          g.fillStyle = '#1240a8';
          g.fillRect(0, 0, W, H);
          text(g, ':(', 40, 120, 60, C.white, { align: 'left' });
          text(g, s.error, 40, 200, 34, C.white, { align: 'left' });
          text(g, s.errorSub, 40, 240, 16, C.white, { align: 'left', weight: 700 });
          text(g, `${Math.min(100, Math.floor((crashT / T.CRASH_LOAD) * 100))}% …`, 40, 270, 13, 'rgba(255,255,255,0.7)', { align: 'left' });
          g.fillStyle = 'rgba(255,255,255,0.15)';
          g.strokeStyle = C.white;
          g.lineWidth = 2;
          for (const b of [restartB, reportB]) {
            rr(g, b.x, b.y, b.w, b.h, 6);
            g.fill();
            g.stroke();
          }
          text(g, s.restart, restartB.x + restartB.w / 2, restartB.y + restartB.h / 2 + 1, 14, C.white);
          text(g, s.report, reportB.x + reportB.w / 2, reportB.y + reportB.h / 2 + 1, 14, C.white);
          // after loading: the kid peeks through a crack in the "glass"
          if (crashT >= T.CRASH_LOAD) {
            g.fillStyle = '#ffe9c9';
            g.beginPath();
            g.arc(face.x, face.y, T.FACE_R + 6, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = C.white;
            g.lineWidth = 2;
            for (let i = 0; i < 7; i++) {
              const a = (i / 7) * Math.PI * 2;
              g.beginPath();
              g.moveTo(face.x + Math.cos(a) * (T.FACE_R + 6), face.y + Math.sin(a) * (T.FACE_R + 6));
              g.lineTo(face.x + Math.cos(a + 0.2) * (T.FACE_R + 40), face.y + Math.sin(a + 0.2) * (T.FACE_R + 40));
              g.stroke();
            }
            const mood: Mood = won ? 'happy' : 'smug';
            drawBoy(g, face.x, face.y + 6, 0.62, mood, { body: false });
            if (!won && !ctx.over) bubble(g, face.x + 40, face.y - 50, '😏', 16);
          }
        }
        if (won && wonT > 0.2) {
          g.fillStyle = 'rgba(0,0,0,0.6)';
          g.fillRect(0, H * 0.82, W, 70);
          text(g, s.ending, W / 2, H * 0.82 + 35, 12, C.yellow);
        }
      },
      timeoutReason() {
        const late = stage === 'crash' || (stage === 'claim' && prog > T.NEAR_PROG);
        return { tag: 'finale.slow', closeness: late ? Math.max(0.9, 0.85 + prog * 0.1) : stage === 'claim' ? 0.4 + prog * 0.4 : 0.15 };
      },
      debug: () => ({
        stage,
        quizGone,
        quizOff: Math.round(quizOff),
        prog: +prog.toFixed(3),
        holding: holdId !== null,
        crashT: +crashT.toFixed(2),
        faceShown: stage === 'crash' && crashT >= T.CRASH_LOAD,
        quizX: W / 2,
        quizY: Math.round(quiz.y + 60),
        yesX: W / 2,
        yesY: Math.round(yesB.y + yesB.h / 2),
        noX: W / 2,
        noY: Math.round(noB.y + noB.h / 2),
        skipX: W / 2,
        skipY: Math.round(skipB.y + skipB.h / 2),
        holdX: W / 2,
        holdY: Math.round(holdB.y + holdB.h / 2),
        faceX: face.x,
        faceY: Math.round(face.y),
        restartX: Math.round(restartB.x + restartB.w / 2),
        restartY: Math.round(restartB.y + restartB.h / 2),
      }),
    };
  },
});
