/**
 * LEVEL 17 — "Counting Sheep"  (expectation trick: not every sheep counts)
 *
 * TAP once for every sheep that LANDS on the far side of the fence. Count 10 to fall asleep.
 * Tricks:
 *   - "balkers" run up, hesitate at the fence ("?") and turn back → don't count them
 *   - "bouncers" (later) hit the fence and fall back → don't count them
 *   - after 5, sometimes TWO sheep jump together → tap twice
 * A tap with no sheep landing, or a landing you didn't tap, wakes the kid up a bit (3 = awake).
 * Last seconds: the sheep hurry and the room gets darker.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, circle, clamp, ellipse, rand, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  wrong: string;
  missed: string;
  awake: string;
  pair: string;
}

/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  GOAL: 10,
  SPAWN: 1.2, // s between sheep (or pairs)
  SPEED: 150, // running speed (u/s)
  LAND_WINDOW: 0.7, // s after a landing to tap
  EARLY: 0.15, // ...or this early, while it's about to land
  FAKE_CHANCE: 0.3,
  PAIR_AFTER: 5, // count after which pairs can appear
  PAIR_CHANCE: 0.35,
  MAX_STRIKES: 3,
  FINAL_AT: 6,
  FINAL_SPEED: 1.3,
};

type Kind = 'jump' | 'balk' | 'bounce';
type Phase = 'run' | 'air' | 'out' | 'hesitate' | 'back' | 'fall';
interface Sheep { x: number; y: number; kind: Kind; phase: Phase; t: number; counted: boolean; landedAt: number }

const AIR = 0.6;

export default defineLevel<S, typeof TUNE>({
  id: '17-count-sheep',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 26,
  strings: {
    vi: {
      title: 'Đếm Cừu Đi Ngủ',
      instruction: 'CHẠM 1 lần cho mỗi con cừu ĐÁP XUỐNG bên kia hàng rào!',
      hints: [
        'Không phải con cừu nào cũng nhảy qua.',
        'Cừu chần chừ trước rào rồi quay đầu: đừng đếm. Cừu bật ngược lại: cũng đừng đếm.',
        'Chạm đúng lúc chân cừu chạm đất bên phải. Hai con nhảy cùng lúc thì chạm hai lần.',
      ],
      wrong: 'Đếm nhầm!',
      missed: 'Sót một con!',
      awake: 'TỈNH NGỦ LUÔN RỒI!',
      pair: 'x2!',
    },
    en: {
      title: 'Counting Sheep',
      instruction: 'TAP once for each sheep that LANDS past the fence!',
      hints: [
        'Not every sheep makes the jump.',
        'A sheep that hesitates and turns back doesn\'t count. Neither does one that bounces off.',
        'Tap as its feet touch the ground on the right. Two jumping together = tap twice.',
      ],
      wrong: 'Miscount!',
      missed: 'Missed one!',
      awake: 'NOW I\'M WIDE AWAKE!',
      pair: 'x2!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const groundY = Math.round(H * 0.6);
    const fenceX = W / 2;
    const sheep: Sheep[] = [];
    /** landings waiting for a tap: expiry times */
    let tokens: number[] = [];
    let count = 0;
    let strikes = 0;
    let spawnT = 0.6;
    let flash = 0;
    let lastStrikeTag = 'sheep.miscount';
    let realSpawned = 0;
    let lastWasFake = false;

    const goal = () => Math.max(1, Math.round(T.GOAL));
    const maxStrikes = () => Math.max(1, Math.round(T.MAX_STRIKES));
    const final = () => ctx.timeLimit - ctx.time < T.FINAL_AT;
    const speed = () => T.SPEED * (final() ? T.FINAL_SPEED : 1);

    function spawn() {
      const pair = count >= T.PAIR_AFTER && Math.random() < T.PAIR_CHANCE;
      // fairness: never two fakes in a row, and no fakes late if real sheep could run short
      const short = ctx.time > ctx.timeLimit * 0.5 && realSpawned < goal() + 2;
      const fakeRoll = !lastWasFake && !short && Math.random() < T.FAKE_CHANCE;
      const kind: Kind = pair || !fakeRoll ? 'jump' : count > 3 && Math.random() < 0.5 ? 'bounce' : 'balk';
      sheep.push({ x: -30, y: groundY, kind, phase: 'run', t: 0, counted: false, landedAt: 0 });
      lastWasFake = kind !== 'jump';
      realSpawned += kind === 'jump' ? (pair ? 2 : 1) : 0;
      if (pair) {
        sheep.push({ x: -80, y: groundY, kind: 'jump', phase: 'run', t: 0, counted: false, landedAt: 0 });
        fx.text(60, groundY - 80, s.pair, C.purple, 18);
      }
    }

    function strike(tag: string, msg: string) {
      strikes++;
      lastStrikeTag = tag;
      flash = 0.4;
      ctx.cue('reverse_trap', { vol: 0.8 }); // counted a fake / wrong sheep
      haptics.fire('bump');
      fx.text(W / 2, groundY - 140, msg, C.red, 20);
      if (strikes >= maxStrikes()) {
        audio.play('shout');
        fx.text(W / 2, H - 200, s.awake, C.red, 22);
        const almost = count >= goal() - 1;
        ctx.lose({ tag: lastStrikeTag, closeness: almost ? 0.9 : count / goal(), focus: { x: fenceX, y: groundY } });
      }
    }

    function tally() {
      count++;
      audio.play('pop', { pitch: 1 + count * 0.04 });
      haptics.fire('tap');
      if (count >= goal()) ctx.win({ x: W / 2, y: H - 150 });
    }

    ctx.on('down', () => {
      if (tokens.length) {
        tokens.shift();
        return tally();
      }
      // a little early, while a jumper is about to land, is fine too
      const lander = sheep.find((sh) => sh.kind === 'jump' && sh.phase === 'air' && !sh.counted && AIR - sh.t <= T.EARLY);
      if (lander) {
        lander.counted = true;
        return tally();
      }
      strike('sheep.miscount', s.wrong);
    });

    return {
      update(dt) {
        flash = Math.max(0, flash - dt);
        if (ctx.over) return;
        spawnT -= dt;
        if (spawnT <= 0) {
          spawnT = T.SPAWN * (final() ? 0.8 : 1) * rand(0.85, 1.15);
          spawn();
        }
        const now = ctx.time;
        // landings you didn't tap
        const expired = tokens.filter((t) => t <= now).length;
        tokens = tokens.filter((t) => t > now);
        for (let i = 0; i < expired && !ctx.over; i++) strike('sheep.missed', s.missed);

        for (const sh of sheep) {
          sh.t += dt;
          switch (sh.phase) {
            case 'run':
              sh.x += speed() * dt;
              if (sh.kind === 'balk' && sh.x >= fenceX - 70) {
                sh.phase = 'hesitate';
                sh.t = 0;
              } else if (sh.x >= fenceX - 55) {
                sh.phase = 'air';
                sh.t = 0;
              }
              break;
            case 'hesitate':
              if (sh.t > 0.7) {
                sh.phase = 'back';
                sh.t = 0;
              }
              break;
            case 'back':
              sh.x -= speed() * 1.2 * dt;
              break;
            case 'air': {
              const k = sh.t / AIR;
              if (sh.kind === 'bounce' && k >= 0.5) {
                sh.phase = 'fall';
                sh.t = 0;
                audio.play('boing', { vol: 0.6 });
                break;
              }
              sh.x += (110 / AIR) * dt;
              sh.y = groundY - Math.sin(clamp(k, 0, 1) * Math.PI) * 95;
              if (k >= 1) {
                sh.y = groundY;
                sh.phase = 'out';
                sh.landedAt = now;
                if (!sh.counted) tokens.push(now + T.LAND_WINDOW);
              }
              break;
            }
            case 'fall':
              sh.x -= 90 * dt;
              sh.y = Math.min(groundY, sh.y + 300 * dt);
              if (sh.y >= groundY) {
                sh.phase = 'back';
                sh.t = 0;
              }
              break;
            case 'out':
              sh.x += speed() * dt;
              break;
          }
        }
        for (let i = sheep.length - 1; i >= 0; i--) if (sheep[i].x > W + 50 || sheep[i].x < -100) sheep.splice(i, 1);
      },

      render(g) {
        const t = ctx.time;
        const sky = final() ? '#241c46' : '#3a2f6b';
        g.fillStyle = sky;
        g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(255,255,255,0.8)';
        for (let i = 0; i < 18; i++) {
          circle(g, (i * 97) % W, 40 + ((i * 53) % 220), 1.5 + (i % 3) * 0.5 + Math.sin(t * 2 + i) * 0.4);
          g.fill();
        }
        g.fillStyle = '#fff3b0';
        circle(g, W - 60, 100, 26);
        g.fill();
        g.fillStyle = '#4f8a5b';
        g.fillRect(0, groundY + 18, W, H);

        // fence
        g.fillStyle = '#c98f55';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        for (const dx of [-14, 14]) {
          rr(g, fenceX + dx - 5, groundY - 44, 10, 62, 3);
          g.fill();
          g.stroke();
        }
        rr(g, fenceX - 30, groundY - 30, 60, 9, 3);
        g.fill();
        g.stroke();
        rr(g, fenceX - 30, groundY - 8, 60, 9, 3);
        g.fill();
        g.stroke();

        for (const sh of sheep) drawSheep(g, sh, t);

        // the kid in bed with his counting bubble
        const bedY = H - 120;
        g.fillStyle = '#9fb7ff';
        rr(g, 20, bedY, W - 40, 100, 16);
        g.fill();
        g.stroke();
        const sleepy = count / goal();
        const mood: Mood = ctx.over ? (count >= goal() ? 'sleepy' : 'shock') : strikes >= 2 ? 'panic' : strikes === 1 || flash > 0 ? 'nervous' : sleepy > 0.6 ? 'sleepy' : 'neutral';
        drawBoy(g, 80, bedY + 6, 0.55, mood, { t, body: false });
        g.fillStyle = C.white;
        rr(g, 130, bedY - 70, 150, 50, 20);
        g.fill();
        g.stroke();
        text(g, `🐑 ${count}/${goal()}`, 205, bedY - 45, 22, flash > 0 ? C.red : C.ink);
        text(g, '😳'.repeat(strikes) + '·'.repeat(Math.max(0, maxStrikes() - strikes)), W - 40, bedY + 30, 16, C.ink, { align: 'right' });
        // drowsy vignette in the last seconds
        if (final() && !ctx.over) {
          g.fillStyle = `rgba(0,0,0,${0.15 + 0.1 * Math.sin(t * 2)})`;
          g.fillRect(0, 0, W, H);
        }
      },

      timeoutReason() {
        return { tag: 'sheep.slow', closeness: count / goal() };
      },

      debug() {
        return { count, strikes, pending: tokens.length };
      },
    };
  },
});

function drawSheep(g: CanvasRenderingContext2D, sh: Sheep, t: number) {
  const back = sh.phase === 'back' || sh.phase === 'fall';
  g.save();
  g.translate(sh.x, sh.y);
  if (back) g.scale(-1, 1);
  g.lineWidth = 2.5;
  g.strokeStyle = C.ink;
  // legs
  const leg = sh.phase === 'run' || sh.phase === 'out' || sh.phase === 'back' ? Math.sin(t * 20) * 4 : 0;
  g.fillStyle = C.ink;
  g.fillRect(-12 + leg, 6, 4, 14);
  g.fillRect(8 - leg, 6, 4, 14);
  // woolly body
  g.fillStyle = C.white;
  for (const [cx, cy] of [[-10, -4], [0, -8], [10, -4], [-4, 4], [6, 4]]) {
    circle(g, cx, cy, 11);
    g.fill();
  }
  ellipse(g, 0, -2, 20, 13);
  g.stroke();
  // head
  g.fillStyle = '#2d2235';
  ellipse(g, 20, -8, 8, 7);
  g.fill();
  g.fillStyle = C.white;
  circle(g, 22, -10, 2);
  g.fill();
  g.restore();
  if (sh.phase === 'hesitate') {
    text(g, '?', sh.x + 6, sh.y - 34, 20, C.yellow, { stroke: C.ink, strokeWidth: 3 });
    text(g, '💦', sh.x - 18, sh.y - 26, 12, C.white);
  }
}
