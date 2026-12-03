/**
 * LEVEL 3 — "Pho for Grandpa" (ironic physics)
 *
 * Drag anywhere to walk the kid right. He carries a wobbly tower of 3 bowls
 * (a damped spring-pendulum): accelerate or brake hard and it tips over.
 * Troubles on the way: a cat that sits in the path (wait for it!) and a
 * slippery puddle right before the table (go extra slow).
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, circle, clamp, ellipse, rand, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  wet: string;
  meow: string;
  catHit: string;
  thanks: string;
  noo: string;
}

// Physics tuning
const SPRING_K = 30; // how strongly the kid re-balances the tower
const SPRING_C = 3.6; // tower damping
const WALK_K = 70; // kid follows the finger like a spring
const MAX_ACC = 2600;

interface Bowl { x: number; y: number; vx: number; vy: number; rot: number; vr: number; landed: boolean }

/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  INERTIA: 0.022,
  DRAG: 0.0008,
  FALL_ANGLE: 0.62,
  CAT_SIT: 2.2,
  PUDDLE_WOBBLE: 0.2,
};

export default defineLevel<S, typeof TUNE>({
  id: '03-pho-delivery',
  mechanic: 'physics',
  tune: TUNE,
  // flying pho deserves a bigger shake and closer zoom
  effects: { nearMiss: { shake: 11, zoom: 1.6, slowTime: 1.1 } },
  timeLimit: 18,
  strings: {
    vi: {
      title: 'Bưng Phở Cho Ông',
      instruction: 'Kéo để mang phở tới bàn ông',
      hints: [
        'Phở nóng lắm, đi từ từ thôi.',
        'Con mèo rồi sẽ tự đi. Đợi nó một chút.',
        'Kéo thật chậm và đều tay, đứng chờ mèo đi, qua vũng nước càng chậm hơn nữa.',
      ],
      wet: 'SÀN ƯỚT',
      meow: 'Meo?',
      catHit: 'MEOOO!!',
      thanks: 'Ngoan quá!',
      noo: 'Phở của ông!',
    },
    en: {
      title: 'Pho for Grandpa',
      instruction: 'Drag to carry the pho to Grandpa',
      hints: [
        'Hot soup. Slow and steady.',
        'The cat will leave on its own. Give it a moment.',
        'Drag very slowly and evenly, wait for the cat, and go even slower over the puddle.',
      ],
      wet: 'WET FLOOR',
      meow: 'Meow?',
      catHit: 'MROWW!!',
      thanks: 'Good boy!',
      noo: 'My pho!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s } = ctx;
    const FLOOR = Math.round(H * 0.7);
    const START_X = 55;
    const TABLE_X = W - 70;
    const WIN_X = TABLE_X - 40;
    const CAT_TRIGGER = 105;
    const CAT_X = 178;
    const PUDDLE = { x0: 222, x1: 268 };

    let x = START_X;
    let v = 0;
    let acc = 0;
    let target = START_X;
    let dragging = false;
    let dragBase = 0;
    let th = 0;
    let thv = 0;
    let fallen = false;
    let won = false;
    let walked = 0;
    const bowls: Bowl[] = [];

    type CatState = 'hidden' | 'warn' | 'in' | 'sit' | 'out' | 'gone';
    const cat = { state: 'hidden' as CatState, t: 0, x: CAT_X + 40, alpha: 0 };

    ctx.on('down', (p) => {
      dragging = true;
      dragBase = x - p.x;
    });
    ctx.on('move', (p) => {
      if (dragging) target = clamp(p.x + dragBase, START_X - 10, WIN_X + 10);
    });
    ctx.on('up', () => {
      if (!dragging) return;
      dragging = false;
      // Stopping abruptly throws the tower forward. Lifting your finger mid-run is not a shortcut.
      thv += v * 0.006;
      target = x;
    });

    const pivotY = () => FLOOR - 140;

    function bowlPos(i: number) {
      const a = th * (1 + 0.3 * i);
      const h = 10 + i * 18;
      return { x: x + Math.sin(a) * h, y: pivotY() - Math.cos(a) * h };
    }

    function fall(cause: 'spill' | 'cat') {
      if (fallen) return;
      fallen = true;
      const dir = Math.sign(th) || 1;
      for (let i = 0; i < 3; i++) {
        const p = bowlPos(i);
        bowls.push({ x: p.x, y: p.y, vx: dir * rand(60, 220) + v * 0.5, vy: -rand(220, 420), rot: 0, vr: dir * rand(4, 9), landed: false });
      }
      audio.play('crash');
      fx.shake(10, 0.4);
      const closeness = clamp((x - START_X) / (WIN_X - START_X), 0, 1);
      ctx.lose({ tag: cause === 'cat' ? 'physics.cat' : 'physics.spill', closeness, focus: { x, y: pivotY() } });
    }

    function updateCat(dt: number) {
      cat.t += dt;
      switch (cat.state) {
        case 'hidden':
          if (x > CAT_TRIGGER) { cat.state = 'warn'; cat.t = 0; audio.play('meow'); }
          break;
        case 'warn':
          if (cat.t > 0.7) { cat.state = 'in'; cat.t = 0; }
          break;
        case 'in':
          cat.alpha = clamp(cat.t / 0.4, 0, 1);
          cat.x = CAT_X + 40 * (1 - cat.alpha);
          if (cat.t > 0.4) { cat.state = 'sit'; cat.t = 0; }
          break;
        case 'sit':
          if (cat.t > T.CAT_SIT) { cat.state = 'out'; cat.t = 0; audio.play('meow', { vol: 0.5 }); }
          break;
        case 'out':
          // slips back out through the door
          cat.x = CAT_X + cat.t * 120;
          cat.alpha = clamp(1 - cat.t / 0.5, 0, 1);
          if (cat.t > 0.5) cat.state = 'gone';
          break;
      }
      const solid = cat.state === 'in' || cat.state === 'sit';
      if (solid && !fallen && Math.abs(x + 14 - cat.x) < 26) {
        fx.text(cat.x, FLOOR - 50, s.catHit, C.red, 22);
        audio.play('meow', { vol: 1.2 });
        thv += 6 * (Math.sign(th) || 1);
        v = -80;
        fall('cat');
      }
    }

    return {
      update(dt) {
        if (!fallen && !won) {
          const inPuddle = x > PUDDLE.x0 && x < PUDDLE.x1;
          const damp = 2 * Math.sqrt(WALK_K) * (inPuddle ? 0.35 : 1);
          const prevV = v;
          if (dragging) acc = WALK_K * (target - x) - damp * v;
          else acc = -damp * 2.2 * v;
          acc = clamp(acc, -MAX_ACC, MAX_ACC);
          v += acc * dt;
          x += v * dt;
          walked += Math.abs(v * dt);
          const realAcc = (v - prevV) / Math.max(dt, 1e-4);

          // tower = damped inverted spring; acceleration makes it lag behind
          const tha = -SPRING_K * th - SPRING_C * thv - (T.INERTIA * realAcc + T.DRAG * v * Math.abs(v));
          thv += tha * dt;
          // slippery: random wobble proportional to walking speed
          if (inPuddle) thv += (Math.random() - 0.5) * Math.abs(v) * T.PUDDLE_WOBBLE * dt;
          th += thv * dt;

          updateCat(dt);
          if (Math.abs(th) > T.FALL_ANGLE) fall('spill');
          else if (x >= WIN_X) {
            won = true;
            audio.play('pop');
            fx.text(TABLE_X, FLOOR - 170, s.thanks, C.teal, 24);
            ctx.win({ x: TABLE_X, y: FLOOR - 100 });
          }
        } else if (fallen) {
          th += Math.sign(th || 1) * dt * 3;
        }

        for (const b of bowls) {
          if (b.landed) continue;
          b.vy += 1400 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.rot += b.vr * dt;
          if (b.y > FLOOR - 6) {
            b.y = FLOOR - 6;
            b.landed = true;
            fx.burst(b.x, b.y, { count: 10, colors: ['#f4a259', '#ffd29a', C.white], speed: 200, dir: -Math.PI / 2, spread: 1.2 });
            audio.play('pop', { pitch: 0.6 });
          }
        }
      },

      render(g) {
        const t = ctx.time;
        // wall + floor
        g.fillStyle = '#ffe9c7';
        g.fillRect(0, 0, W, FLOOR);
        g.fillStyle = 'rgba(217,160,102,0.25)';
        for (let y = 80; y < FLOOR; y += 36) g.fillRect(0, y, W, 2);
        g.fillStyle = C.wood;
        g.fillRect(0, FLOOR, W, H - FLOOR);
        g.fillStyle = C.ink;
        g.fillRect(0, FLOOR - 2, W, 3);
        g.lineWidth = 3;
        g.strokeStyle = C.ink;

        // stove (left)
        g.fillStyle = '#c7cbd6';
        rr(g, -10, FLOOR - 110, 46, 110, 6);
        g.fill();
        g.stroke();
        g.fillStyle = '#8d93a3';
        rr(g, -6, FLOOR - 128, 38, 20, 4);
        g.fill();
        g.stroke();

        // door where the cat comes from
        const shake = cat.state === 'warn' ? Math.sin(t * 60) * 2 : 0;
        g.fillStyle = '#b5774a';
        rr(g, CAT_X - 26 + shake, FLOOR - 120, 52, 118, 6);
        g.fill();
        g.stroke();
        g.fillStyle = C.yellow;
        circle(g, CAT_X + 16 + shake, FLOOR - 60, 4);
        g.fill();
        if (cat.state === 'warn') bubble(g, CAT_X + 10, FLOOR - 126, s.meow, 14);

        // puddle + wet-floor sign
        g.fillStyle = 'rgba(92,184,255,0.45)';
        ellipse(g, (PUDDLE.x0 + PUDDLE.x1) / 2, FLOOR + 10, (PUDDLE.x1 - PUDDLE.x0) / 2 + 6, 7);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.8)';
        ellipse(g, PUDDLE.x0 + 14, FLOOR + 8, 6, 2);
        g.fill();
        g.save();
        g.translate(PUDDLE.x0 - 2, FLOOR - 4);
        g.fillStyle = C.yellow;
        g.beginPath();
        g.moveTo(-16, 0);
        g.lineTo(0, -40);
        g.lineTo(16, 0);
        g.closePath();
        g.fill();
        g.stroke();
        text(g, '!', 0, -14, 20, C.ink);
        g.restore();
        text(g, s.wet, PUDDLE.x0 - 2, FLOOR + 26, 11, C.ink);

        // grandpa behind the table
        drawAdult(g, TABLE_X + 18, FLOOR - 128, 0.62, {
          hair: 'gray', beard: true, glasses: true, shirt: '#9b8cff',
          eyes: fallen ? 'shock' : won ? 'happy' : 'open', mouth: fallen ? 'open' : 'smile',
        });
        if (fallen) bubble(g, TABLE_X - 40, FLOOR - 170, s.noo, 14);
        g.fillStyle = '#a0603a';
        rr(g, TABLE_X - 30, FLOOR - 70, W - TABLE_X + 40, 14, 4);
        g.fill();
        g.stroke();
        g.fillRect(TABLE_X - 22, FLOOR - 56, 8, 56);
        g.fillRect(W - 12, FLOOR - 56, 8, 56);
        if (won) for (let i = 0; i < 3; i++) drawBowl(g, TABLE_X - 6 + i * 22, FLOOR - 70, t);

        // cat
        if (cat.state === 'in' || cat.state === 'sit' || cat.state === 'out') {
          g.globalAlpha = cat.alpha;
          drawCat(g, cat.x, FLOOR, t, cat.state === 'sit');
          g.globalAlpha = 1;
        }

        // the kid: legs, body, arms, tower
        const hy = FLOOR - 92;
        const step = Math.sin(walked * 0.12) * 6;
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(x - 8, FLOOR - 32);
        g.lineTo(x - 10 + step, FLOOR);
        g.moveTo(x + 8, FLOOR - 32);
        g.lineTo(x + 10 - step, FLOOR);
        g.stroke();
        const mood: Mood = fallen ? 'shock' : won ? 'happy' : Math.abs(th) > 0.35 ? 'panic' : Math.abs(th) > 0.15 ? 'nervous' : dragging ? 'focus' : 'neutral';
        drawBoy(g, x, hy, 0.75, mood, { t });
        if (!fallen) {
          g.lineWidth = 5;
          g.strokeStyle = C.ink;
          g.beginPath();
          g.moveTo(x - 20, hy + 34);
          g.lineTo(x - 24 + th * 30, pivotY() + 4);
          g.moveTo(x + 20, hy + 34);
          g.lineTo(x + 24 + th * 30, pivotY() + 4);
          g.stroke();
          if (!won) {
            g.save();
            g.translate(x, pivotY());
            g.rotate(th);
            g.fillStyle = '#c7cbd6';
            g.lineWidth = 3;
            rr(g, -30, -2, 60, 6, 3);
            g.fill();
            g.stroke();
            for (let i = 0; i < 3; i++) {
              if (i > 0) g.rotate(th * 0.3);
              drawBowl(g, 0, -2, t);
              g.translate(0, -18);
            }
            g.restore();
          }
        }
        for (const b of bowls) {
          g.save();
          g.translate(b.x, b.y);
          g.rotate(b.rot);
          drawBowl(g, 0, 8, t);
          g.restore();
        }
      },

      timeoutReason() {
        return { tag: 'time.out', closeness: clamp((x - START_X) / (WIN_X - START_X), 0, 1), focus: { x, y: pivotY() } };
      },
    };
  },
});

/** A bowl of pho whose bottom sits at (x, y). */
function drawBowl(g: CanvasRenderingContext2D, x: number, y: number, t: number) {
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  g.fillStyle = C.white;
  g.beginPath();
  g.moveTo(x - 22, y - 16);
  g.lineTo(x + 22, y - 16);
  g.quadraticCurveTo(x + 20, y + 1, x, y + 1);
  g.quadraticCurveTo(x - 20, y + 1, x - 22, y - 16);
  g.fill();
  g.stroke();
  g.fillStyle = '#f4a259';
  ellipse(g, x, y - 16, 20, 4);
  g.fill();
  g.strokeStyle = C.blue;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x - 17, y - 9);
  g.lineTo(x + 17, y - 9);
  g.stroke();
  g.strokeStyle = 'rgba(45,34,53,0.25)';
  g.beginPath();
  const w = Math.sin(t * 4 + x) * 3;
  g.moveTo(x - 6, y - 22);
  g.quadraticCurveTo(x - 6 + w, y - 28, x - 6, y - 34);
  g.moveTo(x + 6, y - 22);
  g.quadraticCurveTo(x + 6 - w, y - 28, x + 6, y - 34);
  g.stroke();
}

function drawCat(g: CanvasRenderingContext2D, x: number, floor: number, t: number, sitting: boolean) {
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  g.fillStyle = '#ff9f43';
  // tail
  g.beginPath();
  g.moveTo(x + 14, floor - 10);
  g.quadraticCurveTo(x + 34, floor - 20 + Math.sin(t * 4) * 6, x + 28, floor - 40);
  g.stroke();
  // body
  ellipse(g, x, floor - 16, 20, 16);
  g.fill();
  g.stroke();
  // head
  circle(g, x - 10, floor - 38, 13);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(x - 21, floor - 44);
  g.lineTo(x - 19, floor - 58);
  g.lineTo(x - 11, floor - 50);
  g.moveTo(x - 9, floor - 50);
  g.lineTo(x - 1, floor - 58);
  g.lineTo(x + 1, floor - 44);
  g.fill();
  g.stroke();
  g.fillStyle = C.ink;
  if (sitting && Math.sin(t * 3) > 0) {
    // licking paw, eyes closed
    g.beginPath();
    g.moveTo(x - 17, floor - 40);
    g.lineTo(x - 13, floor - 40);
    g.moveTo(x - 7, floor - 40);
    g.lineTo(x - 3, floor - 40);
    g.stroke();
    g.fillStyle = '#ff9f43';
    circle(g, x - 14, floor - 28, 5);
    g.fill();
    g.stroke();
  } else {
    circle(g, x - 15, floor - 40, 2);
    g.fill();
    circle(g, x - 5, floor - 40, 2);
    g.fill();
  }
}
