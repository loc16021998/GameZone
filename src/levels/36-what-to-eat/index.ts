/**
 * LEVEL 36 — "Trả Lời 'Ăn Gì Hôm Nay?' Cho Nhóm Bạn" (14 s)  · troll-ui
 *
 * The group chat keeps changing its mind ("phở đi!" … "thôi bún chả" … "hay cơm tấm?").
 * TAP the dish the group wants RIGHT NOW, then "Chốt luôn" before they change their mind again.
 * Booking a dish they no longer want = "ơ thôi tụi tớ đổi rồi" (lose). A dish they changed away from
 * less than half a second ago = so close (near miss).
 * Fair warning: "… đang soạn tin" shows up 0.5 s before every change.
 *
 * Touch edge cases: picking a dish and "Chốt luôn" are separate taps (finger-down); "Chốt" with
 * nothing picked does nothing; the messages speed up in the last seconds.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, rand, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  dishes: [string, string, string, string];
  want: string[];
  typing: string;
  book: string;
  changed: string;
  booked: string;
  group: string;
}

const TUNE = {
  CHANGE_MIN: 1.2, // seconds between changes of mind…
  CHANGE_MAX: 1.9,
  LATE_AT: 9, // … faster after this time
  LATE_MUL: 0.7,
  TYPING: 0.5, // "… is typing" warning before each change
  NEAR: 0.5, // booked the previous dish within this long after a change = near miss
};

export default defineLevel<S, typeof TUNE>({
  id: '36-what-to-eat',
  mechanic: 'troll-ui',
  tune: TUNE,
  timeLimit: 14,
  strings: {
    vi: {
      title: 'Trả Lời "Ăn Gì Hôm Nay?" Cho Nhóm Bạn',
      instruction: 'CHỌN món nhóm đang muốn rồi bấm "Chốt luôn"!',
      hints: ['Đọc tin nhắn MỚI NHẤT, không phải tin cậu thích.', 'Thấy "đang soạn tin" là sắp đổi ý đấy.', 'Chọn món và chốt liền tay, đừng ngắm.'],
      dishes: ['🍜 Phở', '🥢 Bún chả', '🍚 Cơm tấm', '🥖 Bánh mì'],
      want: ['{d} đi!', 'Thôi {d} đi', 'Hay là {d}?', 'Ăn {d} nha', 'Đổi ý: {d}!'],
      typing: '… đang soạn tin',
      book: '✅ Chốt luôn',
      changed: 'Ơ thôi tụi tớ đổi rồi 😅',
      booked: 'Chốt! Đi thôi 🛵',
      group: '👥 Hội ăn uống (4)',
    },
    en: {
      title: 'Answering "What Do We Eat Today?"',
      instruction: 'PICK the dish the group wants and hit "Book it"!',
      hints: ['Read the LATEST message, not the one you like.', '"… is typing" means a change of mind is coming.', 'Pick and book in one go, don\'t admire the menu.'],
      dishes: ['🍜 Phở', '🥢 Bún chả', '🍚 Broken rice', '🥖 Bánh mì'],
      want: ['{d}!', 'Nah, {d}', 'What about {d}?', "Let's do {d}", 'Changed my mind: {d}!'],
      typing: '… is typing',
      book: '✅ Book it',
      changed: 'Oh we changed our minds 😅',
      booked: 'Booked! Let\'s go 🛵',
      group: '👥 Food squad (4)',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const pick4 = (not: number) => {
      let d = Math.floor(rand(0, 4));
      if (d === not) d = (d + 1 + Math.floor(rand(0, 3))) % 4;
      return d;
    };
    let want = pick4(-1);
    let prevWant = -1;
    let changedAt = -10;
    let nextChange = rand(T.CHANGE_MIN, T.CHANGE_MAX);
    let selected = -1;
    let booked = false;
    let bookedT = 0;
    const log: string[] = [s.want[0].replace('{d}', s.dishes[want])];
    const chips = [0, 1, 2, 3].map((i) => ({ x: 20 + (i % 2) * ((W - 50) / 2 + 10), y: H * 0.6 + Math.floor(i / 2) * 62, w: (W - 50) / 2, h: 52 }));
    const bookB = { x: 20, y: H * 0.86, w: W - 40, h: 56 };
    const inR = (p: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

    ctx.on('down', (p) => {
      if (booked) return;
      for (let i = 0; i < 4; i++) {
        if (inR(p, chips[i])) {
          selected = i;
          audio.play('tap');
          return;
        }
      }
      if (inR(p, bookB) && selected >= 0) {
        if (selected === want) {
          booked = true;
          audio.play('ding');
          haptics.fire('tap');
          fx.text(W / 2, H * 0.5, s.booked, C.green, 20);
          return;
        }
        const justChanged = selected === prevWant && ctx.time - changedAt < T.NEAR;
        fx.text(W / 2, H * 0.5, s.changed, C.red, 18);
        haptics.fire('fail');
        ctx.lose({ tag: justChanged ? 'food.late' : 'food.wrong', closeness: justChanged ? 0.9 : 0.4, focus: { x: W / 2, y: H * 0.5 } });
      }
    });

    return {
      update(dt) {
        if (booked) {
          bookedT += dt;
          if (bookedT > 0.5 && !ctx.over) ctx.win({ x: W / 2, y: H * 0.5 });
          return;
        }
        if (ctx.over) return;
        if (ctx.time >= nextChange) {
          prevWant = want;
          want = pick4(want);
          changedAt = ctx.time;
          const gap = rand(T.CHANGE_MIN, T.CHANGE_MAX) * (ctx.time > T.LATE_AT ? T.LATE_MUL : 1);
          nextChange = ctx.time + gap;
          log.push(s.want[log.length % s.want.length].replace('{d}', s.dishes[want]));
          if (log.length > 5) log.shift();
          audio.play('pop', { pitch: 1.3 });
        }
      },
      render(g) {
        g.fillStyle = '#eaf6ef';
        g.fillRect(0, 0, W, H);
        g.fillStyle = C.teal;
        rr(g, 0, 40, W, 40, 0);
        g.fill();
        text(g, s.group, W / 2, 60, 16, C.white);
        // chat bubbles (latest at the bottom, the only one that matters)
        log.forEach((m, i) => {
          const y = 100 + i * 46;
          const last = i === log.length - 1;
          g.fillStyle = last ? C.white : 'rgba(255,255,255,0.55)';
          g.strokeStyle = C.ink;
          g.lineWidth = last ? 3 : 1;
          rr(g, 20, y, W - 90, 36, 14);
          g.fill();
          g.stroke();
          text(g, m, 34, y + 19, last ? 16 : 13, last ? C.ink : 'rgba(45,34,53,0.5)', { align: 'left' });
        });
        if (nextChange - ctx.time < T.TYPING && !ctx.over) text(g, s.typing, 34, 100 + log.length * 46 + 10, 13, C.purple, { align: 'left' });
        // dish chips
        for (let i = 0; i < 4; i++) {
          const c = chips[i];
          g.fillStyle = selected === i ? C.yellow : C.white;
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, c.x, c.y, c.w, c.h, 14);
          g.fill();
          g.stroke();
          text(g, s.dishes[i], c.x + c.w / 2, c.y + c.h / 2 + 1, 16, C.ink);
        }
        g.fillStyle = selected >= 0 ? C.green : '#a9c9b4';
        rr(g, bookB.x, bookB.y, bookB.w, bookB.h, 18);
        g.fill();
        g.stroke();
        text(g, s.book, W / 2, bookB.y + bookB.h / 2 + 1, 20, C.white, { stroke: C.ink, strokeWidth: 3 });
        const mood: Mood = ctx.over && !booked ? 'cry' : booked ? 'happy' : 'nervous';
        drawBoy(g, W - 36, 130, 0.4, mood);
      },
      timeoutReason() {
        return { tag: 'food.slow', closeness: 0.3 };
      },
      debug: () => ({ want, prevWant, selected, sinceChange: +(ctx.time - changedAt).toFixed(2), untilChange: +(nextChange - ctx.time).toFixed(2), bookX: W / 2, bookY: Math.round(bookB.y + bookB.h / 2), ...Object.fromEntries(chips.map((c, i) => [`d${i}`, `${Math.round(c.x + c.w / 2)},${Math.round(c.y + c.h / 2)}`])) }),
    };
  },
});
