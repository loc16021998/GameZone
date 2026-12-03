/**
 * "Ngược Đời" bonus rounds: tiny (6–8 s) surprise levels that FLIP the game's one rule
 * ("calm down, don't fall for it"). They pop up between regular levels (see systems/Rhythm.ts),
 * can't be failed in any way that counts (no fail count, no excuse, no progress change),
 * and exist only to make the player wonder "what's next?".
 *
 *   B1  TOUCH IT!   the "DON'T TOUCH" button… must be touched 12 times
 *   B2  PANIC!      a panic meter that drains: mash to fill it (calm = lose)
 *   B3  LOSE IT!    a "LOSE" button that runs away from your finger: catch it
 *
 * Live in levels/special/ (not auto-registered): never in the level list.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, circle, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelDef, type LevelStrings } from '../types';

// ---------------------------------------------------------------- B1: touch it
interface S1 extends LevelStrings {
  dont: string;
  joke: string;
  cheer: string;
}
const T1 = { NEED: 12, R: 64, HOP_EVERY: 3 };

const touchIt = defineLevel<S1, typeof T1>({
  id: 'b1-touch-it',
  mechanic: 'troll-ui',
  tune: T1,
  timeLimit: 7,
  effects: { trollUI: false, nearMiss: false },
  strings: {
    vi: { title: 'Ngược Đời: CHẠM ĐI!', instruction: '🔄 Luật đảo ngược: CHẠM thật nhiều!', hints: [], dont: 'ĐỪNG CHẠM', joke: '(đùa đấy, CHẠM ĐI!)', cheer: 'NHANH NỮA!' },
    en: { title: 'Upside Down: TOUCH IT!', instruction: '🔄 Rules flipped: TOUCH it a lot!', hints: [], dont: "DON'T TOUCH", joke: '(kidding, TOUCH IT!)', cheer: 'FASTER!' },
  },
  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const btn = { x: W / 2, y: H * 0.42 };
    let n = 0;
    let squash = 0;
    ctx.on('down', (p) => {
      if (Math.hypot(p.x - btn.x, p.y - btn.y) > T.R + 22) return;
      n++;
      squash = 1;
      audio.play('pop', { pitch: 0.8 + n * 0.05 });
      haptics.fire('tap');
      fx.text(btn.x + (Math.random() - 0.5) * 80, btn.y - T.R - 20, `${n}`, C.purple, 26);
      if (n >= T.NEED) return ctx.win(btn);
      // hops somewhere else every few taps (never too far: still a fun mash, not a hunt)
      if (n % T.HOP_EVERY === 0) {
        btn.x = clamp(btn.x + (Math.random() < 0.5 ? -1 : 1) * (70 + Math.random() * 60), T.R + 10, W - T.R - 10);
        btn.y = clamp(btn.y + (Math.random() - 0.5) * 120, H * 0.25, H * 0.6);
        audio.play('whoosh');
      }
    });
    return {
      update(dt) {
        squash = Math.max(0, squash - dt * 6);
      },
      render(g) {
        g.fillStyle = '#f3ecff';
        g.fillRect(0, 0, W, H);
        const k = 1 - squash * 0.12;
        g.save();
        g.translate(btn.x, btn.y);
        g.scale(1 / k, k);
        g.fillStyle = C.ink;
        circle(g, 0, 7, T.R);
        g.fill();
        g.fillStyle = C.red;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        circle(g, 0, 0, T.R);
        g.fill();
        g.stroke();
        text(g, s.dont, 0, -6, 17, C.white, { stroke: C.ink, strokeWidth: 4 });
        text(g, `${n}/${T.NEED}`, 0, 18, 15, C.white);
        g.restore();
        text(g, s.joke, W / 2, H * 0.7, 17, C.purple);
        drawBoy(g, W / 2, H - 100, 0.75, 'happy', { look: btn });
        if (!ctx.over) bubble(g, W / 2 + 40, H - 150, s.cheer, 16);
      },
      debug: () => ({ taps: n }),
    };
  },
});

// ---------------------------------------------------------------- B2: panic
interface S2 extends LevelStrings {
  meter: string;
  shout: string;
  calm: string;
}
const T2 = { PER_TAP: 0.07, DRAIN: 0.1 };

const panic = defineLevel<S2, typeof T2>({
  id: 'b2-panic',
  mechanic: 'timing',
  tune: T2,
  timeLimit: 6,
  effects: { trollUI: false, nearMiss: false },
  strings: {
    vi: { title: 'Ngược Đời: HOẢNG LOẠN ĐI!', instruction: '🔄 Luật đảo ngược: đừng bình tĩnh! Chạm loạn xạ!', hints: [], meter: 'ĐỘ HOẢNG LOẠN', shout: 'ĐỪNG BÌNH TĨNH!!!', calm: 'Bình tĩnh quá… chán!' },
    en: { title: 'Upside Down: PANIC!', instruction: "🔄 Rules flipped: DON'T stay calm! Tap like crazy!", hints: [], meter: 'PANIC LEVEL', shout: "DON'T CALM DOWN!!!", calm: 'Too calm… boring!' },
  },
  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    let meter = 0;
    let shake = 0;
    ctx.on('down', (p) => {
      meter = Math.min(1, meter + T.PER_TAP);
      shake = 1;
      haptics.fire('tap');
      audio.play('tick', { pitch: 0.8 + meter });
      if (Math.random() < 0.3) fx.text(p.x, p.y, pickOne(['!!', 'Á', '😱', 'AAA']), C.red, 22);
      if (meter >= 1) ctx.win({ x: W / 2, y: H * 0.3 });
    });
    return {
      update(dt) {
        if (ctx.over) return;
        meter = Math.max(0, meter - T.DRAIN * dt);
        shake = Math.max(0, shake - dt * 4);
      },
      render(g) {
        const hot = meter;
        g.fillStyle = `rgb(255, ${Math.round(244 - hot * 90)}, ${Math.round(224 - hot * 140)})`;
        g.fillRect(0, 0, W, H);
        const bx = 40;
        const by = H * 0.22;
        const bw = W - 80;
        text(g, s.meter, W / 2, by - 18, 15, C.ink);
        g.fillStyle = C.white;
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, bx, by, bw, 30, 15);
        g.fill();
        g.stroke();
        g.fillStyle = C.red;
        rr(g, bx + 4, by + 4, Math.max(0, (bw - 8) * meter), 22, 11);
        g.fill();
        text(g, `${Math.round(meter * 100)}%`, W / 2, by + 15, 15, C.ink);
        const j = shake * 4;
        const mood: Mood = meter > 0.6 ? 'panic' : meter > 0.25 ? 'shock' : 'sleepy';
        drawBoy(g, W / 2 + (Math.random() - 0.5) * j, H * 0.58, 1.1, mood);
        if (!ctx.over) bubble(g, W / 2 + 50, H * 0.42, meter < 0.2 && ctx.time > 1.5 ? s.calm : s.shout, 16);
      },
      debug: () => ({ meter: Math.round(meter * 100) }),
    };
  },
});

function pickOne<T>(a: T[]): T {
  return a[Math.floor(Math.random() * a.length)];
}

// ---------------------------------------------------------------- B3: lose it
interface S3 extends LevelStrings {
  lose: string;
  beg: string;
}
const T3 = { R: 46, SCARE: 110, COOLDOWN: 0.7 };

const loseIt = defineLevel<S3, typeof T3>({
  id: 'b3-lose-it',
  mechanic: 'troll-ui',
  tune: T3,
  timeLimit: 8,
  effects: { trollUI: false, nearMiss: false },
  strings: {
    vi: { title: 'Ngược Đời: THUA ĐI!', instruction: '🔄 Luật đảo ngược: lần này hãy bấm nút THUA!', hints: [], lose: 'THUA', beg: 'Thua một lần thôi mà!' },
    en: { title: 'Upside Down: LOSE!', instruction: '🔄 Rules flipped: this time, press LOSE!', hints: [], lose: 'LOSE', beg: 'Just lose once, please!' },
  },
  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const btn = { x: W / 2, y: H * 0.4 };
    /** after each escape the button is out of breath for a moment: that's when you catch it */
    let tired = 0;
    let escapes = 0;
    ctx.on('down', (p) => {
      const d = Math.hypot(p.x - btn.x, p.y - btn.y);
      if (d < T.R + 18 && (tired > 0 || escapes >= 4)) {
        audio.play('pop', { pitch: 0.7 });
        fx.text(btn.x, btn.y - 60, '😵', C.ink, 34);
        return ctx.win(btn);
      }
      if (d < T.SCARE + T.R && tired <= 0) {
        // flee to the far side of the screen
        escapes++;
        btn.x = p.x < W / 2 ? W - T.R - 20 - Math.random() * 60 : T.R + 20 + Math.random() * 60;
        btn.y = clamp(H * 0.25 + Math.random() * H * 0.4, T.R + 60, H - 220);
        tired = T.COOLDOWN;
        audio.play('whoosh');
        haptics.fire('bump');
      }
    });
    return {
      update(dt) {
        tired = Math.max(0, tired - dt);
      },
      render(g) {
        g.fillStyle = '#e9f7ff';
        g.fillRect(0, 0, W, H);
        g.save();
        g.translate(btn.x, btn.y);
        if (tired > 0) g.rotate(Math.sin(ctx.time * 30) * 0.08);
        g.fillStyle = C.ink;
        rr(g, -T.R - 10, -T.R * 0.6 + 6, (T.R + 10) * 2, T.R * 1.2, 18);
        g.fill();
        g.fillStyle = tired > 0 ? C.yellow : C.red;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, -T.R - 10, -T.R * 0.6, (T.R + 10) * 2, T.R * 1.2, 18);
        g.fill();
        g.stroke();
        text(g, s.lose, 0, 1, 24, C.white, { stroke: C.ink, strokeWidth: 5 });
        if (tired > 0) text(g, '💦', T.R + 4, -T.R * 0.6, 20, C.ink);
        g.restore();
        drawBoy(g, W / 2, H - 100, 0.75, 'nervous', { look: btn });
        if (!ctx.over) bubble(g, W / 2 + 40, H - 150, s.beg, 15);
      },
      debug: () => ({ escapes, tired: tired > 0 }),
    };
  },
});

export const BONUS_LEVELS = [touchIt, panic, loseIt] as unknown as LevelDef[];
