/**
 * LEVEL 15 — "Honey Jar"  (expectation trick: the big sticker lies, the tiny arrow doesn't)
 *
 * Swipe in CIRCLES around the lid to twist it. The right direction loosens; the wrong one
 * tightens (too tight = stuck forever).
 * Round 1: the jar is upright, the big "OPEN ⟲" sticker and the tiny arrow on the lid agree.
 * Round 2: the jar is upside down. The tiny arrow on the lid now points the OTHER way;
 *          the big sticker still says ⟲. Trust the tiny arrow.
 * Last seconds: sticky hands. Fast circles slip; only slow, steady turns count.
 */
import { drawBoy, type Mood } from '../../characters/Boy';
import { C, circle, clamp, rr, text } from '../../core/draw';
import { defineLevel, type LevelStrings } from '../types';

interface S extends LevelStrings {
  label: string;
  sticker: string;
  flipped: string;
  slip: string;
  stuck: string;
  creak: string;
}

/** Default knobs. The values actually used come from levels/balance.ts (+ mercy). */
const TUNE = {
  TURNS: 1.25, // full turns in the right direction to open
  TIGHT_TURNS: 0.6, // turns in the wrong direction until it's stuck
  SLIP_SPEED: 9, // rad/s: faster than this slips in the last seconds
  MIN_R: 22, // the circular swipe must stay in this ring around the lid
  MAX_R: 150,
  FINAL_AT: 5,
};

export default defineLevel<S, typeof TUNE>({
  id: '15-honey-jar',
  mechanic: 'misdirection',
  tune: TUNE,
  timeLimit: 20,
  strings: {
    vi: {
      title: 'Mở Nắp Lọ Mật Ong',
      instruction: 'VUỐT TRÒN quanh nắp để mở lọ!',
      hints: [
        'Vặn sai chiều thì nắp càng chặt.',
        'Mũi tên nhỏ trên nắp mới là chiều đúng. Cái nhãn to chỉ để... trang trí.',
        'Lọ lộn ngược thì chiều vặn cũng lộn ngược. 5 giây cuối tay dính mật: vuốt chậm thôi.',
      ],
      label: 'MẬT ONG',
      sticker: 'MỞ',
      flipped: 'Ơ, lọ bị úp ngược!',
      slip: 'Trơn tay!',
      stuck: 'KẸT CỨNG!',
      creak: 'kẹt...',
    },
    en: {
      title: 'Honey Jar',
      instruction: 'SWIPE IN CIRCLES around the lid to open it!',
      hints: [
        'Wrong direction = tighter lid.',
        'The tiny arrow on the lid is the truth. The big sticker is just... decoration.',
        'Jar upside down → twist the other way. Last 5 s: sticky hands, go slow.',
      ],
      label: 'HONEY',
      sticker: 'OPEN',
      flipped: 'Wait, it\'s upside down!',
      slip: 'Slippery!',
      stuck: 'STUCK!',
      creak: 'creak...',
    },
  },

  create(ctx) {
    const T = ctx.tune;
    const { W, H, input, audio, fx, s, haptics } = ctx;
    const lid = { x: W / 2, y: Math.round(H * 0.42) };
    let round = 0;
    let open = 0;
    let tight = 0;
    let lidRot = 0;
    let lastAng: number | null = null;
    let slipCd = 0;
    let creakCd = 0;
    let flipAnim = 0;
    let stuck = false;

    const final = () => ctx.timeLimit - ctx.time < T.FINAL_AT;
    /** +1 = clockwise on screen opens, −1 = counter-clockwise opens */
    const openSign = () => (round === 0 ? -1 : 1);
    const progress = () => round * 0.5 + open * 0.45;

    function ringAngle(x: number, y: number): number | null {
      const r = Math.hypot(x - lid.x, y - lid.y);
      if (r < T.MIN_R || r > T.MAX_R) return null;
      return Math.atan2(y - lid.y, x - lid.x);
    }

    ctx.on('down', (p) => (lastAng = ringAngle(p.x, p.y)));
    ctx.on('up', () => (lastAng = null));
    ctx.on('move', (p) => {
      if (stuck || flipAnim > 0) return;
      const a = ringAngle(p.x, p.y);
      if (a === null) return void (lastAng = null);
      if (lastAng === null) return void (lastAng = a);
      let d = a - lastAng;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      lastAng = a;
      // sticky hands in the last seconds: fast circles slip
      const r = Math.hypot(p.x - lid.x, p.y - lid.y);
      if (final() && input.speed / Math.max(r, 1) > T.SLIP_SPEED) {
        if (slipCd <= 0) {
          slipCd = 0.8;
          fx.text(lid.x, lid.y - 90, s.slip, C.purple, 18);
          audio.play('whoosh', { vol: 0.4 });
        }
        return;
      }
      lidRot += d;
      const step = d * openSign(); // > 0 = right direction
      if (step > 0) {
        if (tight > 0) tight = Math.max(0, tight - step / (Math.PI * 2 * T.TIGHT_TURNS));
        else open += step / (Math.PI * 2 * T.TURNS);
        if (open >= 1) finishRound();
      } else {
        tight += -step / (Math.PI * 2 * T.TIGHT_TURNS);
        if (creakCd <= 0) {
          creakCd = 0.35;
          audio.play('error', { vol: 0.3 });
          haptics.fire('tap');
          fx.text(lid.x + 70, lid.y - 50, s.creak, C.red, 14);
        }
        if (tight >= 1) {
          stuck = true;
          audio.play('crash', { vol: 0.5 });
          fx.shake(6, 0.3);
          fx.text(lid.x, lid.y - 100, s.stuck, C.red, 26);
          ctx.lose({ tag: 'jar.tight', closeness: progress(), focus: lid });
        }
      }
    });

    function finishRound() {
      audio.play('pop');
      haptics.fire('bump');
      if (round === 1) return ctx.win(lid);
      round = 1;
      open = 0;
      tight = 0;
      lastAng = null;
      flipAnim = 0.8;
      audio.play('flip');
      fx.text(lid.x, lid.y - 110, s.flipped, C.ink, 20);
    }

    return {
      update(dt) {
        slipCd = Math.max(0, slipCd - dt);
        creakCd = Math.max(0, creakCd - dt);
        flipAnim = Math.max(0, flipAnim - dt);
      },

      render(g) {
        const t = ctx.time;
        g.fillStyle = '#fff3d6';
        g.fillRect(0, 0, W, H);
        g.fillStyle = '#d9a066';
        g.fillRect(0, H * 0.78, W, H);

        // swipe ring guide
        g.strokeStyle = 'rgba(45,34,53,0.18)';
        g.setLineDash([6, 8]);
        g.lineWidth = 3;
        circle(g, lid.x, lid.y, 95);
        g.stroke();
        g.setLineDash([]);

        // jar body: below the lid (round 1) or above it (round 2, upside down)
        const flip = round === 1 ? 1 : 0;
        const spin = flipAnim > 0 ? Math.sin((flipAnim / 0.8) * Math.PI) * 0.6 : 0;
        g.save();
        g.translate(lid.x, lid.y);
        g.rotate(spin + flip * Math.PI);
        // glass jar
        g.fillStyle = 'rgba(255,190,60,0.85)';
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        rr(g, -70, 30, 140, 170, 26);
        g.fill();
        g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.35)';
        rr(g, -56, 44, 16, 130, 8);
        g.fill();
        // label
        g.fillStyle = C.white;
        rr(g, -56, 96, 112, 54, 10);
        g.fill();
        g.stroke();
        text(g, `🐝 ${s.label}`, 0, 123, 17, '#b5651d');
        // the BIG sticker (misdirection): always says ⟲ in the jar's own frame
        g.fillStyle = '#ff5d5d';
        rr(g, 26, 40, 46, 46, 23);
        g.fill();
        g.stroke();
        text(g, '⟲', 49, 58, 24, C.white);
        text(g, s.sticker, 49, 77, 10, C.white);
        g.restore();

        // lid (screen frame so its tiny arrow reads correctly)
        g.save();
        g.translate(lid.x, lid.y);
        g.rotate(lidRot);
        g.fillStyle = C.red;
        g.strokeStyle = C.ink;
        g.lineWidth = 3;
        circle(g, 0, 0, 52);
        g.fill();
        g.stroke();
        g.strokeStyle = 'rgba(45,34,53,0.35)';
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          g.beginPath();
          g.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
          g.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
          g.stroke();
        }
        g.restore();
        // the tiny truthful arrow (does not spin with the lid)
        const dir = openSign();
        g.strokeStyle = C.white;
        g.lineWidth = 3;
        g.beginPath();
        const a0 = -Math.PI * 0.9;
        const a1 = -Math.PI * 0.1;
        g.arc(lid.x, lid.y, 22, a0, a1); // always the top arc; the head marks the direction
        g.stroke();
        const tip = dir < 0 ? a0 : a1;
        const tx = lid.x + Math.cos(tip) * 22;
        const ty = lid.y + Math.sin(tip) * 22;
        g.fillStyle = C.white;
        g.beginPath();
        g.moveTo(tx - 6, ty - 2);
        g.lineTo(tx + 6, ty - 2);
        g.lineTo(tx, ty + 7);
        g.fill();

        // meters
        const bar = (y: number, v: number, color: string, label: string) => {
          text(g, label, 30, y + 6, 13, C.ink, { align: 'left', weight: 700 });
          g.fillStyle = C.white;
          g.strokeStyle = C.ink;
          g.lineWidth = 2;
          rr(g, 90, y, W - 120, 12, 6);
          g.fill();
          g.stroke();
          if (v > 0) {
            g.fillStyle = color;
            rr(g, 92, y + 2, (W - 124) * clamp(v, 0, 1), 8, 4);
            g.fill();
          }
        };
        bar(H - 84, open, C.green, '🔓');
        bar(H - 60, tight, C.red, '🔩');
        text(g, round === 0 ? '1/2' : '2/2', W - 26, 84, 16, C.ink, { align: 'right' });
        if (final() && !ctx.over) text(g, '🍯✋', 40, 84, 18, C.ink);

        const mood: Mood = stuck ? 'cry' : ctx.over ? 'happy' : tight > 0.5 ? 'panic' : input.down ? 'focus' : 'neutral';
        drawBoy(g, W - 60, H - 150, 0.6, mood, { t, look: lid });
      },

      timeoutReason() {
        return { tag: 'jar.slow', closeness: progress(), focus: lid };
      },
    };
  },
});
