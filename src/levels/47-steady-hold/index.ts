/**
 * LEVEL 47 — "Giữ Tay Đừng Rung" (18 s)  · patience  · extra pack 2 (2/6)
 *
 * Two mechanics: HOLD STILL + FAKE NOTIFICATIONS that make you let go.
 *   Press and HOLD the full glass of water (bottom). While you hold it still, the bar fills (4.5 s of holding).
 *   - letting go → you put the glass down: the bar starts over (no loss — an app switch or a real call also
 *     lifts every finger, and that must never count as a loss); the fake notifications come back too
 *   - sliding your finger more than ~22 px → it spills (lose)
 *   - three fake notifications drop in at 25 % / 55 % / 85 % ("Pin 1%", "Có quà", an incoming call) with a big
 *     tempting button; touching it (with another finger) → lose (bait). Ignore them: they leave by themselves.
 * Any loss at ≥ 85 % is a near miss (the last one is the fake call, right before the end).
 * Never starting → time out (slow).
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  hold: string;
  notes: [string, string, string];
  buttons: [string, string, string];
  spilled: string;
  dropped: string;
  again: string;
}

const TUNE = {
  FILL: 4.5, // s of steady holding to win
  STEADY: 22, // px the finger may drift from where it pressed
  NOTE_AT_1: 0.25,
  NOTE_AT_2: 0.55,
  NOTE_AT_3: 0.85,
  NOTE_T: 1.3, // s a notification stays
};

export default defineLevel<S, typeof TUNE>({
  id: '47-steady-hold',
  mechanic: 'patience',
  tune: TUNE,
  timeLimit: 18,
  strings: {
    vi: {
      title: 'Giữ Tay Đừng Rung',
      instruction: 'GIỮ YÊN ly nước tới khi đầy thanh. Đừng nhả, đừng rung!',
      hints: [
        'Nhả tay là phải bưng lại từ đầu, xê dịch ngón tay một chút là đổ nước.',
        'Mấy cái thông báo hiện lên là giả hết, tự nó biến mất.',
        'Cuộc gọi đến lúc gần đầy cũng là giả. Kệ nó, giữ yên thêm chút nữa.',
      ],
      hold: 'GIỮ YÊN',
      notes: ['🔋 Pin còn 1%! Cắm sạc ngay', '🎁 Bạn có 1 phần quà chưa nhận', '📞 Mẹ đang gọi…'],
      buttons: ['Cắm sạc', 'Nhận quà', 'Trả lời'],
      spilled: 'ĐỔ NƯỚC RỒI!',
      dropped: 'RƠI LY!',
      again: 'Đặt ly xuống… bưng lại từ đầu!',
    },
    en: {
      title: 'Hold It Steady',
      instruction: 'HOLD the glass STILL until the bar is full. Don\'t let go, don\'t shake!',
      hints: [
        'Letting go means picking it up again from zero; sliding your finger even a bit spills it.',
        'The notifications that pop up are all fake. They go away on their own.',
        'The call right before the end is fake too. Ignore it, hold a little longer.',
      ],
      hold: 'HOLD STILL',
      notes: ['🔋 Battery 1%! Plug in now', '🎁 You have an unclaimed gift', '📞 Mom is calling…'],
      buttons: ['Plug in', 'Claim', 'Answer'],
      spilled: 'SPILLED!',
      dropped: 'DROPPED!',
      again: 'Put it down… start over!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const glass = { x: W / 2, y: H * 0.74, r: 62 };
    const noteBox = { x: 20, y: H * 0.16, w: W - 40, h: 92 };
    const noteBtn = { x: W / 2 - 70, y: H * 0.16 + 50, w: 140, h: 34 };
    const at = [T.NOTE_AT_1, T.NOTE_AT_2, T.NOTE_AT_3];
    let holdId: number | null = null;
    let origin: Vec = { x: 0, y: 0 };
    let prog = 0;
    let note = -1; // index of the notification on screen (−1 = none)
    let noteT = 0;
    let shown = 0;
    let done = false;
    const lose = (tag: string, msg: string) => {
      done = true;
      fx.text(W / 2, H * 0.55, msg, C.red, 22);
      ctx.lose({ tag, closeness: clamp(prog, 0, 0.97), focus: { x: glass.x, y: glass.y } });
    };
    const inNoteBtn = (p: Vec) => note >= 0 && p.x >= noteBtn.x - 8 && p.x <= noteBtn.x + noteBtn.w + 8 && p.y >= noteBtn.y - 8 && p.y <= noteBtn.y + noteBtn.h + 8;

    ctx.onTouch('down', (p, id) => {
      if (done || ctx.over) return;
      if (inNoteBtn(p)) {
        ctx.cue('reverse_trap');
        return lose('steady.bait', s.dropped);
      }
      if (holdId === null && Math.hypot(p.x - glass.x, p.y - glass.y) <= glass.r + 10) {
        holdId = id;
        origin = { ...p };
        audio.play('press');
      }
    });
    ctx.onTouch('move', (p, id) => {
      if (id !== holdId || done || ctx.over) return;
      if (Math.hypot(p.x - origin.x, p.y - origin.y) > T.STEADY) {
        ctx.cue('physics_wobble');
        lose('steady.spill', s.spilled);
      }
    });
    ctx.onTouch('up', (_p, id) => {
      if (id !== holdId || done || ctx.over) return;
      holdId = null;
      if (prog <= 0) return;
      // put down: start over (never a loss: a system pause lifts fingers too)
      prog = 0;
      shown = 0;
      note = -1;
      audio.play('error', { vol: 0.5 });
      fx.text(W / 2, H * 0.55, s.again, C.purple, 16);
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (note >= 0) {
          noteT += dt;
          if (noteT >= T.NOTE_T) note = -1;
        }
        if (holdId === null) return;
        prog = Math.min(1, prog + dt / T.FILL);
        if (shown < at.length && prog >= at[shown]) {
          note = shown;
          noteT = 0;
          shown++;
          audio.play(note === 2 ? 'alarm' : 'beep', { vol: 0.6 });
          haptics.fire('tap');
        }
        if (prog >= 1) {
          done = true;
          audio.play('clear');
          ctx.win({ x: glass.x, y: glass.y });
        }
      },
      render(g) {
        // the "phone" shakes a little while a notification is up
        const shake = note >= 0 ? Math.sin(ctx.time * 50) * 2 : 0;
        g.fillStyle = '#eaf6ff';
        g.fillRect(0, 0, W, H);
        if (note >= 0) {
          g.fillStyle = C.white;
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, noteBox.x + shake, noteBox.y, noteBox.w, noteBox.h, 16);
          g.fill();
          g.stroke();
          text(g, s.notes[note], W / 2 + shake, noteBox.y + 24, 15, C.ink);
          g.fillStyle = note === 2 ? C.green : C.blue;
          rr(g, noteBtn.x + shake, noteBtn.y, noteBtn.w, noteBtn.h, 12);
          g.fill();
          g.stroke();
          text(g, s.buttons[note], W / 2 + shake, noteBtn.y + noteBtn.h / 2 + 1, 15, C.white, { stroke: C.ink, strokeWidth: 3 });
        }
        // the fill bar
        g.fillStyle = 'rgba(45,34,53,0.12)';
        rr(g, 40, H * 0.44, W - 80, 18, 9);
        g.fill();
        g.fillStyle = prog >= 0.85 ? C.green : C.teal;
        rr(g, 40, H * 0.44, (W - 80) * prog, 18, 9);
        g.fill();
        text(g, `${Math.floor(prog * 100)}%`, W / 2, H * 0.44 + 34, 15, C.ink);
        // the glass
        g.fillStyle = holdId !== null ? '#bfe7ff' : '#d7f0ff';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        g.beginPath();
        g.arc(glass.x, glass.y, glass.r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        text(g, '🥛', glass.x, glass.y - 8, 40, C.ink);
        text(g, s.hold, glass.x, glass.y + 30, 15, C.ink);
        const mood: Mood = ctx.over && !done ? 'cry' : done && prog >= 1 ? 'happy' : note >= 0 ? 'nervous' : 'focus';
        drawBoy(g, 52, H * 0.6, 0.38, done && prog < 1 ? 'cry' : mood);
      },
      timeoutReason() {
        return { tag: 'steady.slow', closeness: clamp(prog, 0, 0.8) };
      },
      debug: () => ({ prog: +prog.toFixed(3), note, shown, holding: holdId !== null, glassX: glass.x, glassY: Math.round(glass.y), noteBtnX: W / 2, noteBtnY: Math.round(noteBtn.y + noteBtn.h / 2) }),
    };
  },
});
