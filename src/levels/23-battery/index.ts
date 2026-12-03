/**
 * LEVEL 23 — "Thanh Pin 1% Sinh Tử" (12 s)  · rules
 *
 * DRAG the charger plug up into the phone's port before it dies.
 * The USB law, enforced:
 *   try 1 → "upside down!"   try 2 → "still not?!"   then it only goes in if you FLIP it
 *   (TAP the plug to flip it; dragging moves it).
 * Distraction: a "Battery 1% — press OK to power off" popup appears twice. OK = phone off = lose.
 *
 * Touch edge cases: a drag must start on the plug; tap vs drag is decided by movement (< 10 px = tap);
 * dropping anywhere but the port springs the plug back to its dock; a cancelled pointer does too.
 * While dragging, the popup can't steal the finger (the drag owns it until release).
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  pct: string;
  popup: string;
  popup2: string;
  ok: string;
  later: string;
  fail: string[];
  flip: string;
  charging: string;
}

const TUNE = {
  PORT_R: 28, // how close the plug must get to the port
  GRAB_R: 42, // touch radius to grab / flip the plug
  TAP_MOVE: 10, // moved less than this = a tap (flip)
  POPUP_AT1: 3.5,
  POPUP_AT2: 7.5,
  POPUP_SHOW: 2.6,
  TRIES: 2, // failed insertions before a FLIPPED plug can go in
};

export default defineLevel<S, typeof TUNE>({
  id: '23-battery',
  mechanic: 'rules',
  tune: TUNE,
  timeLimit: 12,
  strings: {
    vi: {
      title: 'Thanh Pin 1% Sinh Tử',
      instruction: 'KÉO đầu sạc cắm vào điện thoại trước khi sập nguồn!',
      hints: ['Đầu USB chưa bao giờ vào ngay lần đầu. Đó là luật.', 'CHẠM vào đầu sạc để lật mặt.', 'Đừng bấm OK. Không bao giờ bấm OK.'],
      pct: '1%',
      popup: '⚠️ Pin còn 1%',
      popup2: 'Bấm OK để tắt nguồn',
      ok: 'OK',
      later: 'Để sau',
      fail: ['Ngược rồi! 🙃', 'Vẫn không vào?!', 'Lật lại đi chứ!'],
      flip: '⟲ chạm để lật',
      charging: '⚡ Đang sạc!',
    },
    en: {
      title: 'The Deadly 1% Battery',
      instruction: 'DRAG the charger into the phone before it dies!',
      hints: ["A USB plug never goes in the first time. That's the law.", 'TAP the plug to flip it.', 'Do not press OK. Never press OK.'],
      pct: '1%',
      popup: '⚠️ Battery 1%',
      popup2: 'Press OK to power off',
      ok: 'OK',
      later: 'Later',
      fail: ['Upside down! 🙃', 'Still not?!', 'Flip it, come on!'],
      flip: '⟲ tap to flip',
      charging: '⚡ Charging!',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, audio, fx, s, haptics } = ctx;
    const phone = { x: W / 2 - 80, y: H * 0.1, w: 160, h: H * 0.42 };
    const port = { x: W / 2, y: phone.y + phone.h + 6 };
    const dock = { x: W / 2, y: H * 0.84 };
    const plug = { ...dock };
    let dragging = false;
    let downAt = { x: 0, y: 0 };
    let moved = 0;
    let flipped = false;
    let tries = 0;
    let bounce = 0;
    let popup: 0 | 1 | 2 = 0; // which popup is showing
    let popupT = 0;
    let shown = 0;
    let plugged = false;
    let plugT = 0;
    const okBtn = { x: phone.x + 16, y: phone.y + phone.h * 0.55, w: phone.w - 32, h: 44 };
    const laterBtn = { x: phone.x + 30, y: okBtn.y + 52, w: phone.w - 60, h: 28 };
    const inR = (p: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }) =>
      p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

    const tryInsert = () => {
      if (tries >= T.TRIES && flipped) {
        plugged = true;
        dragging = false;
        plug.x = port.x;
        plug.y = port.y + 22;
        audio.play('ding');
        haptics.fire('tap');
        fx.text(W / 2, phone.y + phone.h / 2, s.charging, C.green, 24);
        return;
      }
      fx.text(port.x, port.y + 70, s.fail[Math.min(tries, 2)], C.red, 20);
      tries++;
      dragging = false;
      bounce = 0.3;
      ctx.cue('reverse_trap', { pitch: 0.9 }); // wrong way round: the plug bounces back
    };

    ctx.on('down', (p) => {
      if (plugged) return;
      if (popup && !dragging) {
        if (inR(p, okBtn)) {
          audio.play('error');
          return ctx.lose({ tag: 'battery.ok', closeness: tries >= T.TRIES ? 0.8 : 0.3, focus: { x: W / 2, y: okBtn.y } });
        }
        if (inR(p, laterBtn)) {
          popup = 0;
          audio.play('tick');
          return;
        }
      }
      if (Math.hypot(p.x - plug.x, p.y - plug.y) < T.GRAB_R) {
        dragging = true;
        downAt = { x: p.x, y: p.y };
        moved = 0;
      }
    });
    ctx.on('move', (p) => {
      if (!dragging) return;
      moved = Math.max(moved, Math.hypot(p.x - downAt.x, p.y - downAt.y));
      if (moved < T.TAP_MOVE) return;
      plug.x = clamp(p.x, 20, W - 20);
      plug.y = clamp(p.y, port.y, H - 30);
      if (Math.hypot(plug.x - port.x, plug.y - port.y) < T.PORT_R) tryInsert();
    });
    ctx.on('up', () => {
      if (!dragging) return;
      dragging = false;
      if (moved < T.TAP_MOVE) {
        flipped = !flipped;
        audio.play('flip');
        fx.text(plug.x + 44, plug.y, '⟲', C.purple, 22);
      }
    });

    return {
      update(dt) {
        if (plugged) {
          plugT += dt;
          if (plugT > 0.5 && !ctx.over) ctx.win({ x: port.x, y: port.y });
          return;
        }
        if (ctx.over) return;
        // popups
        if (!popup && shown < 2 && ctx.time >= (shown === 0 ? T.POPUP_AT1 : T.POPUP_AT2)) {
          popup = (shown + 1) as 1 | 2;
          shown++;
          popupT = T.POPUP_SHOW;
          audio.play('alarm');
        }
        if (popup) {
          popupT -= dt;
          if (popupT <= 0) popup = 0;
        }
        // spring back to the dock when not held
        if (!dragging) {
          const k = Math.min(1, dt * (bounce > 0 ? 14 : 8));
          plug.x += (dock.x - plug.x) * k;
          plug.y += (dock.y - plug.y) * k;
          bounce = Math.max(0, bounce - dt);
        }
      },
      render(g) {
        g.fillStyle = '#f2efe9';
        g.fillRect(0, 0, W, H);
        // phone
        g.fillStyle = C.ink;
        rr(g, phone.x, phone.y, phone.w, phone.h, 22);
        g.fill();
        g.fillStyle = plugged ? '#1d3b2f' : '#1b1724';
        rr(g, phone.x + 8, phone.y + 10, phone.w - 16, phone.h - 20, 16);
        g.fill();
        // battery
        const blink = Math.sin(ctx.time * 10) > 0;
        g.strokeStyle = C.white;
        g.lineWidth = 3;
        rr(g, W / 2 - 34, phone.y + 60, 64, 30, 6);
        g.stroke();
        g.fillStyle = plugged ? C.green : blink ? C.red : 'transparent';
        rr(g, W / 2 - 30, phone.y + 64, plugged ? 56 * Math.min(1, plugT * 2) : 5, 22, 3);
        g.fill();
        text(g, plugged ? s.charging : s.pct, W / 2, phone.y + 116, 20, plugged ? C.green : C.red);
        // port
        g.fillStyle = '#555';
        rr(g, port.x - 14, port.y - 10, 28, 8, 3);
        g.fill();
        // popup
        if (popup) {
          g.fillStyle = 'rgba(255,255,255,0.96)';
          g.strokeStyle = C.ink;
          g.lineWidth = 3;
          rr(g, phone.x + 10, phone.y + phone.h * 0.3, phone.w - 20, phone.h * 0.6, 14);
          g.fill();
          g.stroke();
          text(g, s.popup, W / 2, phone.y + phone.h * 0.3 + 24, 15, C.red);
          text(g, s.popup2, W / 2, phone.y + phone.h * 0.3 + 46, 11, C.ink, { weight: 700 });
          g.fillStyle = C.blue;
          rr(g, okBtn.x, okBtn.y, okBtn.w, okBtn.h, 12);
          g.fill();
          g.stroke();
          text(g, s.ok, W / 2, okBtn.y + okBtn.h / 2 + 1, 20, C.white);
          text(g, s.later, W / 2, laterBtn.y + laterBtn.h / 2, 11, 'rgba(45,34,53,0.6)', { weight: 700 });
        }
        // cable + plug
        g.strokeStyle = '#444';
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(W / 2, H + 10);
        g.quadraticCurveTo(W / 2 - 60, H * 0.95, plug.x, plug.y + 26);
        g.stroke();
        g.save();
        g.translate(plug.x, plug.y);
        if (flipped) g.scale(1, -1);
        g.fillStyle = '#e9e9ee';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, -16, -24, 32, 50, 6);
        g.fill();
        g.stroke();
        g.fillStyle = '#b8b8c2';
        rr(g, -10, -34, 20, 12, 2);
        g.fill();
        g.stroke();
        // the USB "this side up" marker shows which face is up
        g.fillStyle = C.ink;
        g.beginPath();
        g.moveTo(0, -12);
        g.lineTo(-7, 2);
        g.lineTo(7, 2);
        g.fill();
        g.restore();
        if (tries >= 1 && !plugged) text(g, s.flip, plug.x, plug.y + 46, 12, C.purple);
        const mood: Mood = ctx.over && !plugged ? 'cry' : plugged ? 'happy' : tries ? 'nervous' : 'focus';
        drawBoy(g, 50, H - 62, 0.5, mood, { look: plug });
      },
      timeoutReason() {
        return { tag: 'battery.dead', closeness: tries >= T.TRIES ? (flipped ? 0.92 : 0.75) : tries * 0.3 };
      },
      debug: () => ({ tries, flipped, popup, plugX: Math.round(plug.x), plugY: Math.round(plug.y), portX: Math.round(port.x), portY: Math.round(port.y), okY: Math.round(okBtn.y + okBtn.h / 2) }),
    };
  },
});
