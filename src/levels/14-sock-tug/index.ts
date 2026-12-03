/**
 * LEVEL 14 — "Sock Tug"  (paradox: to get it, let go)
 *
 * The dog has your sock. Pulling (holding a finger down) makes the dog EXCITED and wears the
 * sock out: pull too long and it tears. Let go and the dog gets bored: it yawns and drops the
 * sock for a moment → TAP the sock to grab it. Two socks to get back.
 * Second sock: the dog learned to FAKE-yawn (tell: one eye stays open). Tapping a fake yawn gets
 * the sock snatched back and a little torn.
 * Last seconds: the dog is hyper and needs longer to get bored.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { bubble, C, circle, clamp, dist, ellipse, rand, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  yawn: string;
  grab: string;
  snatch: string;
  torn: string;
  second: string;
  tear: string;
  fun: string;
}

/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  TEAR_RATE: 0.35, // sock damage per second of pulling (≈ 2.9 s of pulling tears it)
  FUN_UP: 0.6, // dog excitement per second while you pull
  FUN_DOWN: 0.5, // ...lost per second while you don't
  BORED_TIME: 1.2, // s of calm (excitement at 0) before the yawn
  YAWN_TIME: 0.45, // yawn wind-up before the drop
  DROP_WINDOW: 0.9, // s the sock lies on the floor
  FAKE_CHANCE: 0.4, // second sock: chance a yawn is fake
  FAKE_PENALTY: 0.25, // tear added when you fall for a fake
  SOCKS: 2,
  FINAL_AT: 5,
};

type Phase = 'tug' | 'yawn' | 'fake' | 'dropped';

export default defineLevel<S, typeof TUNE>({
  id: '14-sock-tug',
  mechanic: 'rules',
  tune: TUNE,
  timeLimit: 22,
  strings: {
    vi: {
      title: 'Giành Lại Chiếc Tất',
      instruction: 'Lấy lại 2 chiếc tất từ con chó!',
      hints: [
        'Càng kéo, con chó càng vui. Và tất càng rách.',
        'Buông tay ra. Chó chán thì sẽ ngáp và nhả tất. Lúc đó chạm vào tất!',
        'Chiếc thứ hai: nếu chó ngáp mà vẫn hé một mắt, đó là ngáp giả. Đừng chạm.',
      ],
      yawn: 'Oáp~',
      grab: 'Lấy được!',
      snatch: 'Hớ! 😏',
      torn: 'RÁCH RỒI!',
      second: 'Nó ngậm chiếc thứ hai rồi...',
      tear: '🧦 độ rách',
      fun: '🐶 độ hăng',
    },
    en: {
      title: 'Sock Tug',
      instruction: 'Get your 2 socks back from the dog!',
      hints: [
        'The more you pull, the happier the dog. And the more torn the sock.',
        'Let go. A bored dog yawns and drops the sock. Then tap the sock!',
        'Second sock: a yawn with one eye still open is a FAKE yawn. Don\'t tap.',
      ],
      yawn: 'Yaaawn~',
      grab: 'Got it!',
      snatch: 'Gotcha! 😏',
      torn: 'IT RIPPED!',
      second: 'It grabbed the second one...',
      tear: '🧦 tear',
      fun: '🐶 excitement',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, input, audio, fx, s, haptics } = ctx;
    const dog = { x: W / 2, y: Math.round(H * 0.28) };
    const floorY = Math.round(H * 0.58);
    const sockSpot = { x: W / 2 + 10, y: floorY };
    let phase: Phase = 'tug';
    let phaseT = 0;
    let fun = 0.6;
    let tear = 0;
    let calm = 0;
    let got = 0;
    let fakeHits = 0;
    let barkT = 0;
    let torn = false;

    const final = () => ctx.timeLimit - ctx.time < T.FINAL_AT;
    const socksNeeded = () => Math.max(1, Math.round(T.SOCKS));

    function setPhase(p: Phase) {
      phase = p;
      phaseT = 0;
    }

    function grab() {
      got++;
      audio.play('pop', { pitch: 1.2 });
      audio.play('sparkle');
      haptics.fire('bump');
      fx.text(sockSpot.x, sockSpot.y - 40, s.grab, C.green, 24);
      fx.burst(sockSpot.x, sockSpot.y, { count: 10, colors: [C.yellow, C.white], speed: 180 });
      if (got >= socksNeeded()) return ctx.win({ x: sockSpot.x, y: sockSpot.y });
      // the dog grabs the second sock, now a bit wiser
      fun = 0.8;
      tear = 0;
      calm = 0;
      setPhase('tug');
      fx.text(dog.x, dog.y - 70, s.second, C.ink, 16);
    }

    ctx.on('down', (p) => {
      if (phase === 'dropped' && dist(p.x, p.y, sockSpot.x, sockSpot.y) < 90) return grab();
      if (phase === 'fake') {
        // fell for the fake yawn
        fakeHits++;
        tear = Math.min(1, tear + T.FAKE_PENALTY);
        fun = 1;
        ctx.cue('reverse_trap'); // tugged during the fake yawn
        haptics.fire('tap');
        fx.text(dog.x, dog.y - 70, s.snatch, C.red, 22);
        setPhase('tug');
      }
    });

    return {
      update(dt) {
        phaseT += dt;
        if (ctx.over) return;
        const pulling = input.down;

        if (phase === 'tug') {
          if (pulling) {
            fun = Math.min(1, fun + T.FUN_UP * dt);
            tear += T.TEAR_RATE * dt;
            calm = 0;
            barkT -= dt;
            if (barkT <= 0) {
              barkT = rand(0.5, 0.9);
              audio.play('meow', { pitch: 0.6, vol: 0.5 }); // a playful growl
            }
          } else {
            fun = Math.max(0, fun - T.FUN_DOWN * dt);
            if (fun <= 0) calm += dt;
          }
          const bored = T.BORED_TIME * (final() ? 1.4 : 1);
          if (fun <= 0 && calm >= bored) {
            const fake = got >= 1 && Math.random() < T.FAKE_CHANCE;
            setPhase(fake ? 'fake' : 'yawn');
            audio.play('ahem', { pitch: 0.7 });
          }
        } else if (phase === 'yawn') {
          if (pulling) {
            fun = 0.5; // grabbing at it wakes it up again
            setPhase('tug');
          } else if (phaseT >= T.YAWN_TIME) {
            setPhase('dropped');
            audio.play('pop', { pitch: 0.7 });
          }
        } else if (phase === 'fake') {
          if (phaseT >= T.YAWN_TIME + 0.4) {
            calm = 0;
            setPhase('tug'); // the next yawn will come soon
          }
        } else if (phase === 'dropped') {
          if (phaseT >= T.DROP_WINDOW) {
            fun = 0.7;
            calm = 0;
            audio.play('boing', { pitch: 0.8 });
            setPhase('tug');
          }
        }

        if (tear >= 1 && !torn) {
          torn = true;
          audio.play('crash', { vol: 0.5 });
          fx.shake(8, 0.35);
          fx.text(W / 2, floorY - 60, s.torn, C.red, 26);
          ctx.lose({ tag: fakeHits ? 'tug.fake' : 'tug.tear', closeness: got / socksNeeded() + 0.1, focus: { x: W / 2, y: floorY - 60 } });
        }
      },

      render(g) {
        const t = ctx.time;
        g.fillStyle = '#e7f3ff';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#d6b48c';
        g.fillRect(0, floorY + 20, W, H - floorY);
        g.fillStyle = C.ink;
        g.fillRect(0, floorY + 18, W, 3);

        // the sock: in the dog's mouth (stretched toward your finger) or on the floor
        const mouth = { x: dog.x, y: dog.y + 40 };
        const sockColor = got === 0 ? '#ff8fb1' : '#7bc4ff';
        if (phase === 'dropped') {
          const pulse = 1 + Math.sin(t * 12) * 0.06;
          g.save();
          g.translate(sockSpot.x, sockSpot.y);
          g.scale(pulse, pulse);
          drawSock(g, 0, 0, sockColor, tear);
          g.restore();
          g.strokeStyle = C.yellow;
          g.lineWidth = 3;
          circle(g, sockSpot.x, sockSpot.y, 44 + Math.sin(t * 12) * 4);
          g.stroke();
        } else if (!torn) {
          const end = input.down && phase === 'tug' ? { x: input.x, y: Math.max(mouth.y + 40, input.y) } : { x: mouth.x + 6, y: mouth.y + 70 };
          g.strokeStyle = sockColor;
          g.lineWidth = 16 - tear * 8;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(mouth.x, mouth.y);
          g.quadraticCurveTo((mouth.x + end.x) / 2 + Math.sin(t * 8) * 6, (mouth.y + end.y) / 2, end.x, end.y);
          g.stroke();
          g.lineCap = 'butt';
        }

        drawDog(g, dog.x, dog.y, t, fun, phase, phaseT, T.YAWN_TIME);
        if (phase === 'yawn' || phase === 'fake') bubble(g, dog.x + 40, dog.y - 50, s.yawn, 16);

        // meters
        meter(g, 20, H - 70, W / 2 - 30, tear, C.red, s.tear);
        meter(g, W / 2 + 10, H - 70, W / 2 - 30, fun, C.yellow, s.fun);
        text(g, '🧦'.repeat(got) + '▫️'.repeat(Math.max(0, socksNeeded() - got)), W / 2, H - 28, 18, C.ink);

        const mood: Mood = torn ? 'cry' : ctx.over ? 'happy' : phase === 'dropped' ? 'shock' : input.down ? 'focus' : 'nervous';
        drawBoy(g, 60, floorY - 40, 0.6, mood, { t, look: dog });
      },

      timeoutReason() {
        return { tag: 'tug.slow', closeness: got / socksNeeded() + 0.1 };
      },
    };
  },
});

function meter(g: CanvasRenderingContext2D, x: number, y: number, w: number, v: number, color: string, label: string) {
  text(g, label, x, y - 10, 12, C.ink, { align: 'left', weight: 700 });
  g.fillStyle = C.white;
  g.strokeStyle = C.ink;
  g.lineWidth = 2;
  rr(g, x, y, w, 12, 6);
  g.fill();
  g.stroke();
  g.fillStyle = color;
  if (v > 0) {
    rr(g, x + 2, y + 2, (w - 4) * clamp(v, 0, 1), 8, 4);
    g.fill();
  }
}

function drawSock(g: CanvasRenderingContext2D, x: number, y: number, color: string, tear: number) {
  g.fillStyle = color;
  g.strokeStyle = C.ink;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x - 10, y - 30);
  g.lineTo(x + 10, y - 30);
  g.lineTo(x + 10, y + 4);
  g.quadraticCurveTo(x + 34, y + 6, x + 30, y + 20);
  g.lineTo(x - 6, y + 20);
  g.quadraticCurveTo(x - 14, y + 18, x - 10, y);
  g.closePath();
  g.fill();
  g.stroke();
  if (tear > 0.4) {
    g.fillStyle = C.ink;
    circle(g, x, y - 10, 3 + tear * 3);
    g.fill();
  }
}

function drawDog(g: CanvasRenderingContext2D, x: number, y: number, t: number, fun: number, phase: Phase, phaseT: number, yawnTime: number) {
  const FUR = '#f3c58a';
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  // tail wags with excitement
  const wag = Math.sin(t * (4 + fun * 26)) * (6 + fun * 18);
  g.strokeStyle = FUR;
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(x + 60, y + 50);
  g.quadraticCurveTo(x + 90, y + 30 + wag * 0.3, x + 96 + wag, y + 6);
  g.stroke();
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  g.fillStyle = FUR;
  ellipse(g, x + 20, y + 60, 70, 40);
  g.fill();
  g.stroke();
  // head
  circle(g, x, y, 46);
  g.fill();
  g.stroke();
  g.fillStyle = '#c98f55';
  for (const sx of [-1, 1]) {
    g.beginPath();
    g.ellipse(x + sx * 42, y + 4, 14, 30, sx * 0.3, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  const yawning = phase === 'yawn' || phase === 'fake';
  const k = yawning ? clamp(phaseT / yawnTime, 0, 1) : 0;
  // eyes: closed while yawning... except the fake one keeps an eye on you
  g.fillStyle = C.ink;
  if (yawning) {
    g.beginPath();
    g.moveTo(x - 24, y - 8);
    g.lineTo(x - 10, y - 8);
    g.stroke();
    if (phase === 'fake') {
      circle(g, x + 16, y - 8, 4.5);
      g.fill();
    } else {
      g.beginPath();
      g.moveTo(x + 10, y - 8);
      g.lineTo(x + 24, y - 8);
      g.stroke();
    }
  } else {
    circle(g, x - 16, y - 8, 4.5 + fun * 1.5);
    g.fill();
    circle(g, x + 16, y - 8, 4.5 + fun * 1.5);
    g.fill();
  }
  g.fillStyle = '#3b2a20';
  ellipse(g, x, y + 10, 9, 6);
  g.fill();
  // mouth: open wide when yawning
  g.fillStyle = '#c84b5a';
  if (yawning) {
    ellipse(g, x, y + 32, 12, 6 + k * 12);
    g.fill();
    g.stroke();
  } else if (phase === 'dropped') {
    ellipse(g, x, y + 30, 10, 5);
    g.fill();
    g.stroke();
  }
}
