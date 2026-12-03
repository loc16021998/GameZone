/**
 * LEVEL 1 — "The Shy Button" (deceptive UI)
 *
 * The START button runs away from a finger that lands near it or moves fast.
 * Secret: hold your finger STILL somewhere and the curious button tiptoes over.
 * In-world clues: the "STAY CALM" poster, the ring that fills up around a still finger,
 * the button's eyes watching your finger.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, clamp, pick, rr, text } from '../../core/draw';
import { el, px, setTransform } from '../../ui/dom';
import { defineLevel, type LevelStrings } from '../types';
import './style.css';

interface S extends LevelStrings {
  button: string;
  done: string;
  eek: string[];
  calm: string;
  poster: string;
}

const BW = 150;
const BH = 60;

/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  CALM_NEEDED: 0.8,
  MOVE_SPEED: 95,
  APPROACH_MIN: 60,
  APPROACH_MAX: 170,
  FLEE_POWER: 750,
};

export default defineLevel<S, typeof TUNE>({
  id: '01-shy-button',
  mechanic: 'troll-ui',
  tune: TUNE,
  // the START button already dodges: keep the HUD calm here so the two tricks don't blur together
  effects: { trollUI: { dodge: false, intensity: 0.5 } },
  timeLimit: 15,
  strings: {
    vi: {
      title: 'Nút Nhút Nhát',
      instruction: 'Bấm nút BẮT ĐẦU',
      hints: [
        'Cái nút này nhút nhát lắm... đừng làm nó sợ.',
        'Thử đặt ngón tay xuống chỗ trống rồi... đứng yên.',
        'Giữ yên ngón tay ở một chỗ trống. Nút sẽ tự rón rén lại gần.',
      ],
      button: 'BẮT ĐẦU',
      done: 'Ơ... xong màn rồi à?',
      eek: ['Í!', 'Á á!', 'Đừng!', 'Sợ quá!', 'Không!'],
      calm: 'Bình tĩnh nào...',
      poster: 'BÌNH TĨNH',
    },
    en: {
      title: 'The Shy Button',
      instruction: 'Press the START button',
      hints: [
        'This button is very shy... don\'t scare it.',
        'Try putting your finger on an empty spot and... stay still.',
        'Hold your finger still on an empty spot. The button will tiptoe over.',
      ],
      button: 'START',
      done: 'Wait... is the level done?',
      eek: ['Eek!', 'Nope!', 'Yikes!', 'No no!', 'Ahh!'],
      calm: 'Calm down...',
      poster: 'STAY CALM',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, input, audio, fx, s } = ctx;
    const minX = BW / 2 + 10;
    const maxX = W - BW / 2 - 10;
    const minY = 95;
    const maxY = H - 50;

    let bx = W / 2;
    let by = H * 0.4;
    let vx = 0;
    let vy = 0;
    let calm = 0;
    let scared = 0;
    let scares = 0;
    let approaching = false;
    let won = false;

    const btn = ctx.addDom(el('div', 'l1-btn'));
    btn.innerHTML = '<div class="l1-eyes"><i><b></b></i><i><b></b></i></div>';
    const label = btn.appendChild(el('span', '', s.button));
    const pupils = Array.from(btn.querySelectorAll('b'));

    const place = () => setTransform(btn, `translate(${px(bx - BW / 2)}px, ${px(by - BH / 2)}px)`);
    place();

    const touching = () => Math.abs(input.x - bx) < BW / 2 && Math.abs(input.y - by) < BH / 2;

    function scare(px: number, py: number, power: number) {
      const dx = bx - px;
      const dy = by - py;
      const d = Math.hypot(dx, dy) || 1;
      vx += (dx / d) * power;
      vy += (dy / d) * power;
      scared = 0.6;
      calm = 0;
      scares++;
      audio.play('eek', { pitch: 0.9 + Math.random() * 0.4 });
      ctx.cue('dodge_button', { vol: 0.7 }); // the button slips away from the finger
      fx.text(bx, by - 50, pick(s.eek), C.red, 22);
    }

    ctx.on('down', (p) => {
      if (Math.hypot(p.x - bx, p.y - by) < 170) scare(p.x, p.y, T.FLEE_POWER);
    });

    return {
      update(dt) {
        scared = Math.max(0, scared - dt);
        approaching = false;

        if (!won) {
          if (input.down) {
            const dx = input.x - bx;
            const dy = input.y - by;
            const d = Math.hypot(dx, dy) || 1;
            if (input.speed > T.MOVE_SPEED) {
              calm = 0;
              if (d < 150 && scared < 0.3) scare(input.x, input.y, 520);
            } else {
              calm += dt;
            }
            if (calm > T.CALM_NEEDED && scared <= 0) {
              approaching = true;
              const sp = Math.min(T.APPROACH_MAX, T.APPROACH_MIN + (calm - T.CALM_NEEDED) * 70);
              const k = Math.min(1, dt * 5);
              vx += ((dx / d) * sp - vx) * k;
              vy += ((dy / d) * sp - vy) * k;
              if (touching()) {
                won = true;
                vx = vy = 0;
                btn.classList.add('pressed');
                label.textContent = s.done;
                audio.play('pop');
                ctx.win({ x: bx, y: by });
              }
            }
          } else {
            calm = 0;
            // nervous idle fidget
            vx += Math.sin(ctx.time * 2.3) * 14 * dt;
            vy += Math.cos(ctx.time * 1.7) * 10 * dt;
          }
        }

        if (!approaching) {
          const damp = Math.exp(-3.2 * dt);
          vx *= damp;
          vy *= damp;
        }
        bx += vx * dt;
        by += vy * dt;
        if (bx < minX) { bx = minX; vx = Math.abs(vx) * 0.7; }
        if (bx > maxX) { bx = maxX; vx = -Math.abs(vx) * 0.7; }
        if (by < minY) { by = minY; vy = Math.abs(vy) * 0.7; }
        if (by > maxY) { by = maxY; vy = -Math.abs(vy) * 0.7; }

        place();
        btn.classList.toggle('scared', scared > 0);
        btn.classList.toggle('shy', approaching);
        const tx = input.down ? input.x : W / 2;
        const ty = input.down ? input.y : H - 100;
        const a = Math.atan2(ty - (by - 30), tx - bx);
        for (const p of pupils) setTransform(p, `translate(${px(Math.cos(a) * 4)}px, ${px(Math.sin(a) * 4)}px)`);
      },

      render(g) {
        g.fillStyle = C.cream;
        g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(255,207,92,0.2)';
        for (let x = 0; x < W; x += 40) g.fillRect(x, 0, 20, H - 120);
        g.fillStyle = '#e8b77a';
        g.fillRect(0, H - 120, W, 120);
        g.fillStyle = C.ink;
        g.fillRect(0, H - 122, W, 3);

        // The clue poster.
        g.save();
        g.translate(70, 140);
        g.rotate(-0.08);
        g.lineWidth = 3;
        g.strokeStyle = C.ink;
        g.fillStyle = C.white;
        rr(g, -48, -26, 96, 52, 6);
        g.fill();
        g.stroke();
        text(g, s.poster, 0, -4, 15, C.teal);
        text(g, '🧘', 0, 15, 13, C.ink);
        g.restore();

        // Stillness ring around a held finger.
        if (input.down && !won && !ctx.over) {
          const pr = clamp(calm / T.CALM_NEEDED, 0, 1);
          g.lineWidth = 5;
          g.strokeStyle = 'rgba(45,34,53,0.15)';
          g.beginPath();
          g.arc(input.x, input.y, 38, 0, Math.PI * 2);
          g.stroke();
          g.strokeStyle = pr >= 1 ? C.green : C.teal;
          g.beginPath();
          g.arc(input.x, input.y, 38, -Math.PI / 2, -Math.PI / 2 + pr * Math.PI * 2);
          g.stroke();
          if (pr >= 1) text(g, '♥', input.x, input.y - 52 - Math.sin(ctx.time * 6) * 3, 18, C.red);
        }

        const mood: Mood = won ? 'happy' : scared > 0 ? 'panic' : approaching ? 'smug' : input.down ? 'focus' : 'neutral';
        drawBoy(g, W / 2, H - 110, 0.9, mood, { t: ctx.time, look: { x: bx, y: by } });
        if (scares >= 2 && !won) bubble(g, W / 2 + 34, H - 160, s.calm, 15);
      },

      timeoutReason() {
        const d = input.down ? Math.hypot(input.x - bx, input.y - by) : 999;
        return {
          tag: scares >= 3 ? 'trick.scared' : 'time.out',
          closeness: approaching ? clamp(1 - (d - 30) / 200, 0, 1) : 0.2,
          focus: { x: bx, y: by },
        };
      },
    };
  },
});
