/**
 * LEVEL 7 — "Pet the Cat"  (rule change trap + visual lure + last-seconds rule)
 *
 * SWIPE along the fur (head → tail, left → right) to fill the purr meter.
 * Against the fur = strike (3 strikes = scratched).
 * Trap: twice the cat rolls onto its back showing a fluffy, sparkly belly. TOUCHING IT = scratched.
 *   Tells before/while it happens: it stretches ("Mrrr?"), the purring stops, the tail lashes.
 * Last 5 seconds: the cat gets sleepy. Only SLOW strokes count; fast ones are a strike.
 */
import { C, circle, clamp, ellipse, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  wrongWay: string;
  belly: string;
  stretch: string;
  tooFast: string;
  sleepy: string;
}

const BELLY_AT = [0.35, 0.7];

type CatState = 'side' | 'stretch' | 'belly';

/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  STROKE_PX: 900,
  PRE_ROLL: 0.6,
  BELLY_TIME: 2.6,
  MAX_STRIKES: 3,
  AGAINST_PX: 70,
  SLOW_SPEED: 380,
  SLEEPY_AT: 5,
};

export default defineLevel<S, typeof TUNE>({
  id: '07-pet-cat',
  mechanic: 'rules',
  tune: TUNE,
  timeLimit: 20,
  strings: {
    vi: {
      title: 'Vuốt Ve Mèo',
      instruction: 'VUỐT xuôi lông mèo (từ đầu tới đuôi)',
      hints: [
        'Mèo có những chỗ... không nên sờ.',
        'Khi mèo duỗi người rồi lật ngửa thì BỎ TAY RA. Cái bụng lấp lánh là bẫy.',
        'Vuốt trái → phải trên lưng. Mèo lật ngửa thì chờ nó nằm lại. 5 giây cuối vuốt thật chậm.',
      ],
      wrongWay: 'Ngược lông! 😾',
      belly: 'BẪY ĐÓ! 😼',
      stretch: 'Mrrr...?',
      tooFast: 'Mạnh tay quá!',
      sleepy: 'nhẹ thôi... 💤',
    },
    en: {
      title: 'Pet the Cat',
      instruction: 'SWIPE along the fur (head to tail)',
      hints: [
        'Cats have places you... shouldn\'t touch.',
        'When it stretches and rolls over, HANDS OFF. The sparkly belly is a trap.',
        'Stroke left → right on its back. When it rolls over, wait. Last 5 s: stroke slowly.',
      ],
      wrongWay: 'Wrong way! 😾',
      belly: 'IT\'S A TRAP! 😼',
      stretch: 'Mrrr...?',
      tooFast: 'Too rough!',
      sleepy: 'gently... 💤',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, input, audio, fx, s, haptics } = ctx;
    const cx = W / 2 + 10;
    const cy = Math.round(H * 0.52);
    const RX = 118;
    const RY = 50;
    let meter = 0;
    let strikes = 0;
    let state: CatState = 'side';
    let stateT = 0;
    let rollsDone = 0;
    let stroking = false;
    let lastX = 0;
    let against = 0;
    let struck = false;
    let purrAt = 0;
    let bellyMoved = 0;
    let scratched = false;

    const onCat = (x: number, y: number) => ((x - cx) / (RX + 10)) ** 2 + ((y - cy) / (RY + 16)) ** 2 <= 1;
    const sleepy = () => ctx.timeLimit - ctx.time < T.SLEEPY_AT;

    function strike(msg: string) {
      strikes++;
      struck = true;
      audio.play('hiss');
      haptics.fire('bump');
      fx.text(cx, cy - 80, msg, C.red, 22);
      fx.shake(4, 0.2);
      if (strikes >= T.MAX_STRIKES) scratch('rules.cat');
    }

    function scratch(tag: string) {
      if (scratched) return;
      scratched = true;
      audio.play('hiss', { vol: 1.4 });
      audio.play('slip');
      fx.shake(10, 0.4);
      fx.burst(input.x, input.y, { count: 12, colors: [C.red, C.white], speed: 220, grav: 0, life: 0.4 });
      ctx.lose({ tag, closeness: meter, focus: { x: cx, y: cy } });
    }

    ctx.on('down', (p) => {
      if (!onCat(p.x, p.y)) return;
      if (state === 'belly') return scratch('rules.belly');
      stroking = true;
      lastX = p.x;
      against = 0;
      struck = false;
    });
    ctx.on('move', (p) => {
      if (state === 'belly') {
        if (input.down && onCat(p.x, p.y)) {
          bellyMoved += Math.abs(p.x - lastX);
          lastX = p.x;
          if (bellyMoved > 25) scratch('rules.belly');
        }
        return;
      }
      if (!stroking) return;
      const dx = p.x - lastX;
      lastX = p.x;
      if (!onCat(p.x, p.y)) return;
      if (dx > 0) {
        if (sleepy() && input.speed > T.SLOW_SPEED) {
          if (!struck) strike(s.tooFast);
          return;
        }
        meter = Math.min(1, meter + dx / T.STROKE_PX);
        if (meter - purrAt > 0.08) {
          purrAt = meter;
          audio.play('purr');
          haptics.fire('tap');
        }
        if (meter >= 1) ctx.win({ x: cx, y: cy });
      } else {
        against += -dx;
        if (against > T.AGAINST_PX && !struck) strike(s.wrongWay);
      }
    });
    ctx.on('up', () => (stroking = false));

    return {
      update(dt) {
        stateT += dt;
        if (ctx.over) return;
        if (state === 'side' && rollsDone < BELLY_AT.length && meter >= BELLY_AT[rollsDone]) {
          state = 'stretch';
          stateT = 0;
          audio.play('meow', { vol: 0.6 });
          fx.text(cx - 100, cy - 70, s.stretch, C.ink, 18);
        } else if (state === 'stretch' && stateT >= T.PRE_ROLL) {
          state = 'belly';
          stateT = 0;
          rollsDone++;
          stroking = false; // the current stroke ends: only a NEW touch / movement on the belly counts
          bellyMoved = 0;
          lastX = input.x;
          audio.play('flip', { pitch: 0.7 });
        } else if (state === 'belly' && stateT >= T.BELLY_TIME) {
          state = 'side';
          stateT = 0;
          audio.play('purr');
        }
      },

      render(g) {
        const t = ctx.time;
        g.fillStyle = '#fbe9d7';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#e8c9a6';
        g.fillRect(0, H * 0.7, W, H);
        g.fillStyle = '#c8607a';
        ellipse(g, cx, cy + 66, 160, 30);
        g.fill();

        drawCat(g, cx, cy, RX, RY, state, stateT, t, sleepy(), scratched);

        // direction guide on the back
        if (state === 'side' && !ctx.over && meter < 0.25) {
          g.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5);
          text(g, '→ → →', cx + 10, cy - 64, 22, C.ink);
          g.globalAlpha = 1;
        }
        if (state === 'belly' && !ctx.over) {
          text(g, '✨', cx - 30 + Math.sin(t * 7) * 6, cy - 10, 22, C.yellow);
          text(g, '✨', cx + 34, cy + 4 + Math.cos(t * 6) * 6, 18, C.yellow);
        }
        if (scratched) {
          g.strokeStyle = C.red;
          g.lineWidth = 4;
          for (let i = 0; i < 3; i++) {
            g.beginPath();
            g.moveTo(cx - 40 + i * 18, cy - 120);
            g.lineTo(cx - 10 + i * 18, cy - 50);
            g.stroke();
          }
          text(g, s.belly, cx, cy - 140, 24, C.red, { stroke: C.white });
        }
        if (sleepy() && !ctx.over) text(g, s.sleepy, cx, cy - 100, 18, C.purple, { stroke: C.white });

        // purr meter + strikes
        g.fillStyle = C.white;
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, 50, H - 70, W - 100, 18, 9);
        g.fill();
        g.stroke();
        g.fillStyle = '#ff8fb1';
        if (meter > 0) {
          rr(g, 53, H - 67, (W - 106) * clamp(meter, 0, 1), 12, 6);
          g.fill();
        }
        // where the belly-up happens
        for (const b of BELLY_AT) g.fillRect(50 + (W - 100) * b - 1, H - 76, 3, 30);
        text(g, '💗', 32, H - 61, 18, C.ink);
        text(g, '😾'.repeat(strikes) + '·'.repeat(Math.max(0, Math.round(T.MAX_STRIKES) - strikes)), W / 2, H - 34, 18, C.ink);
      },

      timeoutReason() {
        return { tag: 'time.out', closeness: meter };
      },
    };
  },
});

function drawCat(
  g: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number,
  state: CatState, st: number, t: number, sleepy: boolean, angry: boolean,
) {
  const ORANGE = '#ff9f43';
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  const belly = state === 'belly';
  const stretch = state === 'stretch' ? Math.sin(Math.min(1, st / 0.6) * Math.PI) : 0;

  // tail (lashing fast when belly-up = warning)
  const lash = belly ? Math.sin(t * 18) * 22 : Math.sin(t * 2) * 10;
  g.beginPath();
  g.moveTo(cx + rx - 10, cy);
  g.quadraticCurveTo(cx + rx + 40, cy - 20 + lash, cx + rx + 30, cy - 60 + lash);
  g.lineWidth = 12;
  g.strokeStyle = ORANGE;
  g.stroke();
  g.lineWidth = 3;
  g.strokeStyle = C.ink;

  // body
  g.fillStyle = ORANGE;
  ellipse(g, cx, cy, rx + stretch * 14, ry - stretch * 4);
  g.fill();
  g.stroke();
  if (belly) {
    g.fillStyle = '#fff1dc';
    ellipse(g, cx, cy + 6, rx * 0.7, ry * 0.7);
    g.fill();
    // paws in the air
    g.fillStyle = ORANGE;
    for (const px of [-50, -20, 30, 60]) {
      g.beginPath();
      g.ellipse(cx + px, cy - ry - 6, 10, 16, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  } else {
    // stripes on the back
    g.strokeStyle = '#d9772a';
    g.lineWidth = 5;
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(cx + i * 34, cy - ry + 4);
      g.lineTo(cx + i * 34 + 10, cy - ry + 22);
      g.stroke();
    }
    g.lineWidth = 3;
    g.strokeStyle = C.ink;
  }

  // head
  const hx = cx - rx + 6 - stretch * 12;
  const hy = cy - 14;
  g.fillStyle = ORANGE;
  for (const sx of [-1, 1]) {
    const flat = belly || angry ? 0.5 : 1; // ears go flat = danger
    g.beginPath();
    g.moveTo(hx + sx * 14, hy - 26);
    g.lineTo(hx + sx * 30, hy - 26 - 22 * flat);
    g.lineTo(hx + sx * 34, hy - 8);
    g.closePath();
    g.fill();
    g.stroke();
  }
  circle(g, hx, hy, 38);
  g.fill();
  g.stroke();
  g.fillStyle = C.ink;
  if (angry) {
    for (const ex of [-14, 14]) {
      g.beginPath();
      g.moveTo(hx + ex - 7, hy - 8);
      g.lineTo(hx + ex + 7, hy - 2);
      g.stroke();
    }
  } else if (sleepy || (!belly && state === 'side')) {
    // content, half-closed eyes
    for (const ex of [-14, 14]) {
      g.beginPath();
      g.arc(hx + ex, hy - 4, 6, 0.1 * Math.PI, 0.9 * Math.PI);
      g.stroke();
    }
  } else {
    // wide, suspicious eyes (stretch / belly)
    for (const ex of [-14, 14]) {
      g.fillStyle = '#c8f56a';
      circle(g, hx + ex, hy - 4, 8);
      g.fill();
      g.stroke();
      g.fillStyle = C.ink;
      g.fillRect(hx + ex - 1.5, hy - 11, 3, 14);
    }
  }
  g.fillStyle = '#ff8fb1';
  circle(g, hx, hy + 8, 4);
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 1.5;
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.moveTo(hx + sx * 10, hy + 10);
    g.lineTo(hx + sx * 40, hy + 4);
    g.moveTo(hx + sx * 10, hy + 14);
    g.lineTo(hx + sx * 40, hy + 18);
    g.stroke();
  }
  g.lineWidth = 3;
}
