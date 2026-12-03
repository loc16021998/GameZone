/**
 * LEVEL 42 — "Xếp Hàng Nhường Chỗ" (20 s)  · patience  · extra pack ("Đời Thường", 2/5)
 *
 * Reach the counter. TAP anywhere to step forward one spot — when there is room in front of you.
 * The man in front moves up every ~1.5 s (the counter serves someone), then gets served and leaves.
 * The trick: twice, he TURNS HIS HEAD ("Ơ, quên ví!", ~0.7 s of warning) and then STEPS BACK for a moment.
 *   - tapping while he looks back or steps back → you bump into him → lose (NEAR when you were almost there)
 *   - leaving a gap of 2+ spots for too long → someone cuts in → lose
 *   - tapping with no room in front → just a shuffle (no penalty)
 *   - if you stand right behind him when he steps back, he only pushes you back one spot (no penalty)
 *   - a look-back never starts within 0.45 s of his last step, so "follow him right away" is always safe
 *   - the time runs out → lose (slow)
 * Solution: step up right after he moves, freeze while he looks back.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  counter: string;
  forgot: string;
  bump: string;
  cut: string;
}

const TUNE = {
  STEPS: 6, // spots from the start to the counter
  ADVANCE: 1.5, // s between the man's steps forward
  SERVE: 1.0, // s at the counter before he leaves
  LOOK: 0.7, // s of "turning around" warning before a step back
  LOOK_GRACE: 0.45, // a look-back never starts sooner than this after his last step (following him is safe)
  BACK: 0.8, // s he stays one step back
  CUT_GAP: 2, // a gap this wide…
  CUT_T: 1.6, // …for this long = someone cuts in
};

type Man = 'wait' | 'look' | 'back' | 'serve' | 'gone';

export default defineLevel<S, typeof TUNE>({
  id: '42-queue-gap',
  mechanic: 'patience',
  tune: TUNE,
  timeLimit: 20,
  strings: {
    vi: {
      title: 'Xếp Hàng Nhường Chỗ',
      instruction: 'Chạm để nhích lên tới quầy. Đừng để ai chen ngang!',
      hints: [
        'Chạm là nhích lên một bước, khi phía trước còn chỗ.',
        'Ông chú quay đầu "quên ví" là sắp lùi lại đấy. Đứng yên!',
        'Ông ấy vừa nhích thì nhích theo ngay, đừng để hở quá 2 chỗ.',
      ],
      counter: 'QUẦY',
      forgot: 'Ơ, quên ví!',
      bump: 'ĐỤNG LƯNG!',
      cut: 'CÓ NGƯỜI CHEN NGANG!',
    },
    en: {
      title: 'Hold Your Place in Line',
      instruction: 'Tap to step up to the counter. Don\'t let anyone cut in!',
      hints: [
        'A tap = one step forward, when there is room ahead.',
        'When the man turns around ("forgot my wallet!"), he is about to step back. Freeze!',
        'Follow right after he moves, never leave 2 spots open for long.',
      ],
      counter: 'COUNTER',
      forgot: 'Oh, my wallet!',
      bump: 'BUMP!',
      cut: 'SOMEONE CUT IN!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s } = ctx;
    const STEPS = Math.round(T.STEPS);
    // the queue goes up the screen: spot 0 near the bottom (thumb), the counter at the top
    const spotY = (i: number) => H * 0.82 - (i / STEPS) * H * 0.6;
    let me = 0;
    let man = 1; // his spot (he steps back to man - 1 for a moment)
    let manState: Man = 'wait';
    let stateT = 0;
    let nextAdvance = T.ADVANCE;
    let gapT = 0;
    let done = false;
    // two look-backs, at random moments of the trip (seeded in tests)
    // #1 early, by time; #2 by POSITION: when he is one step from the counter (+ a small random wait), so a bump
    // there is a real "so close" for anyone who kept up with him
    const lookAt = [1 + Math.random() * 2, T.LOOK_GRACE + Math.random() * 0.5];
    const lookReady = (i: number) => (i === 0 ? since >= lookAt[0] && man >= 2 : man === STEPS - 1 && sinceAdvance >= lookAt[1]);
    let looks = 0;
    let since = 0;
    let sinceAdvance = 0;
    const gap = () => (manState === 'gone' ? STEPS - me : man - me - 1);
    /** how close to the counter you were: 1–2 steps left = a near miss */
    const closeness = () => Math.min(0.97, 0.55 + (0.45 * me) / Math.max(1, STEPS - 1));
    const lose = (tag: string, msg: string) => {
      done = true;
      fx.text(W / 2, H * 0.4, msg, C.red, 22);
      ctx.lose({ tag, closeness: closeness(), focus: { x: W / 2, y: spotY(me) } });
    };

    ctx.on('down', () => {
      if (done || ctx.over) return;
      if (manState === 'look' || manState === 'back') {
        ctx.cue('caught_sneak');
        return lose('line.bump', s.bump);
      }
      if (gap() < 1) {
        audio.play('tap', { pitch: 0.8 }); // shuffle: no room
        return;
      }
      me++;
      audio.play('pop');
      if (me >= STEPS) {
        done = true;
        audio.play('clear');
        ctx.win({ x: W / 2, y: spotY(STEPS) });
      }
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        since += dt;
        sinceAdvance += dt;
        stateT += dt;
        // someone cuts in if you leave a big gap
        gapT = manState !== 'gone' && gap() >= T.CUT_GAP ? gapT + dt : 0;
        if (gapT >= T.CUT_T) {
          ctx.cue('caught_sneak');
          return lose('line.cut', s.cut);
        }
        switch (manState) {
          case 'wait':
            if (looks < lookAt.length && lookReady(looks) && sinceAdvance >= T.LOOK_GRACE && man < STEPS) {
              manState = 'look';
              stateT = 0;
              looks++;
              audio.play('ahem');
              break;
            }
            nextAdvance -= dt;
            if (nextAdvance <= 0) {
              nextAdvance = T.ADVANCE;
              if (man >= STEPS) {
                manState = 'serve';
                stateT = 0;
              } else {
                man++;
                sinceAdvance = 0;
                audio.play('tick', { vol: 0.5 });
              }
            }
            break;
          case 'look':
            if (stateT >= T.LOOK) {
              manState = 'back';
              stateT = 0;
              man--;
              // right behind him: he pushes you back one spot (you did nothing wrong: no loss)
              if (me > man - 1) me = Math.max(0, man - 1);
              audio.play('boing');
            }
            break;
          case 'back':
            if (stateT >= T.BACK) {
              manState = 'wait';
              stateT = 0;
              man++;
              sinceAdvance = 0;
            }
            break;
          case 'serve':
            if (stateT >= T.SERVE) {
              manState = 'gone';
              audio.play('ding');
            }
            break;
        }
      },
      render(g) {
        g.fillStyle = '#f6efe3';
        g.fillRect(0, 0, W, H);
        // the counter
        g.fillStyle = C.wood;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, 60, spotY(STEPS) - 46, W - 120, 34, 10);
        g.fill();
        g.stroke();
        text(g, s.counter, W / 2, spotY(STEPS) - 29, 16, C.ink);
        // floor marks
        for (let i = 0; i <= STEPS; i++) {
          g.strokeStyle = 'rgba(45,34,53,0.18)';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(W / 2 - 40, spotY(i) + 30);
          g.lineTo(W / 2 + 40, spotY(i) + 30);
          g.stroke();
        }
        // the man in front (a big blue coat), turning around when he looks back
        if (manState !== 'gone') {
          const y = spotY(Math.min(man, STEPS));
          g.fillStyle = manState === 'look' || manState === 'back' ? '#e76f51' : C.blue;
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, W / 2 - 34, y - 30, 68, 64, 18);
          g.fill();
          g.stroke();
          g.fillStyle = C.skin;
          g.beginPath();
          g.arc(W / 2, y - 44, 20, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          if (manState === 'look' || manState === 'back') {
            text(g, '👀', W / 2, y - 46, 20, C.ink);
            text(g, s.forgot, W / 2 + 70, y - 70, 15, C.ink, { stroke: C.white, strokeWidth: 4 });
          }
        }
        // the gap warning
        if (gapT > 0) text(g, '⚠️', W - 40, spotY(me) - 40, 26, C.red);
        const mood: Mood = done && ctx.over && me < STEPS ? 'cry' : me >= STEPS ? 'happy' : manState === 'look' ? 'nervous' : 'focus';
        drawBoy(g, W / 2, spotY(me) + 10, 0.36, mood);
      },
      timeoutReason() {
        return { tag: 'line.slow', closeness: Math.min(0.9, (me + 1) / STEPS) };
      },
      debug: () => ({ me, man, state: manState, gap: gap(), gapT: +gapT.toFixed(2), looks, look0: +lookAt[0].toFixed(2), look1: +lookAt[1].toFixed(2) }),
    };
  },
});
