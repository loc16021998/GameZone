/**
 * LEVEL 66 — "Ổ Cắm Nào Có Điện?" (16 s)  · rules  · content update (65–68)
 *
 * The phone is at 1 %. Drag the charger plug (bottom of the screen) up into the socket of the power strip that has
 * power, and let go there.
 *
 * The trick (one): one socket has a shiny "⚡ SẠC NHANH" sticker that blinks, but its switch is OFF (red light).
 * Plugging there → "Ổ đó tắt công tắc!" (a "fooled" bait). The small switch light (green = on) is the truth.
 *
 * Fair: both sockets have a light above them, always visible; the sides are random but never move; letting go far
 * from both sockets just drops the plug back (no loss); a socket takes a drop within SNAP px of its centre.
 * Near miss: letting go just beside the live socket (SNAP..NEAR px): the pins hit the plastic.
 * Tags: plug.dead (a "fooled" bait) · plug.miss · plug.slow
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  fast: string;
  drag: string;
  dead: string;
  miss: string;
  ok: string;
  soClose: string;
}

const TUNE = {
  SNAP: 30, // px: a drop this close to a socket centre plugs in
  NEAR: 62, // px: a drop this close to the live socket (but not in) is a near miss
  GRAB: 70, // px: how far from the plug a finger can grab it
};

export default defineLevel<S, typeof TUNE>({
  id: '66-dead-socket',
  mechanic: 'rules',
  tune: TUNE,
  timeLimit: 16,
  strings: {
    vi: {
      title: 'Ổ Cắm Nào Có Điện?',
      instruction: 'Pin còn 1%! Kéo phích cắm vào ổ CÓ ĐIỆN rồi thả tay.',
      hints: [
        'Ổ nào dán nhãn hoành tráng nhất thường là ổ lười nhất.',
        'Nhìn cái đèn nhỏ phía trên mỗi ổ, đừng nhìn nhãn dán.',
        'Đèn đỏ là công tắc đang tắt. Cắm vào ổ có đèn xanh, thả tay ngay giữa ổ.',
      ],
      fast: '⚡ SẠC NHANH',
      drag: 'Kéo phích cắm lên ☝️',
      dead: 'Ổ đó tắt công tắc! 🔌',
      miss: 'Chân cắm trượt ra ngoài! 😬',
      ok: 'Đang sạc… ⚡ Thoát chết!',
      soClose: '😱 Chỉ lệch có một chút!',
    },
    en: {
      title: 'Which Socket Is On?',
      instruction: 'Battery 1%! Drag the plug into the socket that HAS power, then let go.',
      hints: [
        'The socket with the loudest sticker is usually the laziest.',
        'Look at the small light above each socket, not the sticker.',
        'Red light = switched off. Use the green one, drop right in the middle.',
      ],
      fast: '⚡ FAST CHARGE',
      drag: 'Drag the plug up ☝️',
      dead: 'That socket is switched off! 🔌',
      miss: 'The pins slipped off the socket! 😬',
      ok: 'Charging… ⚡ Saved!',
      soClose: '😱 Off by a hair!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const liveLeft = Math.random() < 0.5; // which side has power
    const stripY = H * 0.3;
    const sockets = [
      { x: W * 0.3, y: stripY, live: liveLeft },
      { x: W * 0.7, y: stripY, live: !liveLeft },
    ];
    const live = sockets.find((k) => k.live)!;
    const dead = sockets.find((k) => !k.live)!;
    const home: Vec = { x: W / 2, y: H * 0.82 };
    const plug: Vec = { ...home };
    let grabbed = false;
    let done = false;
    let won = false;
    const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
    const lose = (tag: string, msg: string, c: number) => {
      done = true;
      grabbed = false;
      fx.text(W / 2, H * 0.55, msg, C.red, 18);
      if (c >= 0.85) fx.text(W / 2, H * 0.55 + 26, s.soClose, C.purple, 14);
      ctx.lose({ tag, closeness: c, focus: { x: live.x, y: live.y } });
    };

    ctx.on('down', (p) => {
      if (done || ctx.over || dist(p, plug) > T.GRAB) return;
      grabbed = true;
      audio.play('tap', { vol: 0.5 });
    });
    ctx.on('move', (p) => {
      if (!grabbed || done) return;
      plug.x = Math.max(20, Math.min(W - 20, p.x));
      plug.y = Math.max(40, Math.min(H - 20, p.y));
    });
    ctx.on('up', () => {
      if (!grabbed || done || ctx.over) return;
      grabbed = false;
      const dl = dist(plug, live);
      if (dl <= T.SNAP) {
        done = true;
        won = true;
        plug.x = live.x;
        plug.y = live.y;
        audio.play('ding');
        haptics.fire('tap');
        fx.text(W / 2, H * 0.55, s.ok, C.green, 18);
        return ctx.win({ x: live.x, y: live.y });
      }
      if (dist(plug, dead) <= T.SNAP) {
        plug.x = dead.x;
        plug.y = dead.y;
        ctx.cue('reverse_trap');
        return lose('plug.dead', s.dead, 0.55);
      }
      if (dl <= T.NEAR) {
        audio.play('error');
        return lose('plug.miss', s.miss, 0.9);
      }
      // dropped far from both: the plug just falls back (fair)
      plug.x = home.x;
      plug.y = home.y;
    });

    return {
      update() {},
      render(g) {
        g.fillStyle = '#f4eee6';
        g.fillRect(0, 0, W, H);
        // the power strip
        g.fillStyle = '#ffffff';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, 24, stripY - 70, W - 48, 144, 22);
        g.fill();
        g.stroke();
        for (const k of sockets) {
          // the switch light (the truth)
          g.fillStyle = k.live ? C.green : C.red;
          g.beginPath();
          g.arc(k.x, stripY - 48, 9, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          // the socket
          g.fillStyle = '#ece6df';
          g.beginPath();
          g.arc(k.x, k.y, 30, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          g.fillStyle = C.ink;
          g.fillRect(k.x - 11, k.y - 4, 6, 9);
          g.fillRect(k.x + 5, k.y - 4, 6, 9);
        }
        // the sticker (the bait), blinking on the dead socket
        if (Math.floor(ctx.time * 3) % 2 === 0 || done) {
          g.fillStyle = C.yellow;
          rr(g, dead.x - 58, stripY + 34, 116, 26, 9);
          g.fill();
          g.stroke();
          text(g, s.fast, dead.x, stripY + 47, 15, C.ink, { weight: 900 });
        }
        // the phone at 1 %
        text(g, '📱', W / 2, H * 0.56, 40, C.ink);
        text(g, '🪫 1%', W / 2, H * 0.63, 18, C.red, { weight: 900 });
        // the cable + the plug
        g.strokeStyle = C.ink;
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(W / 2, H * 0.6);
        g.quadraticCurveTo(W / 2, H * 0.92, plug.x, plug.y + 18);
        g.stroke();
        g.fillStyle = won ? C.green : '#fafafa';
        g.lineWidth = 4;
        rr(g, plug.x - 22, plug.y - 18, 44, 40, 10);
        g.fill();
        g.stroke();
        g.fillStyle = C.ink;
        g.fillRect(plug.x - 10, plug.y - 28, 5, 10);
        g.fillRect(plug.x + 5, plug.y - 28, 5, 10);
        if (!grabbed && !done) {
          // a pill over the cable, so the hint stays readable
          g.fillStyle = '#ffffff';
          g.strokeStyle = C.ink;
          g.lineWidth = 2;
          rr(g, W / 2 - 100, H * 0.73 - 15, 200, 30, 15);
          g.fill();
          g.stroke();
          text(g, s.drag, W / 2, H * 0.73, 15, C.ink);
        }
        const mood: Mood = ctx.over && done ? (won ? 'happy' : 'cry') : grabbed ? 'focus' : 'nervous';
        drawBoy(g, 40, H * 0.93, 0.26, mood);
      },
      timeoutReason() {
        return { tag: 'plug.slow', closeness: dist(plug, live) <= T.NEAR * 2 ? 0.9 : 0.3 };
      },
      debug: () => ({
        liveX: Math.round(live.x),
        liveY: Math.round(live.y),
        deadX: Math.round(dead.x),
        deadY: Math.round(dead.y),
        plugX: Math.round(plug.x),
        plugY: Math.round(plug.y),
        grabbed,
        plugTop: Math.round(home.y - 28),
        H: Math.round(H),
      }),
    };
  },
});
