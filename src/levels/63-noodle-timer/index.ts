/**
 * LEVEL 63 — "Mì Ăn Liền Ba Phút" (16 s)  · patience  · content update (61–64)
 *
 * Instant noodles: open the lid ("MỞ NẮP") when the timer on the lid shows 3:00 or a bit more (3:00–3:40). Too early =
 * hard noodles, too late = mushy noodles. (Game time: 3 "minutes" pass in 6 s.)
 *
 * The trick (one): at 2:00 the kettle WHISTLES "TUÝT!" and little brother shouts "Chín rồi đó!" with a cloud of steam.
 * Opening then → hard noodles (a "fooled" bait). The lid's timer is the truth (it also turns green at 3:00, ♨).
 *
 * Fair: the timer is big and always on screen; the window is 40 "seconds" = 1.33 s real; the button never moves;
 * mushy happens only after 3:40 (auto-lose at 4:00).
 * Near miss: opening at 2:45–2:59, or too late (mushy).
 * Tags: noodle.raw · noodle.fake (a "fooled" bait) · noodle.soggy
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  open: string;
  ready: string;
  brother: string;
  raw: string;
  fooled: string;
  soggy: string;
  yum: string;
  soClose: string;
}

const TUNE = {
  MIN_PER_S: 0.5, // game minutes per real second (3:00 at 6 s)
  START_T: 0.6, // s before the clock starts (the lid goes on)
  FAKE_AT: 2.0, // game minutes: the kettle whistle + brother
  FAKE_T: 1.0, // s it lasts
  OPEN_FROM: 3.0, // game minutes: the window
  OPEN_TO: 3.667, // 3:40
  MUSHY_AT: 4.0, // auto-lose
  NEAR_EARLY: 2.75, // 2:45
};

const mmss = (m: number) => `${Math.floor(m)}:${String(Math.floor((m % 1) * 60)).padStart(2, '0')}`;

export default defineLevel<S, typeof TUNE>({
  id: '63-noodle-timer',
  mechanic: 'patience',
  tune: TUNE,
  timeLimit: 16,
  strings: {
    vi: {
      title: 'Mì Ăn Liền Ba Phút',
      instruction: 'Mở nắp khi đồng hồ trên nắp chỉ 3:00 (đừng quá 3:40)!',
      hints: [
        'Trong bếp ai cũng nói "chín rồi" sớm hơn đồng hồ.',
        'Đồng hồ trên nắp mới là thật. Ấm nước kêu chỉ là nước sôi thôi.',
        'Đợi số 3:00 và hơi nước ♨ chuyển xanh rồi mở, đừng để quá 3:40.',
      ],
      open: 'MỞ NẮP 🍜',
      ready: '♨ Chín rồi!',
      brother: '👦 Chín rồi đó! TUÝT TUÝT!',
      raw: 'Mì còn cứng ngắc! 🥢',
      fooled: 'Đó là ấm nước sôi, không phải mì! 🥢',
      soggy: 'Mì nở thành cháo rồi! 🥣',
      yum: 'Mì vừa đẹp! 😋',
      soClose: '😱 Chỉ thiếu vài giây nữa thôi!',
    },
    en: {
      title: 'Three-Minute Noodles',
      instruction: 'Open the lid when its timer says 3:00 (not past 3:40)!',
      hints: [
        'In a kitchen, everyone says "it\'s ready" before the timer does.',
        'The lid timer is the truth. The kettle is just boiling water.',
        'Wait for 3:00 and the green ♨, open before 3:40.',
      ],
      open: 'OPEN LID 🍜',
      ready: '♨ Ready!',
      brother: "👦 It's ready! TOOT TOOT!",
      raw: 'Still rock hard! 🥢',
      fooled: "That was the kettle, not the noodles! 🥢",
      soggy: 'The noodles turned to porridge! 🥣',
      yum: 'Perfect noodles! 😋',
      soClose: '😱 Just a few seconds short!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    let start = T.START_T;
    let min = 0; // game minutes on the lid
    let fake = 0; // > 0: whistle + brother on
    let fakeDone = false;
    let rang = false;
    let done = false;
    type Box = { x: number; y: number; w: number; h: number };
    const openB: Box = { x: W / 2 - 120, y: H * 0.8, w: 240, h: 76 };
    const inR = (p: Vec, r: Box) => p.x >= r.x - 6 && p.x <= r.x + r.w + 6 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6;
    const ready = () => min >= T.OPEN_FROM && min <= T.OPEN_TO;
    const lose = (tag: string, msg: string, c: number) => {
      done = true;
      fx.text(W / 2, H * 0.66, msg, C.red, 18);
      if (c >= 0.85 && tag !== 'noodle.soggy') fx.text(W / 2, H * 0.66 + 26, s.soClose, C.purple, 14);
      ctx.lose({ tag, closeness: c, focus: { x: W / 2, y: H * 0.42 } });
    };

    ctx.on('down', (p) => {
      if (done || ctx.over || start > 0 || !inR(p, openB)) return;
      if (ready()) {
        done = true;
        audio.play('pop');
        haptics.fire('tap');
        fx.text(W / 2, H * 0.66, s.yum, C.green, 18);
        return ctx.win({ x: W / 2, y: H * 0.42 });
      }
      if (min > T.OPEN_TO) return lose('noodle.soggy', s.soggy, 0.9);
      if (fake > 0) {
        ctx.cue('reverse_trap');
        return lose('noodle.fake', s.fooled, 0.55);
      }
      audio.play('error');
      lose('noodle.raw', s.raw, min >= T.NEAR_EARLY ? 0.9 : 0.2 + (0.4 * min) / T.OPEN_FROM);
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (start > 0) {
          start = Math.max(0, start - dt);
          return;
        }
        min += dt * T.MIN_PER_S;
        if (fake > 0) {
          fake += dt;
          if (fake >= T.FAKE_T) fake = 0;
        } else if (!fakeDone && min >= T.FAKE_AT) {
          fakeDone = true;
          fake = 0.0001;
          audio.play('alarm', { vol: 0.5 });
        }
        if (!rang && min >= T.OPEN_FROM) {
          rang = true;
          audio.play('ding');
        }
        if (min >= T.MUSHY_AT) lose('noodle.soggy', s.soggy, 0.9);
      },
      render(g) {
        g.fillStyle = '#fff3e0';
        g.fillRect(0, 0, W, H);
        // the kettle + brother (the fake)
        text(g, '🫖', 60, H * 0.27, 40, C.ink); // below the brother's bubble
        if (fake > 0) {
          g.fillStyle = '#ffffff';
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, 30, H * 0.12, W - 60, 42, 16);
          g.fill();
          g.stroke();
          text(g, s.brother, W / 2, H * 0.12 + 21, 15, C.red);
          for (let i = 0; i < 4; i++) text(g, '💨', 70 + i * 24, H * 0.3 - ((ctx.time * 60 + i * 13) % 26), 18, C.ink);
        }
        // the cup + the lid timer (the truth)
        const cx = W / 2;
        const cy = H * 0.44;
        g.fillStyle = '#ff7043';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(cx - 90, cy - 40);
        g.lineTo(cx + 90, cy - 40);
        g.lineTo(cx + 70, cy + 90);
        g.lineTo(cx - 70, cy + 90);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = ready() ? C.green : '#fafafa';
        rr(g, cx - 100, cy - 58, 200, 34, 12);
        g.fill();
        g.stroke();
        text(g, ready() ? `${mmss(min)} ${s.ready}` : mmss(min), cx, cy - 41, 22, C.ink);
        text(g, '🍜', cx, cy + 30, 46, C.ink);
        g.fillStyle = C.teal;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, openB.x, openB.y, openB.w, openB.h, 26);
        g.fill();
        g.stroke();
        text(g, s.open, W / 2, openB.y + openB.h / 2 + 1, 22, C.white, { stroke: C.ink, strokeWidth: 4 });
        const mood: Mood = ctx.over && done ? (ready() ? 'happy' : 'cry') : ready() ? 'focus' : 'nervous';
        drawBoy(g, 40, H * 0.93, 0.26, mood);
      },
      timeoutReason() {
        return { tag: 'noodle.soggy', closeness: 0.9 };
      },
      debug: () => ({
        min: +min.toFixed(3),
        ready: ready(),
        fake: fake > 0 ? Math.max(0.001, +fake.toFixed(3)) : 0,
        fakeDone,
        started: start === 0,
        openX: W / 2,
        openY: Math.round(openB.y + openB.h / 2),
        openTop: Math.round(openB.y),
        H: Math.round(H),
      }),
    };
  },
});
