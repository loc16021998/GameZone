/**
 * LEVEL 27 — "Màn Chơi Cuối Cùng... Thật Đấy!" (15 s)  · mixed · MULTI-TOUCH
 *
 * HOLD "HOÀN THÀNH GAME" for 3 s to win the trophy. Letting go resets the hold.
 * At 99 %:
 *   - a confirm popup lands right over the button ("Are you sure?" [HỦY] [OK]) — HỦY = lose,
 *     OK just closes it, ignoring it is fine
 *   - pieces of the HUD (the time bar, the ✕ button) break off and fall onto the trophy
 * Keep holding with one thumb and BAT the falling pieces away with another finger (2-hand play).
 * Both pieces gone → the hold completes → 🏆.
 *
 * One-pointer safety: on a device that can't report 2 touches (or with a mouse), the hold becomes
 * "sticky" at 99 %: you may lift, bat the pieces with the same finger, then hold again for a
 * moment to finish; and the pieces fall slower. Multi-touch devices also get stickiness the
 * moment the game sees that a 2nd finger never arrives (no 2nd touch within 0.6 s of 99 %).
 *
 * Touch edge cases: the hold belongs to the finger that started it (pointer id); other fingers
 * never steal / end it; a cancelled hold finger (system gesture) counts as letting go.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  button: string;
  sure: string;
  cancel: string;
  ok: string;
  bar: string;
  oneFinger: string;
  cup: string;
  silence: string;
}

const TUNE = {
  HOLD: 3, // seconds of holding
  CRISIS: 0.99, // the twist starts here
  FALL: 1.25, // seconds for a piece to fall onto the trophy (multi-touch)
  FALL_SOLO: 1.9, // … with the one-finger fallback
  GAP: 0.55, // second piece starts this long after the first
  BAT_R: 48, // touch radius to bat a piece away
  SOLO_WAIT: 0.6, // no 2nd finger within this → sticky one-finger mode
  FINISH: 0.25, // extra hold needed after the crisis (sticky mode)
};

interface Piece {
  kind: 'bar' | 'x';
  t: number; // 0..1 fall progress (negative = not started)
  bat: Vec | null; // batted away: flying direction
  start: Vec;
}

export default defineLevel<S, typeof TUNE>({
  id: '27-final-cup',
  mechanic: 'mixed',
  tune: TUNE,
  timeLimit: 15,
  strings: {
    vi: {
      title: 'Màn Chơi Cuối Cùng... Thật Đấy!',
      instruction: 'GIỮ nút "HOÀN THÀNH GAME" 3 giây để nhận cúp!',
      hints: ['Đừng buông tay, dù có chuyện gì xảy ra.', 'Một ngón giữ nút, một ngón đỡ đồ rơi. Dùng cả hai tay!', 'Bảng hỏi kia không cần trả lời. Đặc biệt là nút HỦY.'],
      button: 'HOÀN THÀNH GAME',
      sure: 'Bạn chắc chắn muốn hoàn thành?',
      cancel: 'HỦY',
      ok: 'OK',
      bar: '⏱',
      oneFinger: '1 ngón? Nút sẽ đợi bạn 😌',
      cup: 'CÚP!',
      silence: 'Im lặng là đồng ý 😏',
    },
    en: {
      title: 'The Final Level... For Real!',
      instruction: 'HOLD "FINISH GAME" for 3 s to get the trophy!',
      hints: ["Don't let go, no matter what happens.", 'One finger holds, another catches falling stuff. Use both hands!', "That popup doesn't need an answer. Especially not CANCEL."],
      button: 'FINISH GAME',
      sure: 'Are you sure you want to finish?',
      cancel: 'CANCEL',
      ok: 'OK',
      bar: '⏱',
      oneFinger: 'One finger? The button will wait 😌',
      cup: 'TROPHY!',
      silence: 'Silence means yes 😏',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const cup = { x: W / 2, y: H * 0.38 };
    const btn = { x: W / 2 - 130, y: H * 0.74, w: 260, h: 84 };
    const popup = { x: W / 2 - 140, y: btn.y - 70, w: 280, h: 150 };
    const cancelB = { x: popup.x + 16, y: popup.y + 92, w: 116, h: 44 };
    const okB = { x: popup.x + popup.w - 132, y: popup.y + 92, w: 116, h: 44 };
    let holdId: number | null = null;
    let prog = 0;
    let crisis = false;
    let crisisT = 0;
    let popupOpen = false;
    let sticky = !ctx.multiTouch; // one-finger fallback
    let secondSeen = false;
    let extra = 0; // hold after the crisis in sticky mode
    let won = false;
    let wonT = 0;
    const pieces: Piece[] = [
      { kind: 'bar', t: 0, bat: null, start: { x: W / 2 - 60, y: 20 } },
      { kind: 'x', t: -T.GAP, bat: null, start: { x: W / 2 + 90, y: 20 } },
    ];
    const fall = () => (sticky ? T.FALL_SOLO : T.FALL);
    const posOf = (p: Piece): Vec => {
      const k = clamp(p.t, 0, 1);
      return { x: p.start.x + (cup.x - p.start.x) * k, y: p.start.y + (cup.y - 40 - p.start.y) * k * k };
    };
    const inR = (p: Vec, r: { x: number; y: number; w: number; h: number }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    const resolved = () => pieces.every((p) => p.bat);

    ctx.onTouch('down', (p, id) => {
      if (won) return;
      if (crisis && holdId !== null && id !== holdId) secondSeen = true;
      // popup buttons first (they sit over the hold button on purpose)
      if (crisis && popupOpen && id !== holdId) {
        if (inR(p, cancelB)) {
          audio.play('error');
          return ctx.lose({ tag: 'final.cancel', closeness: 0.99, focus: { x: W / 2, y: popup.y + 60 } });
        }
        if (inR(p, okB)) {
          popupOpen = false;
          audio.play('tick');
          return;
        }
      }
      // bat a falling piece
      if (crisis) {
        for (const pc of pieces) {
          if (pc.bat || pc.t < 0) continue;
          const q = posOf(pc);
          if (Math.hypot(p.x - q.x, p.y - q.y) < T.BAT_R) {
            pc.bat = { x: (q.x < W / 2 ? -1 : 1) * 420, y: -260 };
            audio.play('swat');
            haptics.fire('bump');
            return;
          }
        }
      }
      // start holding
      if (holdId === null && inR(p, { x: btn.x - 12, y: btn.y - 12, w: btn.w + 24, h: btn.h + 24 })) {
        holdId = id;
        audio.play('press');
      }
    });
    const lift = (_p: Vec, id: number) => {
      if (id !== holdId) return;
      holdId = null;
      if (!crisis) {
        if (prog > 0.05) audio.play('error', { vol: 0.5 });
        prog = 0; // letting go resets the hold (before the crisis)
      } else if (!sticky) {
        // multi-touch: lifting during the crisis also resets (the pieces keep falling!)
        prog = 0;
        crisis = false;
        crisisT = 0;
        popupOpen = false;
        for (const pc of pieces) {
          if (!pc.bat) pc.t = pc.kind === 'bar' ? 0 : -T.GAP;
        }
      }
    };
    ctx.onTouch('up', lift);

    return {
      update(dt) {
        if (won) {
          wonT += dt;
          if (wonT > 0.5 && !ctx.over) ctx.win(cup);
          return;
        }
        if (ctx.over) return;
        if (!crisis) {
          if (holdId !== null) {
            prog = Math.min(T.CRISIS, prog + dt / T.HOLD);
            if (prog >= T.CRISIS) {
              crisis = true;
              crisisT = 0;
              // the confirm-popup trap is for 2-hand play; the one-finger fallback must be able to re-press the button
              popupOpen = !sticky;
              audio.play('alarm');
              haptics.fire('near');
            }
          }
          return;
        }
        crisisT += dt;
        // no 2nd finger shows up → the one-finger fallback kicks in
        if (!sticky && !secondSeen && crisisT >= T.SOLO_WAIT) {
          sticky = true;
          popupOpen = false;
          fx.text(W / 2, btn.y - 96, s.oneFinger, C.purple, 15);
        }
        // pieces fall onto the trophy
        for (const pc of pieces) {
          if (pc.bat) {
            pc.start.x += pc.bat.x * dt;
            pc.start.y += pc.bat.y * dt;
            pc.bat.y += 900 * dt;
            continue;
          }
          pc.t += dt / fall();
          if (pc.t >= 1) {
            audio.play('crash');
            haptics.fire('fail');
            return ctx.lose({ tag: 'final.cup', closeness: 0.99, focus: cup });
          }
        }
        if (resolved()) {
          if (popupOpen && crisisT > 0.3) {
            popupOpen = false;
            fx.text(W / 2, popup.y + 20, s.silence, C.ink, 14);
          }
          if (holdId !== null) {
            extra += dt;
            if (!sticky || extra >= T.FINISH) {
              prog = 1;
              won = true;
              audio.play('clear');
              fx.confetti(cup.x, cup.y);
              fx.text(cup.x, cup.y - 90, s.cup, C.yellow, 30);
            }
          }
        }
      },
      render(g) {
        g.fillStyle = '#fff6e0';
        g.fillRect(0, 0, W, H);
        // trophy
        const shake = crisis && !resolved() ? Math.sin(ctx.time * 50) * 2 : 0;
        g.save();
        g.translate(cup.x + shake, cup.y);
        g.fillStyle = C.yellow;
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(-46, -50);
        g.lineTo(46, -50);
        g.quadraticCurveTo(44, 20, 0, 26);
        g.quadraticCurveTo(-44, 20, -46, -50);
        g.fill();
        g.stroke();
        rr(g, -10, 26, 20, 26, 4);
        g.fill();
        g.stroke();
        rr(g, -36, 52, 72, 16, 6);
        g.fill();
        g.stroke();
        text(g, '★', 0, -14, 30, C.white);
        g.restore();
        // falling HUD pieces
        for (const pc of pieces) {
          if (pc.t < 0) continue;
          const q = pc.bat ? pc.start : posOf(pc);
          g.save();
          g.translate(q.x, q.y);
          g.rotate(pc.bat ? ctx.time * 12 : Math.sin(ctx.time * 9) * 0.3);
          g.fillStyle = C.white;
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          if (pc.kind === 'bar') {
            rr(g, -70, -9, 140, 18, 9);
            g.fill();
            g.stroke();
            g.fillStyle = C.teal;
            rr(g, -66, -5, 70, 10, 5);
            g.fill();
          } else {
            rr(g, -20, -20, 40, 40, 12);
            g.fill();
            g.stroke();
            text(g, '✕', 0, 1, 18, C.ink);
          }
          g.restore();
        }
        // the hold button + progress
        const held = holdId !== null;
        g.fillStyle = C.ink;
        rr(g, btn.x, btn.y + 7, btn.w, btn.h, 24);
        g.fill();
        g.fillStyle = held ? '#2fae9c' : C.teal;
        rr(g, btn.x, btn.y + (held ? 4 : 0), btn.w, btn.h, 24);
        g.fill();
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.35)';
        rr(g, btn.x + 6, btn.y + 6 + (held ? 4 : 0), (btn.w - 12) * prog, btn.h - 12, 18);
        g.fill();
        text(g, s.button, W / 2, btn.y + btn.h / 2 - 6 + (held ? 4 : 0), 22, C.white, { stroke: C.ink, strokeWidth: 4 });
        text(g, `${Math.floor(prog * 100)}%`, W / 2, btn.y + btn.h / 2 + 20 + (held ? 4 : 0), 15, C.white);
        // the popup (covers the button on purpose)
        if (popupOpen) {
          g.fillStyle = 'rgba(255,255,255,0.97)';
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, popup.x, popup.y, popup.w, popup.h, 18);
          g.fill();
          g.stroke();
          text(g, s.sure, W / 2, popup.y + 40, 15, C.ink);
          g.fillStyle = C.red;
          rr(g, cancelB.x, cancelB.y, cancelB.w, cancelB.h, 12);
          g.fill();
          g.stroke();
          text(g, s.cancel, cancelB.x + cancelB.w / 2, cancelB.y + cancelB.h / 2 + 1, 17, C.white);
          g.fillStyle = C.blue;
          rr(g, okB.x, okB.y, okB.w, okB.h, 12);
          g.fill();
          g.stroke();
          text(g, s.ok, okB.x + okB.w / 2, okB.y + okB.h / 2 + 1, 17, C.white);
        }
        const mood: Mood = won ? 'happy' : ctx.over ? 'cry' : crisis ? 'panic' : held ? 'focus' : 'neutral';
        drawBoy(g, 44, H * 0.62, 0.55, mood, { look: cup });
      },
      timeoutReason() {
        return { tag: crisis ? 'final.slow' : 'time.out', closeness: crisis ? 0.95 : prog };
      },
      debug: () => {
        const live = pieces.filter((p) => !p.bat && p.t >= 0).map((p) => posOf(p));
        return { prog: +prog.toFixed(3), crisis, sticky, popupOpen, holding: holdId !== null, left: pieces.filter((p) => !p.bat).length, pieces: live.map((q) => `${Math.round(q.x)},${Math.round(q.y)}`).join(' '), btnX: W / 2, btnY: Math.round(btn.y + btn.h / 2), cancelX: Math.round(cancelB.x + cancelB.w / 2), cancelY: Math.round(cancelB.y + cancelB.h / 2) };
      },
    };
  },
});
