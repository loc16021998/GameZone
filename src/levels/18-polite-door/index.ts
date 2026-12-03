/**
 * LEVEL 18 — "Cánh Cửa Của Sự Lễ Phép" (10 s)  · misdirection
 *
 * A door with a huge sign: ĐẨY (PUSH). Swiping the door AWAY (up) = pushing: it rattles and
 * bounces back. Too many pushes and it slams back into the kid (lose).
 * The truth: drag the door TOWARD you (down) in one continuous pull to open it.
 * Letting go half-way swings it shut again. After 3 pushes the sign tilts and shows the joke.
 *
 * Touch edge cases: only a drag that STARTS on the door counts; one push per swipe (no "machine-gun"
 * pushes from one finger wiggling); a cancelled pointer (system gesture) swings the door shut.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  sign: string;
  signSub: string;
  stuck: string;
  joke: string;
  open: string;
  ouch: string;
  think: string;
}

const TUNE = {
  PULL_NEED: 110, // virtual px of pull (toward you) to open
  SWIPE_MIN: 26, // px up = one push
  PUSH_MAX: 5, // the 5th push slams the door into the kid
  SLOP: 24, // touch slop around the door
};

export default defineLevel<S, typeof TUNE>({
  id: '18-polite-door',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 10,
  strings: {
    vi: {
      title: 'Cánh Cửa Của Sự Lễ Phép',
      instruction: 'Mở cửa bước vào trong 10 giây!',
      hints: ['Biển ghi gì thì… chưa chắc cửa nghe theo.', 'Thử VUỐT cánh cửa về phía mình xem.', 'Kéo một mạch xuống dưới, đừng buông giữa chừng.'],
      sign: 'ĐẨY',
      signSub: '(PUSH)',
      stuck: 'Kẹt!',
      joke: '…đẩy thì đố mở được 😏',
      open: 'Mời vào!',
      ouch: 'BỐP!',
      think: '…kéo thử?',
    },
    en: {
      title: 'The Door of Good Manners',
      instruction: 'Open the door and walk in within 10 s!',
      hints: ["The sign says one thing… the door may disagree.", 'Try SWIPING the door toward yourself.', "Pull down in one go, don't let go half-way."],
      sign: 'PUSH',
      signSub: '(ĐẨY)',
      stuck: 'Stuck!',
      joke: '…good luck pushing 😏',
      open: 'Come in!',
      ouch: 'BONK!',
      think: '…pull, maybe?',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const door = { x: W / 2 - 85, y: H * 0.2, w: 170, h: H * 0.48 };
    let open = 0; // 0..1 current pull
    let best = 0;
    let pushes = 0;
    let dragging = false;
    let startY = 0;
    let pushedThisSwipe = false;
    let rattle = 0;
    let opened = false;
    let walkIn = 0;

    const onDoor = (p: { x: number; y: number }) =>
      p.x > door.x - T.SLOP && p.x < door.x + door.w + T.SLOP && p.y > door.y - T.SLOP && p.y < door.y + door.h + T.SLOP;

    ctx.on('down', (p) => {
      if (opened || !onDoor(p)) return;
      dragging = true;
      startY = p.y;
      pushedThisSwipe = false;
    });
    ctx.on('move', (p) => {
      if (!dragging || opened) return;
      const dy = p.y - startY;
      if (dy > 0) {
        open = clamp(dy / T.PULL_NEED, 0, 1);
        best = Math.max(best, open);
        if (open >= 1) {
          opened = true;
          dragging = false;
          audio.play('whoosh');
          haptics.fire('tap');
          fx.text(W / 2, door.y - 16, s.open, C.green, 26);
        }
      } else if (dy < -T.SWIPE_MIN && !pushedThisSwipe) {
        // a push: the door rattles and refuses
        pushedThisSwipe = true;
        pushes++;
        rattle = 0.35;
        ctx.cue('reverse_trap', { pitch: 0.8 + pushes * 0.08 }); // pushed a PULL door
        haptics.fire('bump');
        if (pushes >= T.PUSH_MAX) {
          fx.text(W / 2, H * 0.72, s.ouch, C.red, 34);
          audio.play('crash');
          ctx.lose({ tag: 'door.push', closeness: Math.min(0.5, best), focus: { x: W / 2, y: H * 0.75 } });
        } else {
          fx.text(W / 2 + (Math.random() - 0.5) * 60, door.y + 40, s.stuck, C.ink, 22);
        }
      }
    });
    ctx.on('up', () => {
      dragging = false; // half-way pull: the door swings back (update)
    });

    return {
      update(dt) {
        rattle = Math.max(0, rattle - dt);
        if (!dragging && !opened) open = Math.max(0, open - dt * 3);
        if (opened) {
          open = 1;
          walkIn += dt;
          if (walkIn > 0.45 && !ctx.over) ctx.win({ x: W / 2, y: door.y + door.h / 2 });
        }
      },
      render(g) {
        g.fillStyle = '#efe3cf';
        g.fillRect(0, 0, W, H);
        // wall + frame
        g.fillStyle = '#d8c4a8';
        g.fillRect(0, H * 0.68, W, H * 0.32);
        g.fillStyle = C.ink;
        rr(g, door.x - 10, door.y - 10, door.w + 20, door.h + 10, 8);
        g.fill();
        // dark room behind
        g.fillStyle = '#2b2140';
        g.fillRect(door.x, door.y, door.w, door.h);
        // the door panel swings toward you around the left hinge: drawn narrower + wider-lit as it opens
        const shake = rattle > 0 ? Math.sin(rattle * 80) * 4 : 0;
        const k = 1 - open * 0.82;
        g.save();
        g.translate(door.x + shake, door.y);
        g.fillStyle = '#b5774a';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(door.w * k, -open * 18);
        g.lineTo(door.w * k, door.h + open * 18);
        g.lineTo(0, door.h);
        g.closePath();
        g.fill();
        g.stroke();
        // handle (a PULL handle: the honest clue)
        g.fillStyle = '#e8c15a';
        rr(g, door.w * k - 26, door.h * 0.5 - 22, 10, 44, 5);
        g.fill();
        g.stroke();
        // sign
        if (k > 0.35) {
          const tilt = pushes >= 3 ? 0.22 : 0;
          g.save();
          g.translate((door.w * k) / 2, door.h * 0.3);
          g.rotate(tilt);
          g.fillStyle = C.white;
          rr(g, -62 * k, -30, 124 * k, 64, 10);
          g.fill();
          g.stroke();
          text(g, s.sign, 0, -6, 34 * k, C.red);
          text(g, s.signSub, 0, 22, 13 * k, C.ink);
          g.restore();
          if (pushes >= 3) text(g, s.joke, (door.w * k) / 2, door.h * 0.3 + 52, 12, C.ink, { weight: 700 });
        }
        g.restore();
        // pull arrow appears after a couple of pushes (the kid's own idea)
        const mood: Mood = ctx.over && !opened ? 'cry' : opened ? 'happy' : pushes >= 2 ? 'nervous' : 'focus';
        const kidY = H * 0.86 - walkIn * 120;
        drawBoy(g, W / 2, kidY, 0.8 - walkIn * 0.4, mood, { look: { x: W / 2, y: door.y + 40 } });
        if (pushes >= 2 && !opened && !ctx.over) bubble(g, W / 2 + 40, H * 0.78, pushes >= 4 ? s.think : '???', 15);
        // progress hint while pulling
        if (open > 0 && !opened) {
          g.fillStyle = 'rgba(60,198,179,0.85)';
          rr(g, W / 2 - 60, door.y + door.h + 16, 120 * open, 10, 5);
          g.fill();
        }
      },
      timeoutReason() {
        return { tag: best > 0 ? 'door.slow' : 'time.out', closeness: best };
      },
      debug: () => ({ open: +open.toFixed(2), pushes, doorX: door.x + door.w / 2, doorY: door.y + door.h / 2 }),
    };
  },
});
