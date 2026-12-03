/**
 * COLD-START HOOK: "Màn Chào Sân: Chiếc Nút Dễ Nhất Quả Đất" (8 s), the first 10 seconds of a new player.
 *
 * No menu, no tutorial wall. The script:
 *   0.0–2.5 s  THE BAIT: a big "BẤM ĐỂ THẮNG NGAY" button in the middle of the thumb zone, a confident kid,
 *              a short countdown. Looks like the easiest win on Earth.
 *   2.5–5.5 s  THE FIRST TRICK, with a rule: touch it → it shrinks a little and DODGES to another spot,
 *              at most 2 times (fixed spots: up-left, then down-right). After the 1st dodge a golden
 *              "NHẬN THƯỞNG GẤP ĐÔI" decoy appears exactly where your thumb already is.
 *              After the 2nd dodge the real button STAYS and blinks: touch it = win.
 *   loss       touching the decoy (hook.bait) or running out of time (hook.late) → the kid looks dazed
 *              (~0.35 s), then the excuse card + "Thử lại ngay" / "Gỡ gạc ngay" (≥ 80 % = so close).
 *   win        → "Chào mừng!" → level 1 (Progress.onboarded = true in localStorage).
 *
 * Every attempt is a fresh instance: dodges, positions and the decoy are reset by construction.
 * Lives in levels/special/ (not auto-registered): it never shows up in the level list.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  win: string;
  bait: string;
  nope: string[];
  ready: string;
  tempt: string;
  easy: string;
  rule: string;
}

const TUNE = {
  DODGES: 2, // the real button dodges exactly this many times, then stays
  SLIDE: 0.2, // seconds of a dodge slide (taps during it don't count)
  SHRINK: 0.86, // scale after each dodge
  TEMPT_AT: 2.5, // the kid dares you if you haven't touched yet
  W: 230, // button size (before shrinking)
  H: 84,
  SLOP: 10, // extra hit margin around the buttons (thumbs are fat)
};

export const HOOK_ID = '00-hook';
export type HookPhase = 'bait' | 'dodging' | 'ready' | 'won' | 'lost';

/** where the real button goes: start (thumb zone centre), 1st dodge, 2nd dodge (final, reachable) */
export const hookSpots = (W: number, H: number): Vec[] => [
  { x: W / 2, y: Math.round(H * 0.5) },
  { x: Math.round(W * 0.34), y: Math.round(H * 0.33) },
  { x: Math.round(W * 0.64), y: Math.round(H * 0.66) },
];

export default defineLevel<S, typeof TUNE>({
  id: HOOK_ID,
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 8,
  strings: {
    vi: {
      title: 'Chiếc Nút Dễ Nhất Quả Đất',
      instruction: 'Dễ thôi mà!',
      hints: ['Nút xịn chỉ né 2 lần thôi. Đừng tham nút vàng!'],
      win: 'BẤM ĐỂ THẮNG NGAY',
      bait: '🎁 NHẬN THƯỞNG GẤP ĐÔI',
      nope: ['Hụt rồi~ 😜', 'Lại hụt! 🤭'],
      ready: 'Giờ thì thật đấy!',
      tempt: 'Dễ ợt mà, bấm đi~ 😎',
      easy: 'Game này dễ nhất quả đất!',
      rule: 'nút xịn chỉ né 2 lần 😉',
    },
    en: {
      title: 'The Easiest Button on Earth',
      instruction: 'Easy peasy!',
      hints: ['The real button only dodges twice. Ignore the gold one!'],
      win: 'TAP TO WIN NOW',
      bait: '🎁 CLAIM DOUBLE REWARD',
      nope: ['Missed~ 😜', 'Missed again! 🤭'],
      ready: 'For real this time!',
      tempt: 'So easy, go on~ 😎',
      easy: 'Easiest game on Earth!',
      rule: 'the real one only dodges twice 😉',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s } = ctx;
    const spots = hookSpots(W, H);
    const decoy = { x: spots[0].x, y: spots[0].y, w: 236, h: 66 };
    let dodges = 0;
    let from: Vec = spots[0];
    let slide = 1; // 1 = arrived
    let shrink = 1;
    let decoyOn = false;
    let decoyT = 0;
    let phase: HookPhase = 'bait';
    let tempted = false;
    let lastNope = 0;
    /** after a first fail, the rule is spelled out under the button */
    const learned = ctx.failCount > 0;

    const pos = (): Vec => {
      const to = spots[dodges];
      const k = 1 - (1 - clamp(slide, 0, 1)) ** 3; // ease-out
      return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
    };
    const size = () => ({ w: T.W * shrink, h: T.H * shrink });
    const inBox = (p: Vec, c: Vec, w: number, h: number) => Math.abs(p.x - c.x) <= w / 2 + T.SLOP && Math.abs(p.y - c.y) <= h / 2 + T.SLOP;

    function lose(tag: 'hook.bait' | 'hook.late') {
      phase = 'lost';
      // bait: the more dodges you survived the closer it was; timing out at the blinking button = "so close"
      const closeness = tag === 'hook.bait' ? 0.3 + dodges * 0.2 : dodges >= T.DODGES ? 0.82 : 0.25 + dodges * 0.2;
      return { tag, closeness, focus: tag === 'hook.bait' ? { x: decoy.x, y: decoy.y } : pos() };
    }

    ctx.on('down', (p) => {
      if (phase === 'won' || phase === 'lost') return;
      const b = pos();
      const { w, h } = size();
      // the decoy sits on top where it overlaps: greed is checked first
      if (decoyOn && inBox(p, decoy, decoy.w, decoy.h) && !inBox(p, b, w * 0.8, h * 0.8)) {
        ctx.cue('reverse_trap');
        fx.text(decoy.x, decoy.y - 50, '🙈', C.ink, 34);
        return ctx.lose(lose('hook.bait'));
      }
      if (!inBox(p, b, w, h)) return;
      if (slide < 1) return; // mid-dodge: it's not there yet
      if (dodges < T.DODGES) {
        // the dodge: shrink a little, slide to the next fixed spot
        from = b;
        dodges++;
        slide = 0;
        shrink *= T.SHRINK;
        phase = dodges >= T.DODGES ? 'ready' : 'dodging';
        ctx.cue('dodge_button');
        fx.text(b.x, b.y - 40, s.nope[Math.min(dodges, s.nope.length) - 1], C.ink, 20);
        lastNope = ctx.time;
        if (dodges === 1) {
          decoyOn = true;
          decoyT = 0;
          audio.play('sparkle');
        }
        if (phase === 'ready') audio.play('ding', { vol: 0.6 });
        return;
      }
      // 3rd touch on the real button: it stays → win
      phase = 'won';
      audio.play('pop', { pitch: 1.3 });
      fx.confetti(b.x, b.y);
      ctx.win(b);
    });

    return {
      update(dt) {
        if (slide < 1) slide = Math.min(1, slide + dt / T.SLIDE);
        if (decoyOn) decoyT += dt;
        if (ctx.over) return;
        if (!tempted && dodges === 0 && ctx.time >= T.TEMPT_AT) {
          tempted = true;
          audio.play('tick', { pitch: 0.8 });
        }
      },

      render(g) {
        const t = ctx.time;
        g.fillStyle = phase === 'ready' ? '#e8fff0' : '#fff4e0';
        g.fillRect(0, 0, W, H);

        // short countdown (the honest clue that time matters)
        const left = Math.max(0, Math.ceil(ctx.timeLimit - t));
        text(g, `⏱ ${left}`, W / 2, Math.round(H * 0.17), 30, left <= 2 ? C.red : C.ink, { weight: 800 });

        // the decoy: golden, shiny, exactly where the thumb rests
        if (decoyOn) {
          const pop = Math.min(1, decoyT / 0.18);
          const shine = 0.5 + Math.sin(t * 8) * 0.5;
          g.save();
          g.translate(decoy.x, decoy.y);
          g.scale(pop, pop);
          g.fillStyle = C.ink;
          rr(g, -decoy.w / 2, -decoy.h / 2 + 6, decoy.w, decoy.h, 22);
          g.fill();
          g.fillStyle = shine > 0.5 ? '#ffd84a' : '#ffc21a';
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, -decoy.w / 2, -decoy.h / 2, decoy.w, decoy.h, 22);
          g.fill();
          g.stroke();
          text(g, s.bait, 0, 2, 17, C.ink, { weight: 900 });
          g.restore();
        }

        // the real button
        if (phase !== 'won') {
          const b = pos();
          const { w, h } = size();
          const blink = phase === 'ready' && !ctx.over ? (Math.sin(t * 12) > 0 ? 1.06 : 1) : 1 + Math.sin(t * 6) * 0.02;
          g.save();
          g.translate(b.x, b.y);
          g.scale(blink, blink);
          if (phase === 'ready') {
            g.strokeStyle = C.green;
            g.lineWidth = 6;
            rr(g, -w / 2 - 10, -h / 2 - 10, w + 20, h + 20, 30);
            g.stroke();
          }
          g.fillStyle = C.ink;
          rr(g, -w / 2, -h / 2 + 7, w, h, 24);
          g.fill();
          g.fillStyle = phase === 'ready' ? C.green : C.red;
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, -w / 2, -h / 2, w, h, 24);
          g.fill();
          g.stroke();
          text(g, s.win, 0, 2, Math.round(22 * shrink), C.white, { stroke: C.ink, strokeWidth: 4, weight: 900 });
          g.restore();
          if (phase === 'ready' && !ctx.over) text(g, s.ready, b.x, b.y + h / 2 + 26, 15, C.green, { weight: 800 });
          if (learned && phase !== 'ready' && !ctx.over) text(g, `(${s.rule})`, b.x, b.y + h / 2 + 24, 14, 'rgba(45,34,53,0.7)', { weight: 700 });
        }

        // the kid: confident → smug while you miss → dazed when you lose → happy when you win
        const mood: Mood =
          phase === 'lost' ? 'dazed'
          : phase === 'won' ? 'happy'
          : t - lastNope < 0.8 ? 'smug'
          : dodges === 0 ? 'happy'
          : 'focus';
        drawBoy(g, W * 0.22, H - 92, 0.6, mood, { t, look: pos() });
        if (!ctx.over && dodges === 0) bubble(g, W * 0.22 + 70, H - 150, tempted ? s.tempt : s.easy, 14);
      },

      timeoutReason() {
        return lose('hook.late');
      },

      debug: () => {
        const b = pos();
        return {
          phase,
          dodges,
          sliding: slide < 1,
          btnX: Math.round(b.x),
          btnY: Math.round(b.y),
          shrink: +shrink.toFixed(3),
          decoy: decoyOn,
          decoyX: decoy.x,
          decoyY: decoy.y,
        };
      },
    };
  },
});
