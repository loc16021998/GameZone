/**
 * LEVEL 21 — "Cân Bằng Ly Trà Sữa Full Topping" (15 s)  · physics
 *
 * The kid walks 20 m on his own, a tall bubble tea on a tray. The cup wobbles (an inverted
 * pendulum + walking bob + random nudges). TAP the LEFT half to push it left, the RIGHT half to
 * push it right. Past ±MAX_TILT it spills.
 * Traps:
 *   - near the finish, pearls bounce around inside: strong off-centre kicks
 *   - if you were TOO smooth over the middle stretch, the kid gets cocky and whistles:
 *     for the last 2 s your taps push TWICE as hard (over-correction!)
 *
 * Touch edge cases: every finger-down is one nudge (no hold-to-spam); taps right on the centre
 * line do nothing (dead zone) so a thumb resting in the middle can't push by accident.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, clamp, rand, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  meters: string;
  whistle: string;
  pearls: string;
  spill: string;
}

const TUNE = {
  LENGTH: 20, // meters
  SPEED: 1.75, // m/s → ~11.4 s
  INSTAB: 2.6, // pendulum: tilt feeds angular speed
  NOISE: 0.9, // random nudges (rad/s² scale)
  BOB: 0.5, // walking wobble
  IMPULSE: 0.62, // rad/s per tap
  DAMP: 1.5, // angular damping
  MAX_TILT: 0.61, // rad ≈ 35°
  KICK_AT: 0.75, // distance fraction where pearls start kicking
  KICK: 0.95, // pearl kick strength (rad/s)
  SMOOTH_TH: 0.1, // mean |tilt| (rad) under this between 40–80 % = "too smooth"
  SMUG_LEFT: 2, // seconds before the end when the cocky whistle starts
  DEAD: 16, // virtual px dead zone around the centre line
};

export default defineLevel<S, typeof TUNE>({
  id: '21-bubble-tea',
  mechanic: 'physics',
  tune: TUNE,
  timeLimit: 15,
  strings: {
    vi: {
      title: 'Cân Bằng Ly Trà Sữa Full Topping',
      instruction: 'Chạm TRÁI / PHẢI để giữ ly trà sữa thẳng đứng!',
      hints: ['Chạm nhẹ, đều tay. Đừng đợi ly nghiêng hẳn mới cứu.', 'Gần tới nơi, trân châu nảy lung tung: chuẩn bị tinh thần.', 'Nghe cậu bé huýt sáo là tay cậu đang "mạnh gấp đôi". Chạm nhẹ lại!'],
      meters: '{m}/{n} m',
      whistle: '♪ dễ ợt~',
      pearls: 'TRÂN CHÂU NỔI LOẠN!',
      spill: 'ĐỔ RỒI!!!',
    },
    en: {
      title: 'Balance the Loaded Bubble Tea',
      instruction: 'Tap LEFT / RIGHT to keep the bubble tea upright!',
      hints: ["Small, steady taps. Don't wait for it to lean all the way.", 'Near the end the pearls go wild: brace yourself.', 'When the kid whistles, your taps are twice as strong. Tap softer!'],
      meters: '{m}/{n} m',
      whistle: '♪ too easy~',
      pearls: 'PEARL RIOT!',
      spill: 'SPILLED!!!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s } = ctx;
    let dist = 0;
    let th = rand(-0.05, 0.05);
    let om = 0;
    let kickT = 0.6;
    let smoothSum = 0;
    let smoothN = 0;
    let smug = false;
    let t = 0;
    const total = T.LENGTH / T.SPEED;
    const frac = () => clamp(dist / T.LENGTH, 0, 1);

    ctx.on('down', (p) => {
      if (Math.abs(p.x - W / 2) < T.DEAD) return;
      const dir = p.x < W / 2 ? -1 : 1;
      om += dir * T.IMPULSE * (smug ? 2 : 1);
      audio.play('tap', { pitch: dir < 0 ? 0.9 : 1.1 });
    });

    return {
      update(dt) {
        if (ctx.over) return;
        t += dt;
        dist += T.SPEED * dt;
        const f = frac();
        // physics: unstable pendulum + bob + noise + damping
        om += (Math.sin(th) * T.INSTAB + (Math.random() - 0.5) * 2 * T.NOISE + Math.sin(t * 9) * T.BOB) * dt;
        om -= om * T.DAMP * dt;
        th += om * dt;
        // smoothness check over the middle stretch → cocky whistle for the last 2 s
        if (f > 0.4 && f < 0.8) {
          smoothSum += Math.abs(th) * dt;
          smoothN += dt;
        }
        if (!smug && total - t <= T.SMUG_LEFT && smoothN > 0 && smoothSum / smoothN < T.SMOOTH_TH) {
          smug = true;
          audio.play('sparkle');
        }
        // pearl riot near the end
        if (f >= T.KICK_AT) {
          kickT -= dt;
          if (kickT <= 0) {
            kickT = rand(0.55, 0.95);
            om += (Math.random() < 0.5 ? -1 : 1) * T.KICK * rand(0.6, 1);
            audio.play('pop', { pitch: rand(1.2, 1.6), vol: 0.6 });
          }
        }
        if (Math.abs(th) > T.MAX_TILT) {
          fx.text(W / 2, H * 0.3, s.spill, C.red, 32);
          ctx.cue('physics_wobble'); // the cup tips over (the engine adds the loss buzz)
          return ctx.lose({ tag: f >= T.KICK_AT ? 'tea.pearls' : smug ? 'tea.smug' : 'tea.spill', closeness: f, focus: { x: W / 2, y: H * 0.45 } });
        }
        if (dist >= T.LENGTH) {
          audio.play('ding');
          ctx.win({ x: W / 2, y: H * 0.45 });
        }
      },
      render(g) {
        g.fillStyle = '#fff1e0';
        g.fillRect(0, 0, W, H);
        // scrolling sidewalk
        const ground = H * 0.82;
        g.fillStyle = '#d9c3a5';
        g.fillRect(0, ground, W, H - ground);
        g.strokeStyle = 'rgba(45,34,53,0.25)';
        g.lineWidth = 3;
        const off = (dist * 60) % 60;
        for (let x = -off; x < W; x += 60) {
          g.beginPath();
          g.moveTo(x, ground + 10);
          g.lineTo(x + 30, ground + 10);
          g.stroke();
        }
        // touch halves (the honest clue)
        g.fillStyle = 'rgba(92,184,255,0.07)';
        g.fillRect(0, 0, W / 2 - T.DEAD, H);
        g.fillStyle = 'rgba(255,93,93,0.06)';
        g.fillRect(W / 2 + T.DEAD, 0, W / 2 - T.DEAD, H);
        text(g, '◀', 30, H * 0.5, 30, 'rgba(45,34,53,0.25)');
        text(g, '▶', W - 30, H * 0.5, 30, 'rgba(45,34,53,0.25)');
        // kid + tray + cup (rotates around the tray)
        const mood: Mood = ctx.over && dist < T.LENGTH ? 'cry' : smug ? 'smug' : Math.abs(th) > 0.35 ? 'panic' : 'focus';
        drawBoy(g, W / 2, ground - 60, 0.85, mood);
        const trayY = ground - 132;
        g.fillStyle = '#9aa4b1';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, W / 2 - 50, trayY, 100, 10, 5);
        g.fill();
        g.stroke();
        g.save();
        g.translate(W / 2, trayY);
        g.rotate(th);
        // cup
        g.fillStyle = '#f3dcc0';
        g.beginPath();
        g.moveTo(-28, 0);
        g.lineTo(-34, -130);
        g.lineTo(34, -130);
        g.lineTo(28, 0);
        g.closePath();
        g.fill();
        g.stroke();
        // pearls
        g.fillStyle = '#3b2a20';
        for (let i = 0; i < 9; i++) {
          const px = -20 + (i % 5) * 10 + (frac() >= T.KICK_AT ? Math.sin(t * 20 + i) * 3 : 0);
          const py = -10 - Math.floor(i / 5) * 9 - (frac() >= T.KICK_AT ? Math.abs(Math.sin(t * 13 + i * 2)) * 14 : 0);
          g.beginPath();
          g.arc(px, py, 4.5, 0, Math.PI * 2);
          g.fill();
        }
        // lid + straw
        g.fillStyle = C.white;
        rr(g, -38, -142, 76, 14, 7);
        g.fill();
        g.stroke();
        g.fillStyle = C.red;
        rr(g, 4, -196, 9, 58, 4);
        g.fill();
        g.stroke();
        g.restore();
        // tilt meter
        const k = clamp(th / T.MAX_TILT, -1, 1);
        g.fillStyle = 'rgba(45,34,53,0.12)';
        rr(g, W / 2 - 90, 70, 180, 12, 6);
        g.fill();
        g.fillStyle = Math.abs(k) > 0.7 ? C.red : C.teal;
        g.beginPath();
        g.arc(W / 2 + k * 84, 76, 9, 0, Math.PI * 2);
        g.fill();
        text(g, s.meters.replace('{m}', String(Math.floor(dist))).replace('{n}', String(T.LENGTH)), W / 2, 100, 15, C.ink);
        if (frac() >= T.KICK_AT && frac() < T.KICK_AT + 0.06) text(g, s.pearls, W / 2, H * 0.24, 18, C.red);
        if (smug && !ctx.over) bubble(g, W / 2 + 40, ground - 150, s.whistle, 15);
      },
      timeoutReason() {
        return { tag: 'tea.slow', closeness: frac() };
      },
      debug: () => ({ tilt: +th.toFixed(3), omega: +om.toFixed(3), dist: +dist.toFixed(2), smug }),
    };
  },
});
