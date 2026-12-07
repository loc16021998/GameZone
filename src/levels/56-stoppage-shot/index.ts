/**
 * LEVEL 56 — "Phút Bù Giờ Căng Não" (16 s)  · timing  · content update v1.2 (4/4)
 *
 * 90+3', one goal to equalise. HOLD "GIỮ ĐỂ SÚT" to charge the shot, LET GO while the power is in the GREEN band.
 * Too soft → the keeper catches it; too hard → over the bar. Every miss costs ~1 s (the ball comes back); the stoppage
 * clock (90:00 → 93:00) is the level's time limit.
 *
 * The trick (one): the cues lie. The crowd roars "SÚT ĐI!!" while the power is still weak (≈ 30–45 %), and past the
 * band the bar blazes "MAX 🔥" like a reward. Only the green band on the bar is the truth.
 *
 * Fair: the band never moves (62–78 %), the charge speed never changes; a cancelled touch (app switch) is never a shot;
 * lifting the finger outside the button still shoots (no stuck hold).
 * Near miss: time runs out right after a shot that missed the band by ≤ 5 % ("Dội cột dọc!" / "Chạm tay thủ môn!").
 * Tags: kick.weak · kick.over · kick.slow (the time-out tag says how the LAST shot missed)
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  hold: string;
  chant: string;
  max: string;
  goal: string;
  saved: string;
  over: string;
  post: string;
  glove: string;
  clock: string;
}

const TUNE = {
  CHARGE: 1.2, // s from 0 to 100 %
  BAND_LO: 0.62,
  BAND_HI: 0.78,
  NEAR: 0.05, // a miss this close to the band = "so close"
  RESET_T: 0.9, // s for the ball to come back after a miss
  CHANT_LO: 0.28, // the crowd's fake cue
  CHANT_HI: 0.46,
};

type Miss = 'none' | 'weak' | 'over';

export default defineLevel<S, typeof TUNE>({
  id: '56-stoppage-shot',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 16,
  strings: {
    vi: {
      title: 'Phút Bù Giờ Căng Não',
      instruction: 'Giữ để lấy lực, thả tay khi lực vào VÙNG XANH để gỡ hòa!',
      hints: [
        'Khán đài hò hét nhiều nhưng không ai trong số họ đá bóng giỏi.',
        '"SÚT ĐI!!" khi lực còn yếu là khán giả nóng ruột thôi. "MAX 🔥" là bay lên khán đài.',
        'Chỉ nhìn vùng xanh trên thanh lực: vào xanh là thả, kệ mọi tiếng hét.',
      ],
      hold: 'GIỮ ĐỂ SÚT ⚽',
      chant: 'SÚT ĐI!! 📣',
      max: 'MAX 🔥',
      goal: 'VÀOOOO! ⚽🎉',
      saved: 'Thủ môn bắt gọn 🧤',
      over: 'Bay lên khán đài 🚀',
      post: 'Dội cột dọc! 😱',
      glove: 'Chạm tay thủ môn! 😱',
      clock: "BÙ GIỜ +3'",
    },
    en: {
      title: 'Stoppage-Time Panic',
      instruction: 'Hold to power up, let go in the GREEN zone to equalise!',
      hints: [
        'The stands shout a lot, but none of them can actually play.',
        '"SHOOT!!" while the power is weak is just impatience. "MAX 🔥" means row Z.',
        'Only watch the green zone on the bar: in the green, let go. Ignore the shouting.',
      ],
      hold: 'HOLD TO SHOOT ⚽',
      chant: 'SHOOT!! 📣',
      max: 'MAX 🔥',
      goal: 'GOOOAL! ⚽🎉',
      saved: 'Keeper catches it 🧤',
      over: 'Into the stands 🚀',
      post: 'Off the post! 😱',
      glove: 'Fingertip save! 😱',
      clock: "ADDED TIME +3'",
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics, input } = ctx;
    let holdId: number | null = null;
    let power = 0;
    let reset = 0; // > 0: the ball is coming back
    let last: Miss = 'none';
    let lastNear = false;
    let shots = 0;
    let chanted = false;
    let done = false;
    type Box = { x: number; y: number; w: number; h: number };
    const holdB: Box = { x: W / 2 - 120, y: H * 0.8, w: 240, h: 76 };
    const bar: Box = { x: 40, y: H * 0.66, w: W - 80, h: 22 };
    const inR = (p: Vec, r: Box) => p.x >= r.x - 6 && p.x <= r.x + r.w + 6 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6;
    const goalC = { x: W / 2, y: H * 0.3 };
    const closeness = () => (lastNear ? 0.92 : last === 'none' ? 0.2 : 0.5);

    const shoot = () => {
      const p = power;
      power = 0;
      chanted = false;
      shots++;
      if (p >= T.BAND_LO && p <= T.BAND_HI) {
        done = true;
        // the crowd, not a 2nd victory jingle: the engine plays win_level itself (two jingles at once = mush)
        audio.play('clap', { vol: 0.7 });
        fx.confetti(goalC.x, goalC.y);
        fx.text(W / 2, H * 0.5, s.goal, C.green, 24);
        return ctx.win(goalC);
      }
      last = p < T.BAND_LO ? 'weak' : 'over';
      lastNear = last === 'weak' ? T.BAND_LO - p <= T.NEAR : p - T.BAND_HI <= T.NEAR;
      reset = T.RESET_T;
      audio.play(last === 'over' ? 'whoosh' : 'pop');
      if (lastNear) {
        audio.play('gasp', { vol: 0.6 });
        fx.text(W / 2, H * 0.5, last === 'over' ? s.post : s.glove, C.purple, 20);
      } else fx.text(W / 2, H * 0.5, last === 'over' ? s.over : s.saved, C.red, 18);
    };

    ctx.onTouch('down', (p, id) => {
      if (done || ctx.over || reset > 0 || holdId !== null || !inR(p, holdB)) return;
      holdId = id;
      power = 0;
    });
    ctx.onTouch('up', (_p, id) => {
      if (id !== holdId) return;
      holdId = null;
      if (done || ctx.over) return;
      // an app switch / edge swipe is never a shot
      if (input.cancelled) {
        power = 0;
        chanted = false;
        return;
      }
      shoot();
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (reset > 0) reset = Math.max(0, reset - dt);
        if (holdId !== null) {
          power = clamp(power + dt / T.CHARGE, 0, 1);
          if (!chanted && power >= T.CHANT_LO && power <= T.CHANT_HI) {
            chanted = true;
            audio.play('shout', { vol: 0.5 });
            haptics.fire('tap');
          }
        }
      },
      render(g) {
        // pitch
        g.fillStyle = '#4caf6a';
        g.fillRect(0, 0, W, H);
        g.strokeStyle = 'rgba(255,255,255,0.55)';
        g.lineWidth = 3;
        g.strokeRect(W / 2 - 110, H * 0.2, 220, H * 0.2);
        // the goal + keeper
        g.strokeStyle = '#ffffff';
        g.lineWidth = 6;
        g.strokeRect(W / 2 - 80, H * 0.2, 160, 60);
        text(g, '🧤', W / 2 + Math.sin(ctx.time * 3) * 40, H * 0.2 + 34, 28, C.ink);
        // the stoppage clock (the level timer, 90:00 → 93:00)
        const m = Math.min(3, (3 * ctx.time) / ctx.timeLimit); // minutes of added time played
        g.fillStyle = '#1c1424';
        rr(g, W / 2 - 52, H * 0.11, 104, 34, 10);
        g.fill();
        text(g, `${90 + Math.floor(m)}:${String(Math.floor((m % 1) * 60)).padStart(2, '0')}`, W / 2, H * 0.11 + 17, 18, C.yellow);
        text(g, s.clock, W / 2, H * 0.11 - 12, 12, C.white);
        // the fake cues
        const inChant = holdId !== null && power >= T.CHANT_LO && power <= T.CHANT_HI + 0.08;
        if (inChant) text(g, s.chant, W / 2, H * 0.52, 26, C.yellow, { stroke: C.ink, strokeWidth: 5 });
        // the power bar: the green band is the truth
        g.fillStyle = 'rgba(0,0,0,0.25)';
        rr(g, bar.x, bar.y, bar.w, bar.h, 11);
        g.fill();
        g.fillStyle = 'rgba(120,255,150,0.9)';
        g.fillRect(bar.x + bar.w * T.BAND_LO, bar.y - 4, bar.w * (T.BAND_HI - T.BAND_LO), bar.h + 8);
        const hot = power > T.BAND_HI;
        g.fillStyle = hot ? (Math.sin(ctx.time * 30) > 0 ? C.red : C.yellow) : C.white;
        rr(g, bar.x, bar.y, Math.max(8, bar.w * power), bar.h, 11);
        g.fill();
        if (hot) text(g, s.max, bar.x + bar.w - 30, bar.y - 18, 18, C.red, { stroke: C.white, strokeWidth: 4 });
        // the button
        g.fillStyle = reset > 0 ? '#9aa39c' : holdId !== null ? '#2f9e8e' : C.teal;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, holdB.x, holdB.y, holdB.w, holdB.h, 26);
        g.fill();
        g.stroke();
        text(g, s.hold, W / 2, holdB.y + holdB.h / 2 + 1, 21, C.white, { stroke: C.ink, strokeWidth: 4 });
        const mood: Mood = ctx.over && done ? 'happy' : ctx.over ? 'cry' : holdId !== null ? 'focus' : 'nervous';
        drawBoy(g, 30, H * 0.93, 0.26, mood);
      },
      timeoutReason() {
        return { tag: last === 'weak' ? 'kick.weak' : last === 'over' ? 'kick.over' : 'kick.slow', closeness: closeness() };
      },
      debug: () => ({
        power: +power.toFixed(3),
        holding: holdId !== null,
        reset: reset > 0 ? Math.max(0.001, +reset.toFixed(3)) : 0,
        last,
        lastNear,
        shots,
        chanted,
        holdX: W / 2,
        holdY: Math.round(holdB.y + holdB.h / 2),
        holdTop: Math.round(holdB.y),
        H: Math.round(H),
      }),
    };
  },
});
