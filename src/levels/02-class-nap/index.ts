/**
 * LEVEL 2 — "Class Nap" (timing / rhythm)
 *
 * HOLD to nap (fills the sleep meter), RELEASE to look studious.
 * The teacher writes to a steady chalk beat and turns around periodically.
 *
 * The rule (always true, so it's fair): every REAL turn is preceded by
 * "Ahem!" and the chalk going silent. Sneezes are fake-outs: safe to keep sleeping.
 *
 * The twist ("looks easy, isn't"): when the meter hits 80%, the chalk SNAPS,
 * the beat doubles, the "Ahem!" warning gets shorter, the teacher stares longer,
 * and sometimes checks twice in a row. Right when you think you've won.
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, clamp, rand, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  ahem: string;
  sneeze: string;
  hmm: string;
  caught: string;
  meter: string;
  board: string;
}

type SegKind = 'write' | 'fake' | 'ahem' | 'turn' | 'watch' | 'back';
interface Seg { kind: SegKind; dur: number }


/** One teacher cycle: write → (maybe a fake sneeze) → ahem → turn → watch → back. */
type Knobs = Readonly<typeof TUNE>;

function cycle(T: Knobs, final: boolean, first: boolean): Seg[] {
  const out: Seg[] = [{ kind: 'write', dur: first ? 2.4 : final ? rand(0.7, 1.2) : rand(1.6, 2.6) }];
  if (!first && Math.random() < (final ? T.FAKE_CHANCE + 0.1 : T.FAKE_CHANCE)) out.push({ kind: 'fake', dur: 1.0 }, { kind: 'write', dur: rand(0.4, 0.9) });
  out.push(...check(T, final));
  if (final && Math.random() < T.DOUBLE_CHECK) out.push(...check(T, true)); // the dreaded double-check
  return out;
}

function check(T: Knobs, final: boolean): Seg[] {
  return [
    { kind: 'ahem', dur: final ? T.AHEM_FINAL : T.AHEM },
    { kind: 'turn', dur: 0.2 },
    { kind: 'watch', dur: final ? T.WATCH_FINAL : T.WATCH },
    { kind: 'back', dur: 0.25 },
  ];
}

/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  SLEEP_NEEDED: 6.5,
  FINAL_STRETCH: 0.8,
  AHEM: 0.75,
  AHEM_FINAL: 0.6,
  WATCH: 1.2,
  WATCH_FINAL: 1.5,
  FAKE_CHANCE: 0.4,
  DOUBLE_CHECK: 0.3,
  TURN_GRACE: 0.12,
};

export default defineLevel<S, typeof TUNE>({
  id: '02-class-nap',
  mechanic: 'timing',
  tune: TUNE,
  // getting caught after the chalk snaps (meter >= 80%) is THE frustrating moment
  effects: { nearMiss: { threshold: 0.8 } },
  timeLimit: 22,
  strings: {
    vi: {
      title: 'Ngủ Gật Trong Lớp',
      instruction: 'GIỮ để ngủ. Đừng để thầy bắt gặp!',
      hints: [
        'Thầy có thói quen trước khi quay lại...',
        'Hắt xì không tính. Chỉ dậy khi nghe "E hèm!". Gần xong thì thầy nhanh hơn đấy.',
        'Giữ để ngủ, nghe "E hèm!" là thả ngay. Khi phấn gãy (80%), thả sớm hơn và chờ lâu hơn.',
      ],
      ahem: 'E hèm!',
      sneeze: 'Hắt... XÌ!',
      hmm: '*rắc* Hừm...',
      caught: 'BẮT ĐƯỢC NHÉ!',
      meter: 'Năng lượng ngủ',
      board: '1+1=2   2+2=4   3+3=6   4+4=8   5+5=10   6+6=12',
    },
    en: {
      title: 'Class Nap',
      instruction: 'HOLD to nap. Don\'t get caught!',
      hints: [
        'The teacher has a habit before turning around...',
        'Sneezes don\'t count. Only wake up on "Ahem!". He gets faster near the end.',
        'Hold to sleep, let go on "Ahem!". Once the chalk snaps (80%), react faster and wait longer.',
      ],
      ahem: 'Ahem!',
      sneeze: 'Ah... CHOO!',
      hmm: '*snap* Hmm...',
      caught: 'CAUGHT YOU!',
      meter: 'Nap energy',
      board: '1+1=2   2+2=4   3+3=6   4+4=8   5+5=10   6+6=12',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, input, audio, fx, s } = ctx;
    const queue: Seg[] = cycle(T, false, true);
    let seg: Seg = queue.shift()!;
    let segT = 0;
    let meter = 0;
    let final = false;
    let caught = false;
    let won = false;
    let beatT = 0;
    let chars = 0;
    let hmmT = 0;
    const deskY = H - 150;
    const boyPos = { x: W / 2, y: deskY - 40 };
    const teacher = { x: W / 2 + 50, y: 200 };

    function next() {
      if (!queue.length) queue.push(...cycle(T, final, false));
      seg = queue.shift()!;
      segT = 0;
      if (seg.kind === 'ahem') audio.play('ahem', { pitch: final ? 1.15 : 1 });
      if (seg.kind === 'fake') audio.play('sneeze');
    }

    /** The rhythm change: shorten the current writing, then a quick check comes. */
    function enterFinalStretch() {
      final = true;
      hmmT = 1.2;
      audio.play('pop', { pitch: 1.6 });
      fx.burst(teacher.x - 40, teacher.y - 10, { count: 6, colors: [C.white], speed: 120, size: 3 });
      // If he is writing, cut it short and do a fast check right away.
      // Otherwise let the current cycle finish (an "Ahem!" is never left without its turn).
      if (seg.kind === 'write') {
        seg.dur = Math.min(seg.dur, segT + 0.5);
        queue.length = 0;
        queue.push(...check(T, true));
      }
      // all cycles generated from now on use the faster rules (final = true)
    }

    /** 0 = back to class, 1 = facing class. */
    function facing(): number {
      const k = clamp(segT / seg.dur, 0, 1);
      switch (seg.kind) {
        case 'turn': return k;
        case 'watch': return 1;
        case 'back': return 1 - k;
        case 'fake': return Math.sin(k * Math.PI) * 0.45;
        default: return 0;
      }
    }

    const sleeping = () => input.down && !caught && !won;

    return {
      update(dt) {
        hmmT = Math.max(0, hmmT - dt);
        if (!caught && !won) {
          segT += dt;
          while (segT >= seg.dur) {
            const over = segT - seg.dur;
            next();
            segT = over;
          }
        }
        if (seg.kind === 'write' && !caught) {
          beatT -= dt;
          if (beatT <= 0) {
            beatT = final ? 0.19 : 0.38;
            audio.play('chalk', { pitch: final ? rand(1.2, 1.5) : rand(0.85, 1.2) });
            chars += 2;
          }
        }
        if (sleeping()) meter = Math.min(1, meter + dt / T.SLEEP_NEEDED);
        if (!final && meter >= T.FINAL_STRETCH) enterFinalStretch();
        if (!won && !caught && meter >= 1) {
          won = true;
          ctx.win(boyPos);
        }
        const watching = seg.kind === 'watch' || (seg.kind === 'turn' && segT > T.TURN_GRACE);
        if (watching && sleeping()) {
          caught = true;
          audio.play('shout');
          fx.shake(8, 0.4);
          fx.text(teacher.x + 10, 120, s.caught, C.red, 28);
          ctx.lose({ tag: final ? 'timing.final' : 'timing.caught', closeness: meter, focus: boyPos });
        }
      },

      render(g) {
        const t = ctx.time;
        g.fillStyle = final ? '#ffe6e0' : '#dff2ea';
        g.fillRect(0, 0, W, H);
        g.fillStyle = final ? '#f6d3cb' : '#c9e6da';
        g.fillRect(0, deskY - 30, W, H);

        // blackboard + chalk writing
        g.lineWidth = 4;
        g.strokeStyle = '#8a5a3a';
        g.fillStyle = '#2f5d4a';
        rr(g, 16, 66, W - 32, 140, 8);
        g.fill();
        g.stroke();
        const shown = s.board.slice(0, chars % (s.board.length + 8));
        [shown.slice(0, 22), shown.slice(22, 44)].forEach((ln, i) =>
          text(g, ln, 32, 104 + i * 34, 20, 'rgba(255,255,255,0.85)', { align: 'left', weight: 600 }),
        );

        // wall clock
        g.lineWidth = 3;
        g.strokeStyle = C.ink;
        g.fillStyle = C.white;
        g.beginPath();
        g.arc(W - 40, 236, 16, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.beginPath();
        g.moveTo(W - 40, 236);
        g.lineTo(W - 40 + Math.cos(t * (final ? 3 : 1)) * 11, 236 + Math.sin(t * (final ? 3 : 1)) * 11);
        g.stroke();

        // teacher
        const f = facing();
        const isFake = seg.kind === 'fake';
        drawAdult(g, teacher.x, teacher.y, 0.8, {
          back: f < 0.5,
          squash: Math.max(0.35, Math.abs(1 - 2 * f)),
          glasses: true,
          mustache: true,
          hair: 'bald',
          shirt: '#7b5cff',
          eyes: caught ? 'angry' : isFake ? 'closed' : 'open',
          mouth: caught ? 'open' : isFake ? 'o' : 'flat',
        });
        if (seg.kind === 'ahem' || (seg.kind === 'turn' && !caught)) bubble(g, teacher.x + 26, teacher.y - 40, s.ahem, 18);
        else if (isFake && segT > 0.2) bubble(g, teacher.x + 26, teacher.y - 40, s.sneeze, 18);
        else if (hmmT > 0) bubble(g, teacher.x + 26, teacher.y - 40, s.hmm, 16, '#ffe0e0');
        if (caught) text(g, '!!', teacher.x + 44, teacher.y - 46, 34, C.red, { stroke: C.white });

        // kid at the desk
        const asleep = sleeping() || (won && input.down);
        const mood: Mood = caught ? 'shock' : won ? 'happy' : asleep ? 'sleepy' : f > 0.3 ? 'nervous' : 'focus';
        if (asleep) {
          g.save();
          g.translate(boyPos.x, deskY - 6);
          g.rotate(-0.35);
          drawBoy(g, 0, -22, 0.8, mood, { t });
          g.restore();
        } else {
          drawBoy(g, boyPos.x, deskY - 56, 0.8, mood, { t, look: teacher });
        }
        g.fillStyle = C.wood;
        g.strokeStyle = C.ink;
        rr(g, 40, deskY, W - 80, 22, 6);
        g.fill();
        g.stroke();
        g.fillRect(56, deskY + 22, 10, 70);
        g.fillRect(W - 66, deskY + 22, 10, 70);

        // sleep meter with the 80% mark
        const mx = 40;
        const my = H - 52;
        const mw = W - 80;
        text(g, `💤 ${s.meter}`, W / 2, my - 16, 15, C.ink);
        g.fillStyle = C.white;
        rr(g, mx, my, mw, 18, 9);
        g.fill();
        g.stroke();
        g.fillStyle = final ? C.red : C.purple;
        if (meter > 0) {
          rr(g, mx + 3, my + 3, (mw - 6) * meter, 12, 6);
          g.fill();
        }
        g.fillStyle = C.ink;
        g.fillRect(mx + mw * T.FINAL_STRETCH - 1, my - 4, 3, 26);
      },

      timeoutReason() {
        return { tag: 'time.out', closeness: meter, focus: boyPos };
      },
    };
  },
});
