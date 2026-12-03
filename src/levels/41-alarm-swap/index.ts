/**
 * LEVEL 41 — "Báo Thức Đổi Giờ" (15 s)  · timing  · extra pack ("Đời Thường", 1/5)
 *
 * Turn the alarm OFF. Two big buttons: "Tắt" and "Báo lại 5 phút".
 *   - Like a real phone, a button only fires when you LIFT your finger (pointer up), over the button under it NOW.
 *   - The two buttons SWAP places on a steady beat. Fair warning: ~0.35 s before each swap they shake and a "⇄"
 *     appears with a "tick".
 * The trick: press "Tắt" slowly right before a swap → when you lift, "Báo lại" is under your finger.
 *   - lift on "Báo lại" right after a swap you didn't see coming → lose, NEAR (you did aim at "Tắt")
 *   - lift on "Báo lại" otherwise → lose (plain)
 *   - lift on "Tắt" → win · lift elsewhere → nothing · the alarm rings out (15 s) → lose (late)
 * Solution: a quick tap right AFTER a swap.
 * A cancelled touch (pointercancel, app switch, lost focus) never fires a button (Input.cancelled).
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  off: string;
  snooze: string;
  snoozed: string;
  clock: string;
}

const TUNE = {
  SWAP_EVERY: 1.3, // s between swaps (a steady beat)
  WARN: 0.35, // s of shaking + "⇄" before each swap
  FIRST_SWAP: 1.1, // s before the first swap
  FOOLED_WINDOW: 0.9, // a swap this recent while your finger was down = "you aimed at Tắt" → near miss
};

type Slot = 'L' | 'R';

export default defineLevel<S, typeof TUNE>({
  id: '41-alarm-swap',
  mechanic: 'timing',
  tune: TUNE,
  timeLimit: 15,
  strings: {
    vi: {
      title: 'Báo Thức Đổi Giờ',
      instruction: 'Bấm TẮT báo thức! Đừng bấm nhầm "Báo lại".',
      hints: [
        'Hai cái nút này đổi chỗ theo nhịp. Nghe tiếng "tách" là sắp đổi đấy.',
        'Nút chỉ tính lúc bạn NHẢ tay ra, không phải lúc chạm xuống.',
        'Chạm thật nhanh gọn ngay sau khi chúng vừa đổi chỗ xong.',
      ],
      off: 'TẮT',
      snooze: 'Báo lại 5 phút',
      snoozed: 'BÁO LẠI SAU 5 PHÚT 😴',
      clock: '06:30',
    },
    en: {
      title: 'The Alarm That Swaps',
      instruction: 'Turn the alarm OFF! Don\'t hit "Snooze".',
      hints: [
        'These two buttons swap places on a beat. Hear the "tick"? A swap is coming.',
        'A button only counts when you LIFT your finger, not when you touch it.',
        'Tap quick and clean right after they finish swapping.',
      ],
      off: 'OFF',
      snooze: 'Snooze 5 min',
      snoozed: 'SNOOZED FOR 5 MINUTES 😴',
      clock: '06:30',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const bw = 150;
    const bh = 96;
    const by = H * 0.66;
    const slot: Record<Slot, { x: number; y: number; w: number; h: number }> = {
      L: { x: W / 2 - bw - 8, y: by, w: bw, h: bh },
      R: { x: W / 2 + 8, y: by, w: bw, h: bh },
    };
    let offSlot: Slot = 'L';
    let toSwap = T.FIRST_SWAP;
    let swaps = 0;
    let sinceSwap = 99;
    let warned = false;
    let downId: number | null = null;
    let downAt = 0;
    let swappedWhileDown = false;
    let done = false;
    const at = (p: { x: number; y: number }): Slot | null => {
      for (const k of ['L', 'R'] as Slot[]) {
        const r = slot[k];
        if (p.x >= r.x - 6 && p.x <= r.x + r.w + 6 && p.y >= r.y - 6 && p.y <= r.y + r.h + 6) return k;
      }
      return null;
    };
    const center = (k: Slot) => ({ x: slot[k].x + bw / 2, y: by + bh / 2 });

    ctx.onTouch('down', (p, id) => {
      if (done || downId !== null || !at(p)) return;
      downId = id;
      downAt = ctx.time;
      swappedWhileDown = false;
      audio.play('press');
    });
    ctx.onTouch('up', (p, id) => {
      if (id !== downId) return;
      downId = null;
      // a cancelled touch (edge swipe, incoming call, app switch) is never a press, like on a real phone
      if (done || ctx.over || ctx.input.cancelled) return;
      const k = at(p);
      if (!k) return;
      if (k === offSlot) {
        done = true;
        audio.play('clear');
        haptics.fire('tap');
        ctx.win(center(k));
        return;
      }
      // "Báo lại" under the finger at release
      done = true;
      const fooled = swappedWhileDown && sinceSwap < T.FOOLED_WINDOW;
      ctx.cue('reverse_trap');
      fx.text(W / 2, H * 0.5, s.snoozed, C.purple, 18);
      ctx.lose({ tag: 'wake.snooze', closeness: fooled ? 0.93 : 0.4, focus: center(k) });
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        sinceSwap += dt;
        toSwap -= dt;
        if (!warned && toSwap <= T.WARN) {
          warned = true;
          audio.play('tick', { pitch: 1.3 });
        }
        if (toSwap <= 0) {
          offSlot = offSlot === 'L' ? 'R' : 'L';
          swaps++;
          sinceSwap = 0;
          warned = false;
          toSwap += T.SWAP_EVERY;
          if (downId !== null) swappedWhileDown = true;
          // a sound only: a vibration every 1.3 s would be maddening (the trick itself buzzes when it fools you)
          audio.play('flip', { vol: 0.5 });
        }
      },
      render(g) {
        g.fillStyle = '#1f2540';
        g.fillRect(0, 0, W, H);
        // the phone with the ringing clock
        const ring = Math.sin(ctx.time * 30) * 3;
        g.fillStyle = '#2c3560';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, 40, 60, W - 80, H * 0.48, 26);
        g.fill();
        g.stroke();
        text(g, s.clock, W / 2 + ring, H * 0.2, 52, C.white, { stroke: C.ink, strokeWidth: 6 });
        text(g, '⏰', W / 2 - ring, H * 0.34, 40, C.yellow);
        // the two buttons (shaking + ⇄ right before a swap)
        const warn = toSwap <= T.WARN && !done;
        const shake = warn ? Math.sin(ctx.time * 60) * 4 : 0;
        for (const k of ['L', 'R'] as Slot[]) {
          const r = slot[k];
          const isOff = k === offSlot;
          const pressed = downId !== null;
          g.fillStyle = isOff ? C.red : '#8a7cff';
          g.strokeStyle = C.ink;
          g.lineWidth = 4;
          rr(g, r.x + shake, r.y + (pressed ? 3 : 0), r.w, r.h, 22);
          g.fill();
          g.stroke();
          text(g, isOff ? s.off : s.snooze, r.x + r.w / 2 + shake, r.y + r.h / 2 + (pressed ? 4 : 1), isOff ? 30 : 17, C.white, { stroke: C.ink, strokeWidth: 4 });
        }
        if (warn) text(g, '⇄', W / 2, by - 26, 34, C.yellow, { stroke: C.ink, strokeWidth: 5 });
        const mood: Mood = ctx.over && !done ? 'cry' : done ? 'happy' : warn ? 'nervous' : 'sleepy';
        drawBoy(g, W / 2, H * 0.92, 0.42, mood);
      },
      timeoutReason() {
        return { tag: 'wake.late', closeness: 0.3 };
      },
      debug: () => {
        const off = center(offSlot);
        const sn = center(offSlot === 'L' ? 'R' : 'L');
        return { offX: off.x, offY: off.y, snoozeX: sn.x, snoozeY: sn.y, toSwap: +toSwap.toFixed(3), sinceSwap: +Math.min(sinceSwap, 99).toFixed(3), swaps, holding: downId !== null, heldFor: downId !== null ? +(ctx.time - downAt).toFixed(2) : 0 };
      },
    };
  },
});
