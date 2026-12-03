/**
 * LEVEL 39 — BOSS "Vũ Trụ Nghịch Lý 99%" (22 s)  · mixed
 *
 * Reach the REAL golden cup at the end of the corridor.
 *   - HOLD to walk. The corridor is "psychological": holding for too long in one go (> 0.8 s)
 *     makes it stretch (the goal recedes). Walk in short, rhythmic holds.
 *   - Halfway-ish (62 %) stands a cup… a fake: touching it, it springs up and reveals the real cup
 *     hanging high at the end of the corridor.
 *   - At the end: SWIPE DOWN on the rope, gently, to lower the real cup. A yank makes it bounce back up.
 *   - The last 4 seconds: a fake "↻ Thử lại ngay?" button (the excuse card's own look) appears right
 *     where the thumb rests. Touching it = giving up (lose). Hold somewhere else.
 *
 * Near miss: losing in the last 15 % of the corridor, or with < 2 s left.
 *
 * Touch edge cases: "walking" = any finger down that did not start on the rope or the trap button;
 * a cancelled pointer stops walking; the rope swipe uses the smoothed finger speed (one jittery frame
 * can't count as a yank); the trap button reacts on finger-down (like the real one).
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  fake: string;
  real: string;
  stretch: string;
  pull: string;
  yank: string;
  retry: string;
  quit: string;
  got: string;
}

const TUNE = {
  LENGTH: 100, // corridor length (m)
  SPEED: 15, // m/s while holding
  HOLD_MAX: 0.8, // holding longer than this in one go stretches the corridor…
  STRETCH: 24, // … by this many m/s
  STRETCH_MAX: 60, // at most
  FAKE_AT: 0.62, // where the fake cup stands (fraction of the base length)
  ROPE_PX: 110, // swipe down this far on the rope to lower the cup
  ROPE_YANK: 1600, // finger speed (px/s) that counts as a yank
  TRAP_AT: 4, // the fake retry button appears this many seconds before the end
  GRAB: 46,
};

export default defineLevel<S, typeof TUNE>({
  id: '39-paradox-cup',
  mechanic: 'mixed',
  tune: TUNE,
  timeLimit: 22,
  effects: { nearMiss: { almostSeconds: 2 } },
  strings: {
    vi: {
      title: 'BOSS: Vũ Trụ Nghịch Lý 99%',
      instruction: 'GIỮ để đi tới chiếc Cúp Vàng thật ở cuối hành lang!',
      hints: [
        'Hành lang này dài ra khi cậu sốt ruột. Giữ từng nhịp ngắn thôi.',
        'Cái cúp giữa đường là hàng nhái. Cúp thật treo trên trần ở cuối.',
        'Vuốt NHẸ sợi dây để thả cúp xuống. Và cái nút "Thử lại" hiện ra cuối màn là bẫy!',
      ],
      fake: 'Hàng nhái! 😜',
      real: 'Cúp thật ở trên kia!',
      stretch: 'hành lang dài ra…',
      pull: '↓ kéo dây nhẹ',
      yank: 'Mạnh quá, dây bật lại!',
      retry: '↻ Thử lại ngay?',
      quit: 'Bỏ cuộc sớm thế?',
      got: 'CÚP THẬT! 🏆',
    },
    en: {
      title: 'BOSS: The 99% Paradox Universe',
      instruction: 'HOLD to walk to the real golden cup at the end of the corridor!',
      hints: [
        'This corridor grows when you get impatient. Short holds only.',
        'The cup halfway is a fake. The real one hangs from the ceiling at the end.',
        'Swipe the rope GENTLY to lower the cup. And the "Retry" button at the end is a trap!',
      ],
      fake: 'A fake! 😜',
      real: 'The real cup is up there!',
      stretch: 'the corridor grows…',
      pull: '↓ pull the rope gently',
      yank: 'Too hard, the rope bounced!',
      retry: '↻ Retry now?',
      quit: 'Giving up already?',
      got: 'THE REAL CUP! 🏆',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics, input } = ctx;
    const floor = H * 0.7;
    let pos = 0; // metres walked
    let len = T.LENGTH; // current corridor length (stretches)
    let holdT = 0;
    let walkingId: number | null = null;
    let fakeHit = false;
    let fakeFly = 0;
    let atEnd = false;
    let rope: { y: number; id: number } | null = null;
    let lowered = 0; // 0..1 how far the real cup came down
    let won = false;
    let wonT = 0;
    const trapB = { x: W / 2 - 120, y: H * 0.82, w: 240, h: 64 };
    const ropeX = W - 70;
    const cupY = () => 120 + lowered * (floor - 150);
    const inR = (p: Vec, r: { x: number; y: number; w: number; h: number }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    const trapOn = () => ctx.timeLimit - ctx.time <= T.TRAP_AT && !won;
    const frac = () => clamp(pos / len, 0, 1);
    const kidX = () => 40 + (W - 120) * frac();

    ctx.onTouch('down', (p, id) => {
      if (won) return;
      if (trapOn() && inR(p, trapB)) {
        audio.play('press');
        fx.text(W / 2, trapB.y - 20, s.quit, C.red, 18);
        return lose('paradox.quit');
      }
      if (atEnd && Math.abs(p.x - ropeX) < T.GRAB && p.y < floor) {
        rope = { y: p.y, id };
        return;
      }
      if (walkingId === null && !atEnd) {
        walkingId = id;
        holdT = 0;
      }
    });
    ctx.onTouch('move', (p, id) => {
      if (!rope || id !== rope.id) return;
      if (input.speed > T.ROPE_YANK) {
        rope = null;
        lowered = 0;
        ctx.cue('physics_wobble'); // yanked: the rope bounces back
        fx.text(ropeX - 40, 160, s.yank, C.red, 14);
        return;
      }
      lowered = clamp((p.y - rope.y) / T.ROPE_PX, 0, 1);
      if (lowered >= 1) {
        won = true;
        rope = null;
        audio.play('clear');
        haptics.fire('win');
        fx.confetti(ropeX, floor - 60);
        fx.text(W / 2, H * 0.3, s.got, C.yellow, 26);
      }
    });
    ctx.onTouch('up', (_p, id) => {
      if (rope && id === rope.id) {
        rope = null;
        if (!won) lowered = 0; // let go half-way: the cup springs back up
      }
      if (id === walkingId) walkingId = null;
    });

    function lose(tag: string) {
      const f = frac();
      haptics.fire('fail');
      // the last 15 % of the corridor (or the rope stage), or under 2 s left = so close
      const lastSeconds = ctx.timeLimit - ctx.time < 2;
      ctx.lose({ tag, closeness: atEnd ? 0.95 : f >= 0.85 || lastSeconds ? Math.max(0.86, f * 0.97) : f * 0.8, focus: { x: kidX(), y: floor - 40 } });
    }

    return {
      update(dt) {
        if (won) {
          wonT += dt;
          if (wonT > 0.6 && !ctx.over) ctx.win({ x: ropeX, y: floor - 60 });
          return;
        }
        if (ctx.over) return;
        fakeFly = Math.max(0, fakeFly - dt);
        if (walkingId !== null && !atEnd) {
          holdT += dt;
          if (holdT > T.HOLD_MAX) {
            len = Math.min(T.LENGTH + T.STRETCH_MAX, len + T.STRETCH * dt); // impatience stretches the corridor
          } else pos += T.SPEED * dt;
          if (!fakeHit && pos >= T.FAKE_AT * T.LENGTH) {
            fakeHit = true;
            fakeFly = 1;
            ctx.cue('reverse_trap', { pitch: 1.2 }); // the cup was a fake
            fx.text(kidX(), floor - 120, s.fake, C.purple, 18);
            fx.text(W - 90, 100, s.real, C.yellow, 15);
          }
          if (pos >= len) {
            pos = len;
            atEnd = true;
            walkingId = null;
            audio.play('ding');
          }
        }
        if (walkingId === null) holdT = 0;
      },
      render(g) {
        g.fillStyle = '#1f1b33';
        g.fillRect(0, 0, W, H);
        // the corridor (perspective lines that stretch with `len`)
        const k = T.LENGTH / len;
        g.strokeStyle = 'rgba(255,207,92,0.35)';
        g.lineWidth = 2;
        for (let i = 0; i < 10; i++) {
          const x = 40 + ((W - 120) * i * k) / 9;
          g.beginPath();
          g.moveTo(x, floor);
          g.lineTo(x, floor - 160);
          g.stroke();
        }
        g.fillStyle = '#3a3358';
        g.fillRect(0, floor, W, H - floor);
        if (len > T.LENGTH + 2) text(g, s.stretch, W / 2, floor + 30, 14, C.purple);
        // fake cup (springs up and away when reached)
        const fx0 = 40 + (W - 120) * T.FAKE_AT * k;
        if (!fakeHit || fakeFly > 0) {
          const up = fakeHit ? (1 - fakeFly) * 300 : 0;
          text(g, '🏆', fx0, floor - 26 - up, 34, C.yellow);
        }
        // the real cup on its rope (only after the fake one is exposed)
        if (fakeHit) {
          g.strokeStyle = '#b9a27a';
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(ropeX, 0);
          g.lineTo(ropeX, cupY() - 22);
          g.stroke();
          text(g, '🏆', ropeX, cupY(), 44, C.yellow);
          if (atEnd && !won) text(g, s.pull, ropeX - 40, 150, 13, C.yellow);
        }
        // the kid
        const mood: Mood = won ? 'happy' : ctx.over ? 'cry' : len > T.LENGTH + 2 ? 'nervous' : 'focus';
        drawBoy(g, kidX(), floor - 40, 0.55, mood, { look: { x: ropeX, y: cupY() } });
        // progress
        g.fillStyle = 'rgba(255,255,255,0.12)';
        rr(g, 40, 70, W - 80, 8, 4);
        g.fill();
        g.fillStyle = C.yellow;
        rr(g, 40, 70, (W - 80) * frac(), 8, 4);
        g.fill();
        // the trap: the excuse card's own retry button
        if (trapOn()) {
          const pulse = 1 + Math.sin(ctx.time * 9) * 0.04;
          g.save();
          g.translate(W / 2, trapB.y + trapB.h / 2);
          g.scale(pulse, pulse);
          g.fillStyle = C.red;
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, -trapB.w / 2, -trapB.h / 2, trapB.w, trapB.h, 20);
          g.fill();
          g.stroke();
          text(g, s.retry, 0, 2, 24, C.white, { stroke: C.ink, strokeWidth: 3 });
          g.restore();
        }
      },
      timeoutReason() {
        return { tag: len > T.LENGTH + 10 ? 'paradox.stretch' : 'paradox.slow', closeness: atEnd ? 0.95 : frac() >= 0.85 ? Math.max(0.86, frac() * 0.97) : frac() * 0.8 };
      },
      debug: () => ({
        pos: +pos.toFixed(1),
        len: +len.toFixed(1),
        frac: +frac().toFixed(3),
        holdT: +holdT.toFixed(2),
        walking: walkingId !== null,
        fakeHit,
        atEnd,
        lowered: +lowered.toFixed(2),
        trap: trapOn(),
        ropeX,
        ropeY: Math.round(cupY() + 40),
        trapX: W / 2,
        trapY: Math.round(trapB.y + trapB.h / 2),
      }),
    };
  },
});
