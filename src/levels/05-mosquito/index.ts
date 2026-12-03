/**
 * LEVEL 5 — "Night Mosquito"  (visual misdirection + last-seconds pressure)
 *
 * Swat the mosquito 3 times without waking your baby brother (3 misses = he wakes up).
 * You can only hit it while it is LANDED. Clue: the buzzing STOPS when it lands.
 * Misdirection: the lamp throws a huge, obvious mosquito SHADOW on the wall. That's not it.
 * Last 6 seconds: it flies faster and lands for half as long.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, circle, clamp, dist, ellipse, rand, rr, text } from '../../core/draw';
import type { Vec } from '../../core/Input';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  splat: string;
  miss: string;
  shadow: string;
  awake: string;
}


/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  KILLS: 3,
  MAX_MISS: 3,
  HIT_R: 34,
  LAND: 1.1,
  LAND_LATE: 0.7,
  FLY_MIN: 1,
  FLY_MAX: 1.6,
  SPEED: 170,
  SPEED_LATE: 240,
  DIVE_SPEED: 260,
  LATE_AT: 6,
};

export default defineLevel<S, typeof TUNE>({
  id: '05-mosquito',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 20,
  strings: {
    vi: {
      title: 'Đập Muỗi Ban Đêm',
      instruction: 'Đập muỗi 3 lần. Đừng làm em thức giấc!',
      hints: [
        'Muỗi bay thì khó trúng lắm... chờ nó đậu.',
        'Nghe kỹ: tiếng vo ve TẮT là lúc nó đã đậu. Còn cái bóng to trên tường thì chỉ là bóng thôi.',
        'Đừng đuổi theo. Chờ tiếng vo ve tắt, đập con muỗi NHỎ xíu chứ đừng đập cái bóng.',
      ],
      splat: 'BÉP!',
      miss: 'Hụt!',
      shadow: 'Đó là cái bóng!',
      awake: 'OÁ OÁ OÁ!',
    },
    en: {
      title: 'Night Mosquito',
      instruction: 'Swat the mosquito 3 times. Don\'t wake the baby!',
      hints: [
        'It\'s hard to hit while it flies... wait for it to land.',
        'Listen: when the buzzing STOPS, it has landed. The big thing on the wall is just its shadow.',
        'Don\'t chase it. Wait for the silence, then swat the TINY mosquito, not the shadow.',
      ],
      splat: 'SPLAT!',
      miss: 'Miss!',
      shadow: 'That\'s the shadow!',
      awake: 'WAAAH!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const lamp = { x: 40, y: H * 0.5 };
    const baby = { x: W * 0.56, y: H * 0.66 };
    const spots: Vec[] = [
      { x: baby.x + 22, y: baby.y + 6 }, // cheek
      { x: baby.x - 60, y: baby.y + 40 }, // arm
      { x: W * 0.3, y: H * 0.26 },
      { x: W * 0.78, y: H * 0.3 },
      { x: W * 0.62, y: H * 0.42 },
    ];
    type St = 'fly' | 'land' | 'gone';
    const m = { x: W - 30, y: H * 0.3, tx: W / 2, ty: H * 0.4, st: 'fly' as St, t: 0, flyFor: 1.6, landFor: 1.1, spot: null as Vec | null };
    let kills = 0;
    let misses = 0;
    let lastShadow = false;
    let buzzT = 0;
    let tickT = 0;
    let swatAt: { x: number; y: number; t: number } | null = null;
    let glow: CanvasGradient | null = null;

    const late = () => ctx.timeLimit - ctx.time < T.LATE_AT;
    const shadowPos = () => ({ x: m.x + (m.x - lamp.x) * 0.55, y: m.y + (m.y - lamp.y) * 0.45 - 40 });

    function newFlight() {
      m.st = 'fly';
      m.t = 0;
      m.flyFor = late() ? rand(T.FLY_MIN * 0.6, T.FLY_MAX * 0.6) : rand(T.FLY_MIN, T.FLY_MAX);
      m.spot = null;
      m.tx = rand(40, W - 40);
      m.ty = rand(H * 0.18, H * 0.6);
    }

    ctx.on('down', (p) => {
      swatAt = { x: p.x, y: p.y, t: 0 };
      const d = dist(p.x, p.y, m.x, m.y);
      if (m.st === 'land' && d < T.HIT_R) {
        kills++;
        audio.play('swat');
        haptics.fire('bump');
        fx.burst(m.x, m.y, { count: 10, colors: [C.ink, C.red], speed: 160, grav: 200 });
        fx.text(m.x, m.y - 30, s.splat, C.red, 24);
        m.st = 'gone';
        m.t = 0;
        if (kills >= T.KILLS) ctx.win({ x: m.x, y: m.y });
        return;
      }
      misses++;
      ctx.cue('dodge_button'); // the mosquito dodges the swat
      const sp = shadowPos();
      lastShadow = dist(p.x, p.y, sp.x, sp.y) < 50 && d >= T.HIT_R;
      fx.text(p.x, p.y - 30, lastShadow ? s.shadow : s.miss, C.ink, 18);
      haptics.fire('tap');
      if (misses >= T.MAX_MISS) {
        audio.play('shout');
        fx.shake(8, 0.4);
        fx.text(baby.x, baby.y - 60, s.awake, C.red, 26);
        // "so close": the 3rd kill was right there
        const almost = kills === T.KILLS - 1 && m.st === 'land' && d < T.HIT_R * 1.8;
        ctx.lose({ tag: lastShadow ? 'misdirect.shadow' : 'timing.swat', closeness: almost ? 0.9 : kills / T.KILLS, focus: { x: m.x, y: m.y } });
      }
    });

    return {
      update(dt) {
        m.t += dt;
        if (swatAt) swatAt.t += dt;
        if (late() && !ctx.over) {
          tickT -= dt;
          if (tickT <= 0) {
            tickT = 1;
            audio.play('tick');
          }
        }
        if (m.st === 'gone') {
          if (m.t > 0.7) {
            m.x = Math.random() < 0.5 ? -10 : W + 10;
            m.y = rand(H * 0.2, H * 0.5);
            newFlight();
          }
          return;
        }
        if (m.st === 'land') {
          if (m.t >= m.landFor) newFlight();
          return;
        }
        // flying
        // heading to a landing spot = a fast dive, which caps the time between landings (fairness)
        const speed = m.spot ? T.DIVE_SPEED * (late() ? 1.2 : 1) : late() ? T.SPEED_LATE : T.SPEED;
        if (m.t >= m.flyFor && !m.spot) {
          // only the 3 nearest spots: no cross-room flights that eat the clock
          const near = [...spots].sort((a, b) => dist(a.x, a.y, m.x, m.y) - dist(b.x, b.y, m.x, m.y)).slice(0, 3);
          m.spot = near[Math.floor(Math.random() * near.length)];
          m.tx = m.spot.x;
          m.ty = m.spot.y;
        }
        const dx = m.tx - m.x;
        const dy = m.ty - m.y;
        const d = Math.hypot(dx, dy);
        if (d < 4) {
          if (m.spot) {
            m.st = 'land';
            m.t = 0;
            m.landFor = late() ? T.LAND_LATE : T.LAND;
          } else {
            m.tx = rand(40, W - 40);
            m.ty = rand(H * 0.18, H * 0.6);
          }
        } else {
          const step = Math.min(d, speed * dt);
          m.x += (dx / d) * step + Math.sin(ctx.time * 23) * 1.2;
          m.y += (dy / d) * step + Math.cos(ctx.time * 19) * 1.2;
        }
        buzzT -= dt;
        if (buzzT <= 0 && !ctx.over) {
          buzzT = 0.14;
          audio.play('buzz', { vol: 0.5, pitch: late() ? 1.25 : 1 });
        }
      },

      render(g) {
        const t = ctx.time;
        g.fillStyle = '#2b3566';
        g.fillRect(0, 0, W, H);
        // lamp glow
        if (!glow) {
          glow = g.createRadialGradient(lamp.x, lamp.y, 10, lamp.x, lamp.y, W);
          glow.addColorStop(0, 'rgba(255,220,140,0.55)');
          glow.addColorStop(1, 'rgba(255,220,140,0)');
        }
        g.fillStyle = glow;
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#ffd98a';
        circle(g, lamp.x, lamp.y, 16);
        g.fill();
        g.fillStyle = '#6b5a4a';
        g.fillRect(lamp.x - 3, lamp.y + 14, 6, H - lamp.y);

        // the decoy: big shadow on the wall
        if (m.st !== 'gone') {
          const sp = shadowPos();
          g.save();
          g.globalAlpha = 0.35;
          g.fillStyle = '#000';
          g.translate(sp.x, sp.y);
          g.scale(3.4, 3.4);
          drawMosquito(g, 0, 0, t, m.st === 'fly', true);
          g.restore();
        }

        // bed + baby brother
        g.fillStyle = '#e9e3ff';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, 20, baby.y - 20, W - 40, 120, 16);
        g.fill();
        g.stroke();
        g.fillStyle = C.white;
        rr(g, baby.x - 10, baby.y - 24, 90, 50, 18);
        g.fill();
        g.stroke();
        g.fillStyle = C.skin;
        ellipse(g, baby.x - 60, baby.y + 40, 26, 10);
        g.fill();
        g.stroke();
        const babyMood: Mood = ctx.over && kills < T.KILLS ? 'cry' : misses >= 2 ? 'nervous' : 'sleepy';
        drawBoy(g, baby.x + 30, baby.y, 0.55, babyMood, { t, body: false });
        g.fillStyle = '#9fb7ff';
        rr(g, 30, baby.y + 20, W - 60, 70, 14);
        g.fill();
        g.stroke();

        // the REAL mosquito (tiny)
        if (m.st !== 'gone') drawMosquito(g, m.x, m.y, t, m.st === 'fly');

        // swat flash
        if (swatAt && swatAt.t < 0.18) {
          g.strokeStyle = 'rgba(255,255,255,0.8)';
          g.lineWidth = 4;
          circle(g, swatAt.x, swatAt.y, 20 + swatAt.t * 120);
          g.stroke();
        }

        // HUD-ish: kills & wake meter
        text(g, `🦟 ${kills}/${T.KILLS}`, 16, H - 26, 20, C.white, { align: 'left', stroke: C.ink, strokeWidth: 4 });
        text(g, `😴 ${'●'.repeat(T.MAX_MISS - misses)}${'○'.repeat(misses)}`, W - 16, H - 26, 18, C.white, { align: 'right', stroke: C.ink, strokeWidth: 4 });
        if (late() && !ctx.over) {
          g.fillStyle = `rgba(255,60,60,${0.08 + 0.06 * Math.sin(t * 10)})`;
          g.fillRect(0, 0, W, H);
        }
        if (m.st === 'land' && !ctx.over && clamp(m.t, 0, 1) < 0.3) text(g, '🤫', m.x + 16, m.y - 16, 14, C.white);
      },

      timeoutReason() {
        return { tag: 'time.out', closeness: kills / T.KILLS };
      },
    };
  },
});

function drawMosquito(g: CanvasRenderingContext2D, x: number, y: number, t: number, flying: boolean, shadow = false) {
  g.save();
  g.translate(x, y);
  // wings: blurred while flying, still when landed
  g.fillStyle = shadow ? '#000' : 'rgba(220,235,255,0.75)';
  const flap = flying ? Math.sin(t * 120) * 4 : 0;
  g.beginPath();
  g.ellipse(-4, -6 - flap, 4, 7, -0.5, 0, Math.PI * 2);
  g.ellipse(4, -6 + flap, 4, 7, 0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = shadow ? '#000' : '#1c1c28';
  g.beginPath();
  g.ellipse(0, 0, 6, 2.6, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#1c1c28';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(-6, 0);
  g.lineTo(-11, 2);
  for (const lx of [-3, 0, 3]) {
    g.moveTo(lx, 1);
    g.lineTo(lx - 2, 6);
  }
  g.stroke();
  g.restore();
}
