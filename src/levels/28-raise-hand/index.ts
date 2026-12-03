/**
 * LEVEL 28 — "Giơ Tay Xin Đi Vệ Sinh Đúng Lúc Thầy Cô Đang Giảng Hay" (12 s)  · timing
 *
 * SWIPE UP to raise your hand, DOWN to lower it (the hand stays where you leave it).
 * The teacher alternates: writing on the board (back turned) → a glance warning (chalk stops) →
 * TURNS to the class in the middle of the best part of the lesson.
 *   - hand held HIGH while she faces the class = "Em lên bảng giải bài này!" (lose)
 *   - the hand fully up while her back is turned, long enough, = she notices kindly: "Đi đi em" (win)
 * So: raise while she writes, lower to half-way at the warning, raise again when she turns away.
 *
 * Touch edge cases: the swipe is relative (start anywhere), the hand keeps its height on release,
 * a cancelled pointer just stops moving it; the reaction grace is 0.15 s after she faces the class.
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, clamp, rand, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  board: string;
  called: string;
  ok: string;
  urgent: string;
}

const TUNE = {
  RAISE_PX: 140, // swipe distance for the full 0 → 1 hand height
  HIGH: 0.6, // above this, the teacher sees the hand
  NEED: 2.4, // seconds of a fully raised hand while she writes (spread over ≥ 2 writing phases)
  WRITE_MIN: 1.4,
  WRITE_MAX: 2.2,
  WARN: 0.45, // chalk stops: she is about to turn
  FACE_MIN: 1.2,
  FACE_MAX: 1.8,
  GRACE: 0.15,
  FIRST_WRITE: 0.85, // the first writing phase is short: raising at once and never lowering gets caught
};

type Phase = 'write' | 'warn' | 'face';

export default defineLevel<S, typeof TUNE>({
  id: '28-raise-hand',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 12,
  strings: {
    vi: {
      title: 'Giơ Tay Xin Đi Vệ Sinh Đúng Lúc Cô Đang Giảng Hay',
      instruction: 'VUỐT LÊN giơ tay, VUỐT XUỐNG hạ tay. Đừng để cô quay lại thấy!',
      hints: ['Phấn ngừng kêu là cô sắp quay lại.', 'Hạ tay xuống nửa chừng khi cô nhìn lớp, cô sẽ không để ý.', 'Giơ hẳn tay lúc cô đang viết bảng, giữ đủ lâu cô mới nghe thấy.'],
      board: 'ĐỊNH LÝ HAY NHẤT NĂM',
      called: 'Em lên bảng giải bài này!',
      ok: 'Đi đi em 😊',
      urgent: 'gấp lắm rồi…',
    },
    en: {
      title: 'Asking for the Toilet at the Best Part of the Lesson',
      instruction: "SWIPE UP to raise your hand, DOWN to lower it. Don't get seen!",
      hints: ['When the chalk stops squeaking, she is about to turn.', "Lower your hand half-way while she faces the class: she won't notice.", 'Raise it all the way while she writes, and hold it long enough to be heard.'],
      board: 'THE BEST THEOREM OF THE YEAR',
      called: 'Come solve this at the board!',
      ok: 'Go ahead 😊',
      urgent: 'so urgent…',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    let hand = 0; // 0 = down, 1 = fully raised
    let dragFrom: { y: number; h: number } | null = null;
    let phase: Phase = 'write';
    let phaseT = T.FIRST_WRITE * rand(0.85, 1.15);
    let facing = 0;
    let heard = 0; // seconds of full hand while she writes
    let done = false;
    let doneT = 0;

    ctx.on('down', (p) => (dragFrom = { y: p.y, h: hand }));
    ctx.on('move', (p) => {
      if (!dragFrom || done) return;
      hand = clamp(dragFrom.h + (dragFrom.y - p.y) / T.RAISE_PX, 0, 1);
    });
    ctx.on('up', () => (dragFrom = null));

    return {
      update(dt) {
        if (done) {
          doneT += dt;
          if (doneT > 0.6 && !ctx.over) ctx.win({ x: W * 0.68, y: H * 0.6 });
          return;
        }
        if (ctx.over) return;
        phaseT -= dt;
        if (phase === 'face') facing += dt;
        if (phaseT <= 0) {
          if (phase === 'write') {
            phase = 'warn';
            phaseT = T.WARN;
          } else if (phase === 'warn') {
            phase = 'face';
            facing = 0;
            phaseT = rand(T.FACE_MIN, T.FACE_MAX);
            audio.play('ahem');
          } else {
            phase = 'write';
            phaseT = rand(T.WRITE_MIN, T.WRITE_MAX);
          }
        }
        if (phase === 'face' && facing > T.GRACE && hand > T.HIGH) {
          fx.text(W / 2, H * 0.36, s.called, C.red, 18);
          haptics.fire('fail');
          return ctx.lose({ tag: 'hand.called', closeness: clamp(heard / T.NEED, 0, 0.95), focus: { x: W * 0.68, y: H * 0.55 } });
        }
        if (phase !== 'face' && hand >= 0.98) {
          heard += dt;
          if (heard >= T.NEED) {
            done = true;
            audio.play('ding');
            fx.text(W / 2, H * 0.36, s.ok, C.green, 22);
          }
        }
      },
      render(g) {
        g.fillStyle = '#f6ecd8';
        g.fillRect(0, 0, W, H);
        // board
        g.fillStyle = '#2f5d4a';
        g.strokeStyle = '#8a6a4a';
        g.lineWidth = 8;
        rr(g, 20, 40, W - 40, H * 0.26, 8);
        g.fill();
        g.stroke();
        text(g, s.board, W / 2, 40 + H * 0.08, 15, '#e8f4ea');
        text(g, 'a² + b² = c² … ∑∫∂', W / 2, 40 + H * 0.16, 18, '#e8f4ea');
        // teacher: back turned (writing) or facing the class
        const face = phase === 'face';
        drawAdult(g, W * 0.28, H * 0.33, 0.85, { back: !face, eyes: face ? 'angry' : 'open', hair: 'dark', shirt: C.purple, squash: phase === 'warn' ? 0.8 : 1 });
        if (phase === 'write') text(g, '✎ …', W * 0.28 + 50, H * 0.25, 16, '#e8f4ea');
        // desks + the kid with his hand
        g.fillStyle = '#b88a5c';
        rr(g, 20, H * 0.72, W - 40, 26, 6);
        g.fill();
        const kx = W * 0.68;
        const ky = H * 0.62;
        const mood: Mood = ctx.over && !done ? 'shock' : done ? 'happy' : heard > 0.4 ? 'nervous' : 'focus';
        drawBoy(g, kx, ky, 0.85, mood);
        // the arm: from the shoulder, raised by `hand`
        g.strokeStyle = C.ink;
        g.lineWidth = 12;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(kx + 28, ky + 30);
        g.lineTo(kx + 40, ky + 30 - hand * 110);
        g.stroke();
        g.strokeStyle = C.skin;
        g.lineWidth = 7;
        g.stroke();
        // "heard" meter
        g.fillStyle = 'rgba(45,34,53,0.12)';
        rr(g, kx - 40, ky + 80, 80, 8, 4);
        g.fill();
        g.fillStyle = C.teal;
        rr(g, kx - 40, ky + 80, 80 * clamp(heard / T.NEED, 0, 1), 8, 4);
        g.fill();
        if (!ctx.over && hand < 0.3) bubble(g, kx + 10, ky - 50, s.urgent, 13);
      },
      timeoutReason() {
        return { tag: 'hand.slow', closeness: clamp(heard / T.NEED, 0, 0.95) };
      },
      debug: () => ({ hand: +hand.toFixed(2), phase, phaseT: +phaseT.toFixed(2), heard: +heard.toFixed(2) }),
    };
  },
});
