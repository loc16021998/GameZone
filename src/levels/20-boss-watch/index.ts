/**
 * LEVEL 20 — "Đừng Nhúc Nhích Khi Sếp Nhìn" (15 s)  · timing
 *
 * HOLD anywhere to tiptoe from your desk to the emergency exit; LET GO to freeze like a statue.
 * The boss's eyes cycle: closed → eyebrow twitch (warning) → OPEN → closed.
 * Moving while the eyes are open = caught.
 * Traps:
 *   - near the exit the boss does a "double-take": eyes close… and snap open again 0.3 s later
 *     with NO twitch (once per attempt)
 *   - standing still for ~4 s in a row makes the kid sneeze ("a… a…" warning first) = caught
 *
 * Touch edge cases: walking = a finger is down (any finger, anywhere); a cancelled pointer /
 * app switch stops instantly (Input releases); a 0.15 s reaction grace after the eyes open.
 */
import { drawAdult, type AdultEyes } from '../../characters/Adult';
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, clamp, rand, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  exit: string;
  achoo: string;
  pre: string;
  caught: string;
  statue: string;
}

const TUNE = {
  SPEED: 52, // virtual px / s while holding
  CLOSED_MIN: 1.2,
  CLOSED_MAX: 2.1,
  TWITCH: 0.45, // warning before the eyes open
  OPEN_MIN: 1.1,
  OPEN_MAX: 1.7,
  GRACE: 0.15, // reaction time allowed after the eyes open
  DOUBLE_AT: 0.72, // progress after which the double-take is armed
  DOUBLE_GAP: 0.3, // eyes closed this long before snapping open again
  SNEEZE_AT: 4, // s standing still in a row
  SNEEZE_WARN: 1, // "a… a…" this long before
};

type Eye = 'closed' | 'twitch' | 'open';

export default defineLevel<S, typeof TUNE>({
  id: '20-boss-watch',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 15,
  strings: {
    vi: {
      title: 'Đừng Nhúc Nhích Khi Sếp Nhìn',
      instruction: 'GIỮ để rón rén đi, THẢ để đứng im như tượng!',
      hints: ['Lông mày sếp giật là sắp mở mắt.', 'Gần tới cửa, sếp hay "liếc hồi mã thương". Đợi thêm một nhịp.', 'Đứng im lâu quá cũng nguy: mũi cậu bé không chịu nổi bụi văn phòng.'],
      exit: 'LỐI THOÁT',
      achoo: 'HẮT XÌ!!!',
      pre: 'a… a…',
      caught: 'ĐỨNG LẠI!',
      statue: '🗿',
    },
    en: {
      title: "Don't Move When the Boss Looks",
      instruction: 'HOLD to tiptoe, LET GO to freeze like a statue!',
      hints: ["When the boss's eyebrow twitches, the eyes are about to open.", 'Near the door the boss does a double-take. Wait one more beat.', "Standing still too long is risky: the kid's nose hates office dust."],
      exit: 'EXIT',
      achoo: 'ACHOO!!!',
      pre: 'ah… ah…',
      caught: 'STOP RIGHT THERE!',
      statue: '🗿',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics, input } = ctx;
    const floor = H * 0.74;
    const startX = 56;
    const goalX = W - 58;
    let x = startX;
    let eye: Eye = 'closed';
    let eyeT = rand(T.CLOSED_MIN, T.CLOSED_MAX);
    let openFor = 0;
    let idle = 0;
    let doubleArmed = false;
    let doubleUsed = false;
    let walkT = 0;
    /** the current OPEN phase is the no-warning double-take */
    let snap = false;
    const progress = () => clamp((x - startX) / (goalX - startX), 0, 1);

    const setEye = (e: Eye, dur: number, isSnap = false) => {
      eye = e;
      snap = isSnap;
      eyeT = dur;
      if (e === 'open') {
        openFor = 0;
        audio.play('ahem', { pitch: 1.1 });
      }
    };

    return {
      update(dt) {
        if (ctx.over) return;
        // boss eye cycle
        eyeT -= dt;
        if (eye === 'open') openFor += dt;
        if (eyeT <= 0) {
          if (eye === 'closed') {
            if (doubleArmed) {
              // the double-take: snap open with no warning
              doubleArmed = false;
              doubleUsed = true;
              setEye('open', T.OPEN_MIN, true);
            } else setEye('twitch', T.TWITCH);
          } else if (eye === 'twitch') setEye('open', rand(T.OPEN_MIN, T.OPEN_MAX));
          else {
            if (!doubleUsed && progress() >= T.DOUBLE_AT) {
              doubleArmed = true;
              setEye('closed', T.DOUBLE_GAP);
            } else setEye('closed', rand(T.CLOSED_MIN, T.CLOSED_MAX));
          }
        }
        // the kid
        const walking = input.down;
        if (walking) {
          x = Math.min(goalX, x + T.SPEED * dt);
          walkT += dt;
          idle = 0;
          if (eye === 'open' && openFor > T.GRACE) {
            fx.text(W / 2, H * 0.3, s.caught, C.red, 26);
            haptics.fire('fail');
            return ctx.lose({ tag: snap ? 'boss.double' : 'boss.caught', closeness: progress(), focus: { x, y: floor - 60 } });
          }
          if (x >= goalX) {
            audio.play('ding');
            return ctx.win({ x, y: floor - 60 });
          }
        } else {
          idle += dt;
          if (idle >= T.SNEEZE_AT) {
            fx.text(x, floor - 150, s.achoo, C.red, 30);
            audio.play('sneeze');
            return ctx.lose({ tag: 'boss.sneeze', closeness: progress(), focus: { x, y: floor - 60 } });
          }
        }
      },
      render(g) {
        g.fillStyle = '#e9eef5';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#c9d3df';
        g.fillRect(0, floor, W, H - floor);
        // boss behind a big desk at the top
        const eyes: AdultEyes = eye === 'open' ? 'angry' : eye === 'twitch' ? 'grumpy' : 'closed';
        drawAdult(g, W / 2, H * 0.2, 1.05, { eyes, hair: 'dark', glasses: true, shirt: '#5b6b8a', mouth: eye === 'open' ? 'flat' : 'o' });
        g.fillStyle = '#7a5838';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, W / 2 - 110, H * 0.2 + 52, 220, 46, 8);
        g.fill();
        g.stroke();
        if (eye === 'twitch') text(g, '〰', W / 2, H * 0.2 - 58, 22, C.ink);
        if (eye === 'open') {
          // line of sight
          g.fillStyle = 'rgba(255,93,93,0.08)';
          g.beginPath();
          g.moveTo(W / 2, H * 0.22);
          g.lineTo(0, floor);
          g.lineTo(W, floor);
          g.fill();
        }
        // desk (start) + exit (goal)
        g.fillStyle = '#a87b52';
        rr(g, 14, floor - 40, 70, 40, 6);
        g.fill();
        g.stroke();
        g.fillStyle = C.green;
        rr(g, goalX - 4, floor - 120, 54, 120, 6);
        g.fill();
        g.stroke();
        text(g, s.exit, goalX + 23, floor - 132, 12, C.green);
        // track progress
        g.fillStyle = 'rgba(45,34,53,0.15)';
        rr(g, startX, floor + 24, goalX - startX, 8, 4);
        g.fill();
        g.fillStyle = C.teal;
        rr(g, startX, floor + 24, (goalX - startX) * progress(), 8, 4);
        g.fill();
        // kid: tiptoe bob when walking, statue when still
        const walking = input.down && !ctx.over;
        const bob = walking ? Math.abs(Math.sin(walkT * 9)) * 5 : 0;
        const sneezy = idle > T.SNEEZE_AT - T.SNEEZE_WARN;
        const mood: Mood = ctx.over ? 'cry' : sneezy ? 'nervous' : walking ? 'focus' : 'neutral';
        drawBoy(g, x, floor - 56 - bob, 0.62, mood, { look: { x: W / 2, y: H * 0.2 } });
        if (!walking && !ctx.over && !sneezy && idle > 0.3) text(g, s.statue, x + 26, floor - 108, 18, C.ink);
        if (sneezy && !ctx.over) bubble(g, x + 16, floor - 100, s.pre, 14);
      },
      timeoutReason() {
        return { tag: 'boss.slow', closeness: progress() };
      },
      debug: () => ({ eye, eyeT: +eyeT.toFixed(2), x: Math.round(x), progress: +progress().toFixed(2), idle: +idle.toFixed(2), doubleArmed, doubleUsed }),
    };
  },
});
