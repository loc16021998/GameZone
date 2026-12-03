/**
 * LEVEL 29 — "Cất Vở Nháp Trước Khi Giám Thị Đi Ngang Qua" (13 s)  · physics
 *
 * DRAG the scrap notebook DOWN into the desk drawer before the supervisor walks past.
 * Once inside, its corner keeps popping out: HOLD a finger lightly on the corner.
 * Traps:
 *   - a yank (too fast a swipe) tears the paper / flings the pencil case = noise (lose)
 *   - letting go of the corner: it pops out again after a moment; seen when he passes = lose
 *
 * Touch edge cases: a drag must start on the notebook; the speed check uses the finger's smoothed
 * velocity (one jittery frame can't trigger it); holding the corner = any finger resting on it.
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  draft: string;
  rip: string;
  seen: string;
  hold: string;
}

const TUNE = {
  DRAG_PX: 150, // drag distance to push it all the way in
  TEAR_V: 1500, // finger speed (virtual px/s) that counts as a yank
  POP: 0.7, // the corner pops out this long after you stop holding it
  PASS_AT: 9.5, // the supervisor reaches the desk at this time…
  PASS_LEN: 1.6, // … and is past it this long after
  GRAB: 40,
};

export default defineLevel<S, typeof TUNE>({
  id: '29-hide-draft',
  mechanic: 'physics',
  tune: TUNE,
  timeLimit: 13,
  strings: {
    vi: {
      title: 'Cất Vở Nháp Trước Khi Giám Thị Đi Ngang',
      instruction: 'KÉO vở nháp xuống ngăn bàn, rồi GIỮ góc giấy lòi ra!',
      hints: ['Kéo từ từ thôi, giật mạnh là rách giấy.', 'Góc giấy cứ lòi ra: đặt ngón tay giữ nó lại.', 'Giữ cho tới khi giám thị đi hẳn qua bàn.'],
      draft: 'Vở nháp ✍️',
      rip: 'XOẠT!!!',
      seen: 'Em kia, cái gì đấy?!',
      hold: 'giữ góc!',
    },
    en: {
      title: 'Hide the Scrap Notebook Before the Supervisor Passes',
      instruction: 'DRAG the notebook down into the drawer, then HOLD the corner that sticks out!',
      hints: ['Drag slowly: a yank tears the paper.', 'The corner keeps popping out: rest a finger on it.', 'Hold it until the supervisor is completely past your desk.'],
      draft: 'Scrap ✍️',
      rip: 'RRRIP!!!',
      seen: 'You there, what is that?!',
      hold: 'hold it!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics, input } = ctx;
    const desk = { x: 30, y: H * 0.56, w: W - 60, h: 90 };
    const drawerY = desk.y + desk.h - 10;
    const top = { x: W / 2 - 60, y: desk.y - 120 };
    let inProg = 0; // 0 = on the desk, 1 = in the drawer
    let dragging = false;
    let startY = 0;
    let startProg = 0;
    let cornerOut = 0; // 0..1 how far the corner sticks out
    let sinceHeld = 0;
    let passed = false;
    const notebook = () => ({ x: top.x, y: top.y + inProg * (drawerY - top.y) });
    const corner = () => ({ x: top.x + 116, y: drawerY - 6 });
    const holdingCorner = () => {
      if (inProg < 1) return false;
      for (const t of input.touches.values()) if (Math.hypot(t.x - corner().x, t.y - corner().y) < T.GRAB) return true;
      return input.down && Math.hypot(input.x - corner().x, input.y - corner().y) < T.GRAB;
    };
    const supX = () => W + 60 - ((ctx.time - (T.PASS_AT - 4)) / 4) * (W + 60 - desk.x - desk.w / 2);

    ctx.on('down', (p) => {
      const n = notebook();
      if (inProg < 1 && p.x > n.x - 20 && p.x < n.x + 140 && p.y > n.y - 20 && p.y < n.y + 110) {
        dragging = true;
        startY = p.y;
        startProg = inProg;
      }
    });
    ctx.on('move', (p) => {
      if (!dragging) return;
      if (input.speed > T.TEAR_V) {
        dragging = false;
        audio.play('crash');
        haptics.fire('fail');
        fx.text(W / 2, desk.y - 40, s.rip, C.red, 30);
        return ctx.lose({ tag: 'draft.rip', closeness: clamp(inProg * 0.6, 0, 0.6), focus: { x: W / 2, y: desk.y } });
      }
      inProg = clamp(startProg + (p.y - startY) / T.DRAG_PX, 0, 1);
      if (inProg >= 1) {
        dragging = false;
        audio.play('whoosh', { vol: 0.5 });
      }
    });
    ctx.on('up', () => (dragging = false));

    return {
      update(dt) {
        if (ctx.over) return;
        // the corner pops out unless a finger rests on it
        if (inProg >= 1) {
          if (holdingCorner()) {
            sinceHeld = 0;
            cornerOut = Math.max(0, cornerOut - dt * 6);
          } else {
            sinceHeld += dt;
            if (sinceHeld > T.POP) cornerOut = Math.min(1, cornerOut + dt * 5);
          }
        }
        // the supervisor walks past
        const atDesk = ctx.time >= T.PASS_AT && ctx.time < T.PASS_AT + T.PASS_LEN;
        if (atDesk && (inProg < 1 || cornerOut > 0.25)) {
          fx.text(W / 2, H * 0.2, s.seen, C.red, 18);
          return ctx.lose({ tag: 'draft.seen', closeness: inProg >= 1 ? 0.9 : inProg * 0.7, focus: { x: W / 2, y: desk.y } });
        }
        if (ctx.time >= T.PASS_AT + T.PASS_LEN && !passed) {
          passed = true;
          audio.play('ding');
          ctx.win({ x: W / 2, y: desk.y });
        }
      },
      render(g) {
        g.fillStyle = '#eef0e6';
        g.fillRect(0, 0, W, H);
        // corridor + supervisor
        g.fillStyle = '#d6d9cc';
        g.fillRect(0, 60, W, H * 0.26);
        const sx = supX();
        if (sx > -60 && sx < W + 80) drawAdult(g, sx, 60 + H * 0.12, 0.7, { eyes: ctx.time > T.PASS_AT - 1 ? 'grumpy' : 'open', glasses: true, hair: 'gray', shirt: '#4b5a6e' });
        // desk + drawer
        g.fillStyle = '#b88a5c';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, desk.x, desk.y, desk.w, desk.h, 8);
        g.fill();
        g.stroke();
        g.fillStyle = '#5b4030';
        rr(g, desk.x + 20, drawerY - 14, desk.w - 40, 22, 6);
        g.fill();
        // notebook (slides down into the drawer)
        const n = notebook();
        if (inProg < 1) {
          g.fillStyle = C.white;
          rr(g, n.x, n.y, 120, 90, 6);
          g.fill();
          g.stroke();
          text(g, s.draft, n.x + 60, n.y + 45, 14, C.ink);
        }
        // the cheeky corner
        if (inProg >= 1 && cornerOut > 0.02) {
          const c = corner();
          g.fillStyle = C.white;
          g.beginPath();
          g.moveTo(c.x - 26, c.y);
          g.lineTo(c.x + 4, c.y);
          g.lineTo(c.x + 4, c.y - 24 * cornerOut);
          g.fill();
          g.stroke();
          text(g, s.hold, c.x - 10, c.y - 40, 12, C.red);
        }
        // pencil case
        g.fillStyle = C.blue;
        rr(g, desk.x + desk.w - 90, desk.y + 18, 60, 22, 10);
        g.fill();
        g.stroke();
        const mood: Mood = ctx.over && !passed ? 'shock' : passed ? 'happy' : ctx.time > T.PASS_AT - 2 ? 'nervous' : 'focus';
        drawBoy(g, W / 2, H * 0.9, 0.6, mood, { look: { x: sx, y: 140 } });
      },
      timeoutReason() {
        return { tag: 'draft.seen', closeness: inProg * 0.7 };
      },
      debug: () => {
        const n = notebook();
        const c = corner();
        return { inProg: +inProg.toFixed(2), cornerOut: +cornerOut.toFixed(2), nbX: n.x + 60, nbY: Math.round(n.y + 45), cornerX: Math.round(c.x), cornerY: Math.round(c.y) };
      },
    };
  },
});
