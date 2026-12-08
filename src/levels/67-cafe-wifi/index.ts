/**
 * LEVEL 67 — "Bắt Wi-Fi Quán Cà Phê" (16 s)  · troll-ui  · content update (65–68)
 *
 * The poster on the wall: "Wi-Fi: CafeMeo 🔒". The phone lists 4 networks; tap the real one. Every SHUFFLE_T the
 * list re-sorts itself (signal strength changes), like a real phone does right when you reach for it.
 *
 * The trick (one): "CafeMeo_FREE" (no lock, a blinking "MIỄN PHÍ!" badge) jumps around the list too. Tapping it
 * → "Mạng miễn phí đó là bẫy!" (a "fooled" bait). The exact name + the 🔒 on the poster is the truth.
 *
 * Fair: a 1 s look at the poster before the list unlocks; the list holds still for SHUFFLE_T (1.6 s); a re-sort
 * flashes the list; rows are 62 px tall in the thumb half; the real network has the lock AND the exact name.
 * Near miss: tapping the row where CafeMeo WAS, just after a re-sort moved it (≤ NEAR_T s).
 * Tags: wifi.free (a "fooled" bait) · wifi.shuffle · wifi.wrong · wifi.slow
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings, type Vec } from '../types';

interface S extends LevelStrings {
  poster: string;
  free: string;
  wait: string;
  freeLose: string;
  shuffled: string;
  wrong: string;
  ok: string;
  soClose: string;
}

const TUNE = {
  START_T: 1.0, // s: look at the poster first
  SHUFFLE_T: 1.6, // s the list holds still
  NEAR_T: 0.35, // s after a re-sort: tapping the old place of CafeMeo is a near miss
};

/** 0 = the real one, 1 = the bait, 2 / 3 = look-alikes */
const NETS = [
  { name: 'CafeMeo', lock: true },
  { name: 'CafeMeo_FREE', lock: false },
  { name: 'CafeMe0', lock: true },
  { name: 'Nha_Ba_Tu_5G', lock: true },
];
const ROW_H = 62;

export default defineLevel<S, typeof TUNE>({
  id: '67-cafe-wifi',
  mechanic: 'troll-ui',
  tune: TUNE,
  timeLimit: 16,
  strings: {
    vi: {
      title: 'Bắt Wi-Fi Quán Cà Phê',
      instruction: 'Chạm đúng mạng Wi-Fi ghi trên tấm biển của quán!',
      hints: [
        'Danh sách Wi-Fi luôn nhảy đúng lúc ngón tay bạn chạm tới.',
        'Đọc từng chữ cái và nhìn ổ khóa 🔒, đừng tin chữ "miễn phí".',
        'Đúng tên CafeMeo, có 🔒. Đợi danh sách dừng nhảy rồi mới chạm.',
      ],
      poster: 'Wi-Fi: CafeMeo 🔒',
      free: 'MIỄN PHÍ!',
      wait: 'Đang dò mạng…',
      freeLose: 'Mạng miễn phí đó là bẫy! 🪤',
      shuffled: 'Danh sách vừa nhảy chỗ! 😵',
      wrong: 'Sai tên mạng rồi! 😅',
      ok: 'Đã kết nối! 📶',
      soClose: '😱 Mạng vừa nhảy đi ngay dưới ngón tay!',
    },
    en: {
      title: 'Cafe Wi-Fi',
      instruction: 'Tap the Wi-Fi network written on the cafe poster!',
      hints: [
        'The Wi-Fi list always jumps right when your finger arrives.',
        'Read every letter and look for the 🔒. "Free" is not a password.',
        'Exactly CafeMeo, with a 🔒. Wait for the list to settle, then tap.',
      ],
      poster: 'Wi-Fi: CafeMeo 🔒',
      free: 'FREE!',
      wait: 'Scanning…',
      freeLose: 'The free network was a trap! 🪤',
      shuffled: 'The list just jumped! 😵',
      wrong: 'Wrong network name! 😅',
      ok: 'Connected! 📶',
      soClose: '😱 It moved right under your finger!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const listY = H * 0.42; // top of the first row
    const rowX = 24;
    const rowW = W - 48;
    let order = [0, 1, 2, 3].sort(() => Math.random() - 0.5); // order[slot] = network
    let prevRealSlot = -1;
    let sinceShuffle = 99;
    let holdT = 0;
    let start = T.START_T;
    let done = false;
    let won = false;
    const slotAt = (p: Vec) => {
      if (p.x < rowX - 6 || p.x > rowX + rowW + 6) return -1;
      const i = Math.floor((p.y - listY) / ROW_H);
      return i >= 0 && i < NETS.length ? i : -1;
    };
    const shuffle = () => {
      prevRealSlot = order.indexOf(0);
      let next = order;
      // a re-sort always moves the real network
      while (next.indexOf(0) === prevRealSlot) next = [...order].sort(() => Math.random() - 0.5);
      order = next;
      sinceShuffle = 0;
      holdT = 0;
      audio.play('flip', { vol: 0.4 });
    };
    const lose = (tag: string, msg: string, c: number) => {
      done = true;
      fx.text(W / 2, H * 0.4, msg, C.red, 18);
      if (c >= 0.85) fx.text(W / 2, H * 0.4 - 26, s.soClose, C.purple, 14);
      ctx.lose({ tag, closeness: c, focus: { x: W / 2, y: listY + ROW_H * 2 } });
    };

    ctx.on('down', (p) => {
      if (done || ctx.over || start > 0) return;
      const slot = slotAt(p);
      if (slot < 0) return;
      const net = order[slot];
      if (net === 0) {
        done = true;
        won = true;
        audio.play('ding');
        haptics.fire('tap');
        fx.text(W / 2, H * 0.4, s.ok, C.green, 18);
        return ctx.win({ x: W / 2, y: listY + slot * ROW_H + ROW_H / 2 });
      }
      if (net === 1) {
        ctx.cue('reverse_trap');
        return lose('wifi.free', s.freeLose, 0.55);
      }
      audio.play('error');
      if (slot === prevRealSlot && sinceShuffle <= T.NEAR_T) return lose('wifi.shuffle', s.shuffled, 0.9);
      lose('wifi.wrong', s.wrong, 0.3);
    });

    return {
      update(dt) {
        if (done || ctx.over) return;
        if (start > 0) {
          start = Math.max(0, start - dt);
          return;
        }
        sinceShuffle += dt;
        holdT += dt;
        if (holdT >= T.SHUFFLE_T) shuffle();
      },
      render(g) {
        g.fillStyle = '#f6efe6';
        g.fillRect(0, 0, W, H);
        // the poster (the truth)
        g.fillStyle = '#3b2c27';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, 40, H * 0.13, W - 80, 66, 12);
        g.fill();
        g.stroke();
        text(g, '☕ ' + s.poster, W / 2, H * 0.13 + 33, 21, '#fff4e0');
        // the list
        const flash = sinceShuffle < 0.15;
        g.fillStyle = flash ? '#fff8c4' : '#ffffff';
        g.strokeStyle = C.ink;
        g.lineWidth = 4;
        rr(g, rowX - 8, listY - 34, rowW + 16, ROW_H * NETS.length + 44, 18);
        g.fill();
        g.stroke();
        text(g, start > 0 ? s.wait : '📶 Wi-Fi', W / 2, listY - 15, 16, C.ink);
        order.forEach((n, slot) => {
          const y = listY + slot * ROW_H;
          const net = NETS[n];
          if (slot < NETS.length - 1) {
            g.strokeStyle = '#d8d0c8';
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(rowX, y + ROW_H);
            g.lineTo(rowX + rowW, y + ROW_H);
            g.stroke();
          }
          if (start > 0) return;
          text(g, net.name, rowX + 12, y + ROW_H / 2, 20, C.ink, { align: 'left', weight: 900 });
          text(g, (net.lock ? '🔒 ' : '') + '📶', rowX + rowW - 10, y + ROW_H / 2, 16, C.ink, { align: 'right' });
          if (n === 1 && Math.floor(ctx.time * 3) % 2 === 0) {
            g.fillStyle = C.red;
            rr(g, rowX + rowW - 146, y + 17, 86, 28, 10);
            g.fill();
            text(g, s.free, rowX + rowW - 103, y + 31, 14, C.white, { weight: 900 });
          }
        });
        const mood: Mood = ctx.over && done ? (won ? 'happy' : 'cry') : holdT < T.SHUFFLE_T * 0.7 ? 'focus' : 'nervous';
        drawBoy(g, 40, H * 0.95, 0.22, mood);
      },
      timeoutReason() {
        return { tag: 'wifi.slow', closeness: 0.3 };
      },
      debug: () => {
        const row = (n: number) => `${W / 2},${Math.round(listY + order.indexOf(n) * ROW_H + ROW_H / 2)}`;
        return {
          real: row(0),
          free: row(1),
          look: row(2),
          other: row(3),
          realSlot: order.indexOf(0),
          prevRealSlot,
          prevY: prevRealSlot < 0 ? 0 : Math.round(listY + prevRealSlot * ROW_H + ROW_H / 2),
          sinceShuffle: +Math.min(99, sinceShuffle).toFixed(3),
          holdT: +holdT.toFixed(3),
          started: start === 0,
          listTop: Math.round(listY),
          listBottom: Math.round(listY + ROW_H * NETS.length),
          H: Math.round(H),
        };
      },
    };
  },
});
