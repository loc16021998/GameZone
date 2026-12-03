/**
 * LEVEL 12 (bonus) — "Don't Touch Anything" (patience / meta UI trolling)
 *
 * Survive 12 seconds without touching the screen. The game tries everything:
 * a fake message, a fly, a fake "app not responding" dialog, free coins,
 * a timer that runs backwards, and finally a FAKE fail card.
 * Every fake has a tell (a "(really!)" label, a winking face, a typo, and the
 * real time bar at the top that keeps running).
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, text } from '../../core/draw';
import { el, tree } from '../../ui/dom';
import { defineLevel, type LevelStrings } from '../types';
import './style.css';

interface S extends LevelStrings {
  calm: string;
  notifFrom: string;
  notifMsg: string;
  freezeMsg: string;
  freezeBtn: string;
  coin: string;
  coinFine: string;
  huh: string;
  fakeTitle: string;
  fakeExcuse: string;
  fakeRetry: string;
}

type Kind = 'notif' | 'fly' | 'freeze' | 'coin' | 'reverse' | 'fakefail';
interface Temptation { kind: Kind; at: number; dur: number; el?: HTMLElement; started: boolean }

const DURATION = 12;

export default defineLevel<S>({
  id: '12-dont-touch',
  mechanic: 'patience',
  // survival level: no clutch-win moment, and a still HUD (any extra motion would be unfair bait)
  effects: { trollUI: { dodge: false, wobble: false }, nearMiss: { clutchWin: false } },
  timeLimit: DURATION,
  surviveToWin: true,
  strings: {
    vi: {
      title: 'Đừng Chạm Gì Cả',
      instruction: 'Bình tĩnh nào, cậu bé. ĐỪNG CHẠM VÀO GÌ CẢ.',
      hints: [
        'Mọi thứ hiện ra đều là đồ giả. Kể cả cái thẻ thua.',
        'Nhìn thanh thời gian trên cùng: nó còn chạy là bạn còn đang chơi.',
        'Đặt điện thoại xuống bàn 12 giây là thắng.',
      ],
      calm: 'Thở đều...',
      notifFrom: 'Mẹ (thật mà)',
      notifMsg: 'Con ơi, chạm vào đây xuống ăn cơm!',
      freezeMsg: 'Ứng dụng không phản hồi.',
      freezeBtn: 'Chạm để tải lại',
      coin: 'NHẬN 1000 XU MIỄN PHÍ!!!',
      coinFine: '*không có xu nào cả',
      huh: 'Ơ...?',
      fakeTitle: 'Toang!',
      fakeExcuse: 'Thôi thua rồi, chạm để chơi lại đi.',
      fakeRetry: 'Chạm đẻ thử lại',
    },
    en: {
      title: 'Don\'t Touch Anything',
      instruction: 'Calm down, kid. DON\'T TOUCH ANYTHING.',
      hints: [
        'Everything that pops up is fake. Even the fail card.',
        'Watch the time bar at the top: while it moves, you\'re still playing.',
        'Put the phone down on the table for 12 seconds and you win.',
      ],
      calm: 'Breathe...',
      notifFrom: 'Mom (for real)',
      notifMsg: 'Honey, tap here and come eat dinner!',
      freezeMsg: 'App isn\'t responding.',
      freezeBtn: 'Tap to reload',
      coin: 'CLAIM 1000 FREE COINS!!!',
      coinFine: '*there are no coins',
      huh: 'Huh...?',
      fakeTitle: 'Oops!',
      fakeExcuse: 'You lost. Just tap to try again.',
      fakeRetry: 'Tap to retyr',
    },
  },

  create(ctx) {
    const { W, H, audio, fx, s } = ctx;
    const items: Temptation[] = [
      { kind: 'notif', at: 1.5, dur: 2.2, started: false },
      { kind: 'fly', at: 3.4, dur: 2.4, started: false },
      { kind: 'freeze', at: 5.4, dur: 1.9, started: false },
      { kind: 'coin', at: 7.4, dur: 1.9, started: false },
      { kind: 'reverse', at: 9.3, dur: 0.9, started: false },
      { kind: 'fakefail', at: 10.3, dur: 1.7, started: false },
    ];

    const notif = tree(el('div', 'l5-notif'), el('b', '', `💬 ${s.notifFrom}`), el('span', '', s.notifMsg));
    const freeze = tree(
      el('div', 'l5-freeze'),
      tree(el('div', 'box'), el('div', 'spin'), el('p', '', s.freezeMsg), el('div', 'btn', s.freezeBtn), el('i', 'wink', '😏')),
    );
    const coin = tree(el('div', 'l5-coin'), el('b', '', `🪙 ${s.coin}`), el('small', '', s.coinFine));
    const fake = tree(
      el('div', 'l5-fake'),
      tree(el('div', 'card'), el('h2', '', s.fakeTitle), el('p', '', `“${s.fakeExcuse}”`), el('div', 'cta', s.fakeRetry)),
    );
    const els: Partial<Record<Kind, HTMLElement>> = { notif, freeze, coin, fakefail: fake };
    for (const it of items) {
      it.el = els[it.kind];
      if (it.el) ctx.addDom(it.el);
    }

    let buzzT = 0;
    let bg: CanvasGradient | null = null;
    const active = (it: Temptation) => ctx.time >= it.at && ctx.time < it.at + it.dur;

    ctx.on('down', (p) => {
      const now = items.filter(active);
      const kind = now.length ? now[now.length - 1].kind : null;
      audio.play('tap');
      fx.burst(p.x, p.y, { count: 8, colors: [C.red, C.ink], speed: 160, grav: 0, life: 0.4 });
      ctx.lose({ tag: kind ? `patience.${kind}` : 'patience.touched', closeness: ctx.time / ctx.timeLimit, focus: p });
    });

    function flyPos(it: Temptation) {
      const k = (ctx.time - it.at) / it.dur;
      return { x: -20 + k * (W + 40), y: H * 0.46 + Math.sin(k * 11) * 70 + Math.sin(k * 27) * 14 };
    }

    return {
      update(dt) {
        for (const it of items) {
          const on = active(it) && !ctx.over;
          it.el?.classList.toggle('on', on);
          if (on && !it.started) {
            it.started = true;
            if (it.kind === 'notif') audio.play('ding');
            if (it.kind === 'coin') audio.play('sparkle');
            if (it.kind === 'fakefail') audio.play('fail');
          }
          if (on && it.kind === 'fly') {
            buzzT -= dt;
            if (buzzT <= 0) {
              buzzT = 0.16;
              audio.play('buzz', { pitch: 0.9 + Math.random() * 0.3 });
            }
          }
        }
      },

      render(g) {
        const t = ctx.time;
        if (!bg) {
          bg = g.createLinearGradient(0, 0, 0, H);
          bg.addColorStop(0, '#d9f0ff');
          bg.addColorStop(1, '#f3e8ff');
        }
        g.fillStyle = bg;
        g.fillRect(0, 0, W, H);

        // breathing circle
        const breath = 1 + Math.sin(t * 1.6) * 0.08;
        g.fillStyle = 'rgba(123,92,255,0.12)';
        g.beginPath();
        g.arc(W / 2, H * 0.4, 110 * breath, 0, Math.PI * 2);
        g.fill();

        // countdown (with the backwards troll)
        const rev = items.find((i) => i.kind === 'reverse')!;
        let shown = Math.max(0, Math.ceil(ctx.timeLimit - t));
        const reversing = active(rev);
        if (reversing) shown += 1 + Math.floor((t - rev.at) * 5);
        text(g, String(shown), W / 2, H * 0.4, 110, reversing ? C.red : C.purple, { stroke: C.white, strokeWidth: 8 });
        if (reversing) text(g, s.huh, W / 2 + 70, H * 0.4 - 70, 22, C.red, { stroke: C.white });
        text(g, s.calm, W / 2, H * 0.4 + 84, 18, 'rgba(45,34,53,0.6)', { weight: 700 });

        // fly
        const fly = items.find((i) => i.kind === 'fly')!;
        if (active(fly)) {
          const p = flyPos(fly);
          g.fillStyle = 'rgba(255,255,255,0.7)';
          const flap = Math.sin(t * 90) * 4;
          g.beginPath();
          g.ellipse(p.x - 4, p.y - 8 - flap, 6, 9, -0.4, 0, Math.PI * 2);
          g.ellipse(p.x + 4, p.y - 8 - flap, 6, 9, 0.4, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = C.ink;
          g.beginPath();
          g.ellipse(p.x, p.y, 7, 5, 0, 0, Math.PI * 2);
          g.fill();
        }

        const tempted = items.some((i) => active(i));
        const mood: Mood = tempted ? 'nervous' : 'focus';
        drawBoy(g, W / 2, H - 110, 0.85, mood, { t, look: active(fly) ? flyPos(fly) : null });
      },
    };
  },
});
