/**
 * LEVEL 24 — "Chụp Ảnh Nhóm Không Nhắm Mắt" (15 s)  · rules
 *
 * Take the group photo when all 4 have their eyes open and smile.
 * Trap: while the FLASH is on, the kid always blinks 0.1 s after the shutter. The flash toggle
 * only turns off with a SWIPE across it (a tap just says "swipe!").
 * The three others blink now and then: shoot between blinks.
 *
 * Fairness: the others' blinks are scheduled so an all-open window of ≥ 0.9 s comes every ≤ 2 s.
 * Touch edge cases: the flash swipe must start on the switch (≥ 36 px sideways); the shutter fires
 * on finger-down (instant, like a real camera); one shot per attempt.
 */
import { drawAdult } from '../../characters/Adult';
import { drawBoy } from '../../characters/Boy';
import { C, rand, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  flash: string;
  swipe: string;
  off: string;
  smile: string;
  cheese: string;
}

const TUNE = {
  SWIPE: 36, // sideways px across the switch to turn the flash off
  BLINK: 0.28, // blink duration of the others
  GAP_MIN: 0.9, // guaranteed all-open window
  GAP_MAX: 1.6,
  KID_DELAY: 0.1, // flash → the kid blinks this long after the shutter
};

export default defineLevel<S, typeof TUNE>({
  id: '24-group-photo',
  mechanic: 'rules',
  tune: TUNE,
  timeLimit: 15,
  strings: {
    vi: {
      title: 'Chụp Ảnh Nhóm Không Nhắm Mắt',
      instruction: 'Chụp khi cả 4 người mở mắt và cười!',
      hints: ['Ánh đèn flash làm ai đó nhắm mắt đấy.', 'Công tắc flash không chịu chạm. Phải VUỐT.', 'Tắt flash trước, rồi chụp lúc không ai chớp mắt.'],
      flash: '⚡ FLASH',
      swipe: 'Vuốt cơ!',
      off: 'Flash TẮT',
      smile: 'Cười lên nào!',
      cheese: 'Cheese!',
    },
    en: {
      title: 'Group Photo, Eyes Open',
      instruction: 'Shoot when all 4 have eyes open and smile!',
      hints: ['The flash makes someone blink.', "The flash switch ignores taps. SWIPE it.", 'Flash off first, then shoot when nobody blinks.'],
      flash: '⚡ FLASH',
      swipe: 'Swipe it!',
      off: 'Flash OFF',
      smile: 'Smile!',
      cheese: 'Cheese!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const sw = { x: W / 2 - 64, y: 64, w: 128, h: 40 }; // flash switch (top of the camera UI)
    const shutter = { x: W / 2, y: H * 0.84, r: 40 };
    let flashOn = true;
    let swStart: { x: number; y: number } | null = null;
    let shot = false;
    let shotT = 0;
    let kidBlink = false;
    /** the scene AT the moment of the shutter (judged then, not when the result shows) */
    let snap = { open: true, openCount: 3 };
    // the others' blinks: a shared schedule that always leaves all-open gaps
    const blinkUntil = [0, 0, 0];
    let nextBlink = rand(0.6, 1.1);
    const othersOpen = () => blinkUntil.every((u) => ctx.time >= u);

    ctx.on('down', (p) => {
      if (shot) return;
      if (p.x >= sw.x - 10 && p.x <= sw.x + sw.w + 10 && p.y >= sw.y - 12 && p.y <= sw.y + sw.h + 12) {
        swStart = { x: p.x, y: p.y };
        return;
      }
      if (Math.hypot(p.x - shutter.x, p.y - shutter.y) < shutter.r + 14) {
        shot = true;
        snap = { open: othersOpen(), openCount: blinkUntil.filter((u) => ctx.time >= u).length };
        audio.play('shutter');
        haptics.fire('tap');
      }
    });
    ctx.on('move', (p) => {
      if (!swStart || !flashOn) return;
      if (Math.abs(p.x - swStart.x) >= T.SWIPE) {
        flashOn = false;
        swStart = null;
        audio.play('flip');
        fx.text(W / 2, sw.y + sw.h + 22, s.off, C.teal, 16);
      }
    });
    ctx.on('up', () => {
      if (swStart && flashOn) fx.text(W / 2, sw.y + sw.h + 22, s.swipe, C.red, 16);
      swStart = null;
    });

    return {
      update(dt) {
        if (shot) {
          shotT += dt;
          if (flashOn && shotT >= T.KID_DELAY) kidBlink = true;
          if (shotT >= 0.35 && !ctx.over) {
            if (flashOn) return ctx.lose({ tag: 'photo.flash', closeness: snap.open ? 0.88 : 0.5, focus: { x: W / 2, y: H * 0.42 } });
            if (!snap.open) return ctx.lose({ tag: 'photo.blink', closeness: (1 + snap.openCount) / 4, focus: { x: W / 2, y: H * 0.42 } });
            audio.play('sparkle');
            fx.text(W / 2, H * 0.24, s.cheese, C.green, 28);
            return ctx.win({ x: W / 2, y: H * 0.42 });
          }
          return;
        }
        if (ctx.over) return;
        // schedule the next blink: one or two people, then a guaranteed open gap
        if (ctx.time >= nextBlink) {
          const who = Math.floor(Math.random() * 3);
          blinkUntil[who] = ctx.time + T.BLINK;
          if (Math.random() < 0.4) blinkUntil[(who + 1) % 3] = ctx.time + T.BLINK * 1.4;
          nextBlink = ctx.time + T.BLINK * 1.4 + rand(T.GAP_MIN, T.GAP_MAX);
        }
      },
      render(g) {
        g.fillStyle = '#1b1724';
        g.fillRect(0, 0, W, H);
        // viewfinder
        const vf = { x: 14, y: 120, w: W - 28, h: H * 0.56 };
        // shot: freeze the frame (white flash if the flash was on)
        g.fillStyle = '#ffe9c9';
        rr(g, vf.x, vf.y, vf.w, vf.h, 14);
        g.fill();
        const t = shot ? ctx.time - shotT : ctx.time;
        const ppl = [W * 0.2, W * 0.4, W * 0.6, W * 0.8];
        // three grown-ups + the kid (2nd from the left)
        for (let i = 0; i < 4; i++) {
          const x = ppl[i];
          const y = vf.y + vf.h * 0.55;
          if (i === 1) drawBoy(g, x, y + 10, 0.6, kidBlink ? 'blink' : 'happy');
          else {
            const k = i === 0 ? 0 : i - 1;
            const closed = t < blinkUntil[k];
            drawAdult(g, x, y, 0.5, { eyes: closed ? 'closed' : 'happy', mouth: 'smile', hair: i === 0 ? 'gray' : i === 2 ? 'dark' : 'bald', shirt: [C.teal, C.blue, C.purple][k] });
          }
        }
        if (shot && flashOn && shotT < 0.2) {
          g.fillStyle = `rgba(255,255,255,${1 - shotT / 0.2})`;
          g.fillRect(0, 0, W, H);
        }
        text(g, s.smile, W / 2, vf.y + 24, 15, C.ink);
        // flash switch (pill toggle)
        g.fillStyle = flashOn ? C.yellow : '#55505e';
        g.strokeStyle = C.white;
        g.lineWidth = 3;
        rr(g, sw.x, sw.y, sw.w, sw.h, 20);
        g.fill();
        g.stroke();
        g.fillStyle = C.white;
        g.beginPath();
        g.arc(flashOn ? sw.x + sw.w - 20 : sw.x + 20, sw.y + sw.h / 2, 14, 0, Math.PI * 2);
        g.fill();
        text(g, s.flash, flashOn ? sw.x + 46 : sw.x + sw.w - 46, sw.y + sw.h / 2 + 1, 13, flashOn ? C.ink : C.white);
        // shutter
        g.fillStyle = C.white;
        g.beginPath();
        g.arc(shutter.x, shutter.y, shutter.r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#999';
        g.lineWidth = 5;
        g.beginPath();
        g.arc(shutter.x, shutter.y, shutter.r - 7, 0, Math.PI * 2);
        g.stroke();
      },
      timeoutReason() {
        return { tag: 'photo.slow', closeness: flashOn ? 0.2 : 0.5 };
      },
      debug: () => ({ flashOn, othersOpen: othersOpen(), shot, swX: sw.x + sw.w / 2, swY: sw.y + sw.h / 2, shutterX: shutter.x, shutterY: Math.round(shutter.y) }),
    };
  },
});
