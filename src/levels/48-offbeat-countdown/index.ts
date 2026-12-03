/**
 * LEVEL 48 — "Đếm Ngược Lệch Pha" (15 s)  · timing  · extra pack 2 (3/6)
 *
 * Two mechanics: TAP ON THE BEAT + a TEMPO CHANGE halfway through.
 * Two rounds. Each round counts down 5 · 4 · 3 · 2 · 1 · 0 on a beat (a ring fills once per beat).
 * Tap at "0" (within ±0.2 s of the beat that shows 0). After "3", the tempo CHANGES — clearly announced
 * (the ring turns red "⚡ Nhanh lên!" or blue "🐢 Chậm lại…") — so counting the old rhythm in your head lands
 * you early or late.
 *   - tap too early / too late → lose; NEAR when it was less than 0.45 s off, or anything in round 2
 *   - no tap at all → lose (late)
 *   - taps before a round has started do nothing
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  ready: string;
  faster: string;
  slower: string;
  round: string;
  tap: string;
  early: string;
  late: string;
}

const TUNE = {
  BEAT: 0.75, // s per count at the start
  FAST: 0.6, // tempo factor when it speeds up (beat × FAST)
  SLOW: 1.45, // tempo factor when it slows down
  WINDOW: 0.2, // s of tolerance around "0"
  NEAR: 0.45, // s off: still a near miss
  READY: 0.9, // s of "Sẵn sàng" before each round
  ROUNDS: 2,
};

export default defineLevel<S, typeof TUNE>({
  id: '48-offbeat-countdown',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 15,
  strings: {
    vi: {
      title: 'Đếm Ngược Lệch Pha',
      instruction: 'Chạm đúng lúc về SỐ 0! Coi chừng nhịp đổi giữa chừng.',
      hints: [
        'Đừng đếm thầm theo nhịp ban đầu, sau số 3 là nó đổi rồi.',
        'Vòng đỏ ⚡ là nhanh lên, vòng xanh 🐢 là chậm lại.',
        'Nhìn vòng tròn đầy dần, chạm đúng lúc nó đầy ở số 0.',
      ],
      ready: 'Sẵn sàng…',
      faster: '⚡ Nhanh lên!',
      slower: '🐢 Chậm lại…',
      round: 'Vòng {n}/{t}',
      tap: 'CHẠM!',
      early: 'SỚM QUÁ!',
      late: 'TRỄ RỒI!',
    },
    en: {
      title: 'Off-Beat Countdown',
      instruction: 'Tap right at ZERO! The tempo changes halfway.',
      hints: [
        'Don\'t keep counting the first rhythm in your head: it changes after 3.',
        'Red ring ⚡ = faster, blue ring 🐢 = slower.',
        'Watch the ring fill up and tap when it fills at 0.',
      ],
      ready: 'Ready…',
      faster: '⚡ Faster!',
      slower: '🐢 Slower…',
      round: 'Round {n}/{t}',
      tap: 'TAP!',
      early: 'TOO EARLY!',
      late: 'TOO LATE!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s } = ctx;
    const ROUNDS = Math.max(1, Math.round(T.ROUNDS));
    const cx = W / 2;
    const cy = H * 0.46;
    // each round: speeds up or slows down after "3" (round 2 is the other way round than round 1)
    const firstFast = Math.random() < 0.5;
    let round = 0;
    let t = -T.READY; // < 0: "ready"; ≥ 0: time into the countdown
    let done = false;
    /** the 6 beat times (5,4,3 at BEAT, then 2,1,0 at the new tempo); zeroAt = when "0" shows */
    const timeline = () => {
      const fast = round % 2 === 0 ? firstFast : !firstFast;
      const b2 = T.BEAT * (fast ? T.FAST : T.SLOW);
      const marks = [0, T.BEAT, 2 * T.BEAT, 3 * T.BEAT, 3 * T.BEAT + b2, 3 * T.BEAT + 2 * b2];
      return { fast, b2, marks, zeroAt: marks[5] };
    };
    let tl = timeline();
    const digit = () => {
      if (t < 0) return null;
      let d = 5;
      for (let i = 0; i < 6; i++) if (t >= tl.marks[i]) d = 5 - i;
      return d;
    };
    const lose = (tag: string, off: number, msg: string) => {
      done = true;
      fx.text(cx, cy - 110, msg, C.red, 24);
      const near = round > 0 || Math.abs(off) <= T.NEAR;
      ctx.lose({ tag, closeness: near ? 0.92 : 0.45, focus: { x: cx, y: cy } });
    };

    ctx.on('down', () => {
      if (done || ctx.over || t < 0) return; // before the round starts: nothing
      const off = t - tl.zeroAt;
      if (Math.abs(off) <= T.WINDOW) {
        audio.play('ding');
        round++;
        if (round >= ROUNDS) {
          done = true;
          ctx.win({ x: cx, y: cy });
          return;
        }
        fx.text(cx, cy - 110, '✓', C.green, 30);
        t = -T.READY;
        tl = timeline();
        return;
      }
      if (off < 0) {
        ctx.cue('reverse_trap', { vol: 0.5 });
        lose('count.early', off, s.early);
      } else lose('count.late', off, s.late);
    });

    let lastDigit: number | null = null;
    return {
      update(dt) {
        if (done || ctx.over) return;
        t += dt;
        const d = digit();
        if (d !== lastDigit && d !== null) {
          audio.play(d === 0 ? 'beep' : 'tick', { pitch: d === 0 ? 1.4 : 1 });
          if (d === 2) audio.play(tl.fast ? 'whoosh' : 'slip', { vol: 0.5 }); // the tempo change, heard too
        }
        lastDigit = d;
        if (t >= tl.zeroAt + T.WINDOW + 0.4) lose('count.late', t - tl.zeroAt, s.late);
      },
      render(g) {
        g.fillStyle = '#fff8e8';
        g.fillRect(0, 0, W, H);
        text(g, s.round.replace('{n}', String(round + 1)).replace('{t}', String(ROUNDS)), cx, H * 0.16, 18, C.ink);
        const d = digit();
        const changed = t >= tl.marks[3];
        const col = !changed ? C.teal : tl.fast ? C.red : C.blue;
        // the beat ring: fills once per beat
        let k = 0;
        if (t >= 0) {
          let i = 0;
          while (i < 5 && t >= tl.marks[i + 1]) i++;
          const a = tl.marks[i];
          const b = i < 5 ? tl.marks[i + 1] : a + tl.b2;
          k = clamp((t - a) / (b - a), 0, 1);
        }
        g.strokeStyle = 'rgba(45,34,53,0.12)';
        g.lineWidth = 14;
        g.beginPath();
        g.arc(cx, cy, 86, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = col;
        g.beginPath();
        g.arc(cx, cy, 86, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
        g.stroke();
        text(g, d === null ? s.ready : String(d), cx, cy, d === null ? 26 : 84, d === 0 ? C.red : C.ink, { stroke: C.white, strokeWidth: 6 });
        if (changed && t >= 0) text(g, tl.fast ? s.faster : s.slower, cx, cy + 122, 20, col, { stroke: C.white, strokeWidth: 5 });
        text(g, s.tap, cx, H * 0.86, 22, 'rgba(45,34,53,0.35)');
        const mood: Mood = ctx.over && !done ? 'cry' : done ? 'happy' : d !== null && d <= 1 ? 'focus' : 'neutral';
        drawBoy(g, 56, H * 0.8, 0.4, ctx.over && done && round < ROUNDS ? 'cry' : mood);
      },
      timeoutReason() {
        return { tag: 'count.late', closeness: 0.5 };
      },
      debug: () => ({ round, t: +t.toFixed(3), zeroAt: +tl.zeroAt.toFixed(3), fast: tl.fast, digit: digit() ?? -1 }),
    };
  },
});
