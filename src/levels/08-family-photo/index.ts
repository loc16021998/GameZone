/**
 * LEVEL 8 — "Family Photo"  (timing + visual misdirection + rule change + last-seconds pressure)
 *
 * Tap the shutter when EVERYONE has their eyes open. 3 good photos win; 3 bad photos lose.
 * Each family member blinks on their own rhythm.
 * Misdirection: the neighbour's camera flashes through the window → everyone squints.
 *   Tell: the neighbour pops up in the window with a camera ~0.7 s before the flash.
 * Rule change: after 2 good photos the battery runs low → the shutter fires 0.45 s LATE.
 *   Tell: red battery icon + hourglass on the button + a filling ring after you press.
 * Last 5 seconds: everyone gets tired and blinks much more often.
 */
import { drawAdult, type AdultOpts } from '../../characters/Adult';
import { drawBoy } from '../../characters/Boy';
import { C, pick, rand, rr, text } from '../../core/draw';
import { el } from '../../ui/dom';
import { defineLevel, type LevelStrings } from '../types';
import './style.css';

interface S extends LevelStrings {
  smile: string;
  battery: string;
  good: string;
  bad: string;
  tired: string;
}


interface Person { kind: 'dad' | 'mom' | 'grandpa' | 'kid'; period: number; off: number }
interface Flash { warnAt: number; at: number }

/**
 * Blink phase patterns (dad, mom, grandpa, kid) chosen by simulation: with these, an "everyone's eyes
 * open" window of ≥ 0.31 s comes at least every 0.92 s for the whole level, tired phase included.
 * (Fully random phases left a > 3 s gap in 3.5 % of runs, worst 5.8 s: sometimes unwinnable.)
 */
const BLINK_PATTERNS: [number, number, number, number][] = [
  [0, 0.4, 0.8, 1.7],
  [0, 1, 0.4, 0],
  [0, 1.5, 1, 0.9],
];

/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  NEED: 3,
  MAX_BAD: 3,
  BLINK: 0.32,
  DELAY: 0.38,
  TIRED_FACTOR: 0.7,
  TIRED_AT: 5,
  FLASH_WARN: 0.7,
};

export default defineLevel<S, typeof TUNE>({
  id: '08-family-photo',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 22,
  strings: {
    vi: {
      title: 'Chụp Ảnh Gia Đình',
      instruction: 'Chụp khi CẢ NHÀ đều mở mắt! (3 tấm đẹp)',
      hints: [
        'Mỗi người chớp mắt theo nhịp riêng. Chờ khoảnh khắc ai cũng mở mắt.',
        'Thấy hàng xóm cầm máy ảnh ở cửa sổ thì ĐỪNG chụp: sắp có đèn flash.',
        'Khi pin yếu, máy chụp trễ gần nửa giây: bấm SỚM hơn, ngay sau khi người chớp nhanh nhất vừa mở mắt.',
      ],
      smile: 'Cười lên nào!',
      battery: '🪫 Pin yếu! Chụp bị TRỄ',
      good: 'Đẹp!',
      bad: 'Nhắm mắt rồi!',
      tired: 'Cả nhà mỏi mắt rồi...',
    },
    en: {
      title: 'Family Photo',
      instruction: 'Snap when EVERYONE\'s eyes are open! (3 good shots)',
      hints: [
        'Everyone blinks on their own rhythm. Wait for the moment all eyes are open.',
        'When the neighbour shows up in the window with a camera, DON\'T shoot: a flash is coming.',
        'On low battery the shot is ~0.5 s late: press EARLY, right after the fastest blinker opens their eyes.',
      ],
      smile: 'Say cheese!',
      battery: '🪫 Low battery! Shutter LAG',
      good: 'Nice!',
      bad: 'Eyes closed!',
      tired: 'Everyone\'s getting tired...',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const OFF = pick(BLINK_PATTERNS);
    const { W, H, audio, fx, s, haptics } = ctx;
    const people: Person[] = [
      // blink phases come from patterns verified to always leave open-eye windows (no unwinnable RNG)
      { kind: 'dad', period: 2.3, off: OFF[0] },
      { kind: 'mom', period: 2.9, off: OFF[1] },
      { kind: 'grandpa', period: 3.4, off: OFF[2] },
      { kind: 'kid', period: 1.9, off: OFF[3] },
    ];
    const flashes: Flash[] = [rand(3, 5), rand(8.5, 10.5), rand(14, 16)].map((at) => ({ warnAt: at - T.FLASH_WARN, at }));
    const rowY = Math.round(H * 0.47);
    const px = (i: number) => W * (0.15 + i * 0.234);
    let good = 0;
    let bad = 0;
    let lowBattery = false;
    let pending = -1; // time when a delayed shot fires
    let pressedAt = -1;
    let cooldown = 0;
    let whiteout = 0;
    let lastBadFlash = false;
    const album: { ok: boolean; closed: boolean[] }[] = [];

    const tired = () => ctx.timeLimit - ctx.time < T.TIRED_AT;
    const flashing = (t: number) => flashes.some((f) => t >= f.at && t < f.at + 0.7);
    const neighbour = (t: number) => flashes.some((f) => t >= f.warnAt && t < f.at + 0.3);
    const closed = (p: Person, t: number) => {
      if (flashing(t)) return true;
      const period = tired() ? p.period * T.TIRED_FACTOR : p.period;
      return (t + p.off) % period < T.BLINK;
    };

    const btn = ctx.addDom(el('button', 'l8-shutter', '📷'));
    btn.style.transform = `translate(${W / 2 - 40}px, ${H - 128}px)`;

    function capture() {
      const t = ctx.time;
      const shut = people.map((p) => closed(p, t));
      const ok = !shut.some(Boolean);
      album.push({ ok, closed: shut });
      whiteout = 0.18;
      audio.play('shutter');
      haptics.fire('tap');
      if (ok) {
        good++;
        fx.text(W / 2, rowY - 110, s.good, C.green, 26);
        audio.play('sparkle');
        if (good >= T.NEED) return ctx.win({ x: W / 2, y: rowY });
        if (good === T.NEED - 1 && !lowBattery) {
          lowBattery = true;
          audio.play('error');
          haptics.fire('bump');
          btn.classList.add('lag');
          fx.text(W / 2, rowY - 150, s.battery, C.red, 18);
        }
      } else {
        bad++;
        lastBadFlash = flashing(t);
        fx.text(W / 2, rowY - 110, s.bad, C.red, 24);
        audio.play('error');
        fx.shake(4, 0.2);
        if (bad >= T.MAX_BAD) {
          // a near miss if only ONE person was blinking on the would-be winning shot
          const oneOff = good === T.NEED - 1 && shut.filter(Boolean).length === 1;
          ctx.lose({ tag: lastBadFlash ? 'misdirect.flash' : 'timing.blink', closeness: oneOff ? 0.88 : good / T.NEED, focus: { x: W / 2, y: rowY } });
        }
      }
    }

    ctx.on('down', (_p, target) => {
      if (target !== btn || cooldown > 0 || pending >= 0) return;
      audio.play('press');
      cooldown = 0.35;
      if (lowBattery) {
        pending = ctx.time + T.DELAY;
        pressedAt = ctx.time;
      } else {
        capture();
      }
    });

    return {
      update(dt) {
        cooldown = Math.max(0, cooldown - dt);
        whiteout = Math.max(0, whiteout - dt);
        if (pending >= 0 && ctx.time >= pending && !ctx.over) {
          pending = -1;
          capture();
        }
        btn.classList.toggle('busy', pending >= 0);
      },

      render(g) {
        const t = ctx.time;
        // backdrop
        g.fillStyle = '#f6e7cf';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#e4cfae';
        g.fillRect(0, rowY + 70, W, H);
        g.strokeStyle = C.ink;
        g.lineWidth = 3;

        // window + neighbour with a camera
        g.fillStyle = '#bfe6ff';
        rr(g, W - 110, 120, 90, 70, 6);
        g.fill();
        g.stroke();
        if (neighbour(t)) {
          drawAdult(g, W - 65, 160, 0.38, { hair: 'gray', body: false, eyes: 'happy', mouth: 'smile' });
          g.fillStyle = '#333';
          rr(g, W - 84, 160, 30, 20, 4);
          g.fill();
          text(g, '📸', W - 30, 130, 16, C.ink);
        }

        // family
        people.forEach((p, i) => {
          const shut = closed(p, t);
          const x = px(i);
          const opts: AdultOpts = { eyes: shut ? 'closed' : 'open', mouth: 'smile', shirt: '#9b8cff' };
          if (p.kind === 'dad') drawAdult(g, x, rowY - 10, 0.55, { ...opts, hair: 'dark', mustache: true, shirt: '#3cc6b3' });
          if (p.kind === 'mom') drawAdult(g, x, rowY - 4, 0.52, { ...opts, hair: 'dark', shirt: '#ff8fb1' });
          if (p.kind === 'grandpa') drawAdult(g, x, rowY + 4, 0.5, { ...opts, hair: 'gray', beard: true, glasses: true });
          if (p.kind === 'kid') drawBoy(g, x, rowY + 18, 0.5, shut ? 'blink' : 'happy', { t });
        });
        if (tired() && !ctx.over) text(g, s.tired, W / 2, rowY + 96, 15, C.purple, { stroke: C.white });
        else text(g, s.smile, W / 2, rowY + 96, 15, 'rgba(45,34,53,0.55)');

        // album slots
        for (let i = 0; i < T.NEED + T.MAX_BAD - 1; i++) {
          const a = album[i];
          const x = 22 + i * 64;
          g.fillStyle = a ? (a.ok ? '#e8fff0' : '#ffe6e3') : 'rgba(255,255,255,0.5)';
          rr(g, x, 70, 54, 40, 6);
          g.fill();
          g.stroke();
          if (a) text(g, a.ok ? '✔' : '✖', x + 27, 91, 22, a.ok ? C.green : C.red);
        }
        text(g, `📷 ${good}/${T.NEED}`, 22, 128, 16, C.ink, { align: 'left' });

        // battery + delayed-shot ring
        if (lowBattery) text(g, '🪫', W / 2 + 60, H - 88, 22, C.red);
        if (pending >= 0) {
          const k = (t - pressedAt) / T.DELAY;
          g.strokeStyle = C.red;
          g.lineWidth = 5;
          g.beginPath();
          g.arc(W / 2, H - 88, 46, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
          g.stroke();
        }
        if (flashing(t) || whiteout > 0) {
          g.fillStyle = `rgba(255,255,255,${whiteout > 0 ? 0.85 : 0.5})`;
          g.fillRect(0, 0, W, H);
        }
      },

      timeoutReason() {
        return { tag: 'time.out', closeness: good / T.NEED };
      },
    };
  },
});
