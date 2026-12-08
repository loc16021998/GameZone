/**
 * LEVEL 44 — "Ký Tên Nhanh Tay" (15 s)  · troll-ui  · extra pack ("Đời Thường", 4/5)
 *
 * Sign the delivery slip: PRESS on the ● start dot and DRAG along the dotted signature to the ✗ box.
 *   - your progress = how far along the dotted line your finger got (staying within ~30 px of it)
 *   - lifting the finger midway voids the signature: start again from ● (no penalty, but time runs)
 *   - straying too far from the line smudges the slip → lose (NEAR when you were almost done)
 * The trick: at 80 % the ✗ box SLIDES a little further (the tail of the signature grows). Keep following it.
 * Time runs out → lose (slow; NEAR when you were almost done).
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  slip: string;
  sign: string;
  smudge: string;
  voided: string;
}

const TUNE = {
  TOL: 30, // px: your finger counts as "on the line" within this distance
  SMUDGE: 60, // px: further than this from the line while signing = smudged slip
  SHIFT_AT: 0.8, // progress at which the ✗ box slides away
  SHIFT_X: 34, // px the box slides (right)
  SHIFT_Y: 46, // px the box slides (down)
  SHIFT_T: 0.45, // s the slide takes
  END_R: 26, // px: reaching the ✗ box within this radius signs it
};

/** distance from p to segment ab, and the segment parameter (0..1) */
function segDist(p: Vec, a: Vec, b: Vec): { d: number; t: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const L2 = dx * dx + dy * dy || 1;
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / L2, 0, 1);
  return { d: Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t)), t };
}

export default defineLevel<S, typeof TUNE>({
  id: '44-quick-sign',
  mechanic: 'troll-ui',
  tune: TUNE,
  timeLimit: 15,
  strings: {
    vi: {
      title: 'Ký Tên Nhanh Tay',
      instruction: 'Giữ ● rồi kéo theo nét chấm tới ô ✗ để ký nhận!',
      hints: [
        'Nhấc tay giữa chừng là chữ ký bị hủy, phải ký lại từ ●.',
        'Gần xong thì cái ô ✗ hay... dịch đi một chút. Cứ bám theo.',
        'Đi chậm mà chắc theo nét chấm, ký lệch ra ngoài là lem giấy.',
      ],
      slip: 'PHIẾU GIAO HÀNG',
      sign: 'Chữ ký người nhận',
      smudge: 'LEM GIẤY RỒI!',
      voided: 'Chữ ký bị hủy, ký lại!',
    },
    en: {
      title: 'Sign It Quick',
      instruction: 'Hold ● and drag along the dotted line to the ✗ box to sign!',
      hints: [
        'Lifting your finger midway voids the signature: start again from ●.',
        'Near the end, the ✗ box tends to... move a little. Just follow it.',
        'Slow and steady along the dots: straying off the line smudges the slip.',
      ],
      slip: 'DELIVERY SLIP',
      sign: 'Recipient signature',
      smudge: 'SMUDGED!',
      voided: 'Signature void, sign again!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s } = ctx;
    const top = H * 0.36;
    const mid = H * 0.48;
    // a loopy "signature": start left, zig-zag to the right
    const base: Vec[] = [
      { x: 44, y: mid },
      { x: 96, y: top },
      { x: 140, y: mid + 40 },
      { x: 186, y: top + 10 },
      { x: 232, y: mid + 30 },
      { x: 278, y: mid - 10 },
    ];
    const pts = base.map((p) => ({ ...p }));
    const endBase = { ...base[base.length - 1] };
    const endTo = { x: endBase.x + T.SHIFT_X, y: endBase.y + T.SHIFT_Y };
    let shift = -1; // ≥ 0 while / after the box slides (0..1)
    let downId: number | null = null;
    let prog = 0; // 0..1 along the polyline
    let done = false;
    let voids = 0;
    const segLen = () => pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
    /** progress of point p if it is on the line near the current progress (no skipping ahead), else null */
    const along = (p: Vec): { prog: number; d: number } => {
      const lens = segLen();
      const total = lens.reduce((a, b) => a + b, 0);
      let acc = 0;
      let best = { prog: 0, d: Infinity };
      for (let i = 0; i < lens.length; i++) {
        const r = segDist(p, pts[i], pts[i + 1]);
        const pr = (acc + r.t * lens[i]) / total;
        // only the stretch you have reached (+ a little ahead) counts: no shortcut to the end
        if (pr <= prog + 0.12 && r.d < best.d) best = { prog: pr, d: r.d };
        acc += lens[i];
      }
      return best;
    };
    const end = () => pts[pts.length - 1];
    const lose = (tag: string, msg: string) => {
      done = true;
      fx.text(W / 2, H * 0.24, msg, C.red, 20);
      ctx.lose({ tag, closeness: clamp(prog, 0, 0.97), focus: end() });
    };

    ctx.onTouch('down', (p, id) => {
      if (done || ctx.over || downId !== null) return;
      if (Math.hypot(p.x - pts[0].x, p.y - pts[0].y) > T.TOL + 8) return; // must start on ●
      downId = id;
      prog = 0;
      audio.play('chalk', { vol: 0.5 });
    });
    ctx.onTouch('move', (p, id) => {
      if (id !== downId || done || ctx.over) return;
      const a = along(p);
      if (a.d > T.SMUDGE) {
        ctx.cue('physics_wobble');
        return lose('sign.smudge', s.smudge);
      }
      if (a.d <= T.TOL && a.prog > prog) prog = a.prog;
      if (shift < 0 && prog >= T.SHIFT_AT) {
        shift = 0; // the ✗ box starts sliding away
        ctx.cue('dodge_button');
      }
      if (prog >= 0.97 && Math.hypot(p.x - end().x, p.y - end().y) <= T.END_R && shift >= 1) {
        done = true;
        audio.play('clear');
        ctx.win(end());
      }
    });
    ctx.onTouch('up', (_p, id) => {
      if (id !== downId) return;
      downId = null;
      if (done || ctx.over) return;
      if (prog > 0) {
        voids++;
        fx.text(W / 2, H * 0.24, s.voided, C.purple, 16);
        audio.play('error', { vol: 0.5 });
      }
      prog = 0;
    });

    return {
      update(dt) {
        if (shift >= 0 && shift < 1) {
          // the tail of the signature grows to the box's new place
          const old = segLen().reduce((a, b) => a + b, 0);
          shift = Math.min(1, shift + dt / T.SHIFT_T);
          const e = end();
          e.x = endBase.x + (endTo.x - endBase.x) * shift;
          e.y = endBase.y + (endTo.y - endBase.y) * shift;
          // keep the finger's absolute position on the line: progress is re-scaled to the longer path
          const now = segLen().reduce((a, b) => a + b, 0);
          prog = (prog * old) / now;
        }
      },
      render(g) {
        g.fillStyle = '#d9e6f2';
        g.fillRect(0, 0, W, H);
        // the slip
        g.fillStyle = C.white;
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, 18, H * 0.12, W - 36, H * 0.56, 14);
        g.fill();
        g.stroke();
        text(g, s.slip, W / 2, H * 0.17, 18, C.ink);
        text(g, s.sign, W / 2, H * 0.26, 13, '#8a8399');
        // the dotted signature
        g.setLineDash([4, 8]);
        g.strokeStyle = '#8a8399';
        g.lineWidth = 3;
        g.beginPath();
        pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
        g.stroke();
        g.setLineDash([]);
        // the ink so far
        const lens = segLen();
        const total = lens.reduce((a, b) => a + b, 0);
        let left = prog * total;
        g.strokeStyle = '#1d3fbf';
        g.lineWidth = 4;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(pts[0].x, pts[0].y);
        for (let i = 0; i < lens.length && left > 0; i++) {
          const k = Math.min(1, left / lens[i]);
          g.lineTo(pts[i].x + (pts[i + 1].x - pts[i].x) * k, pts[i].y + (pts[i + 1].y - pts[i].y) * k);
          left -= lens[i];
        }
        g.stroke();
        // start dot + ✗ box
        g.fillStyle = C.teal;
        g.beginPath();
        g.arc(pts[0].x, pts[0].y, 12, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        const e = end();
        g.strokeStyle = shift >= 0 && shift < 1 ? C.red : C.ink;
        g.lineWidth = 3;
        g.strokeRect(e.x - 18, e.y - 18, 36, 36);
        text(g, '✗', e.x, e.y + 1, 24, C.red);
        text(g, `${Math.round(prog * 100)}%`, W / 2, H * 0.64, 15, C.ink);
        const mood: Mood = done && ctx.over && prog < 1 ? 'cry' : done ? 'happy' : shift >= 0 && shift < 1 ? 'shock' : 'focus';
        drawBoy(g, W / 2, H * 0.86, 0.4, mood);
      },
      timeoutReason() {
        return { tag: 'sign.slow', closeness: clamp(prog, 0, 0.95) };
      },
      debug: () => ({
        prog: +prog.toFixed(3),
        shift: +shift.toFixed(2),
        voids,
        path: pts.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(';'),
        endTo: `${Math.round(endTo.x)},${Math.round(endTo.y)}`,
        holding: downId !== null,
      }),
    };
  },
});
