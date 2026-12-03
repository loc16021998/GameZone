import { C, circle } from '../core/draw';

export type AdultEyes = 'open' | 'closed' | 'grumpy' | 'angry' | 'happy' | 'shock';

export interface AdultOpts {
  /** Show the back of the head. */
  back?: boolean;
  eyes?: AdultEyes;
  hair?: 'bald' | 'gray' | 'dark';
  beard?: boolean;
  mustache?: boolean;
  glasses?: boolean;
  shirt?: string;
  mouth?: 'flat' | 'smile' | 'open' | 'o';
  body?: boolean;
  /** Horizontal squash 0..1 (used to fake turning around). */
  squash?: number;
}

/** Generic grown-up (teacher, dad, grandpa). (x, y) = head centre, head radius 42 * s. */
export function drawAdult(g: CanvasRenderingContext2D, x: number, y: number, s: number, o: AdultOpts = {}) {
  const hairCol = o.hair === 'gray' ? '#c9c4cf' : o.hair === 'dark' ? '#3b2a20' : '#8a7a6a';
  g.save();
  g.translate(x, y);
  g.scale(s * (o.squash ?? 1), s);
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  if (o.body !== false) {
    g.fillStyle = o.shirt ?? C.teal;
    g.beginPath();
    g.roundRect(-38, 36, 76, 74, 24);
    g.fill();
    g.stroke();
  }

  g.fillStyle = C.skin;
  circle(g, -42, 4, 9); g.fill(); g.stroke();
  circle(g, 42, 4, 9); g.fill(); g.stroke();

  if (o.back) {
    g.fillStyle = hairCol;
    circle(g, 0, 0, 42); g.fill(); g.stroke();
    if (o.hair !== 'dark') {
      g.fillStyle = C.skin;
      g.beginPath(); g.ellipse(0, -16, 24, 18, 0, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    return;
  }

  g.fillStyle = C.skin;
  circle(g, 0, 0, 42); g.fill(); g.stroke();

  g.fillStyle = hairCol;
  if (o.hair === 'dark') {
    g.beginPath(); g.arc(0, 0, 42, Math.PI * 1.05, Math.PI * 1.95); g.quadraticCurveTo(0, -18, -40, -12); g.fill(); g.stroke();
  } else {
    // bald on top, tufts on the sides
    for (const sx of [-1, 1]) {
      g.beginPath(); g.ellipse(sx * 36, -10, 9, 16, sx * 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }

  // eyes
  const eyes = o.eyes ?? 'open';
  g.fillStyle = C.ink;
  for (const ex of [-15, 15]) {
    switch (eyes) {
      case 'open': circle(g, ex, -2, 4); g.fill(); break;
      case 'closed': g.beginPath(); g.arc(ex, -4, 6, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); break;
      case 'grumpy':
        g.beginPath(); g.arc(ex, -4, 6, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
        g.beginPath(); g.moveTo(ex - 9 * Math.sign(ex), -16); g.lineTo(ex + 6 * Math.sign(ex), -11); g.stroke();
        break;
      case 'angry':
        circle(g, ex, -1, 4.5); g.fill();
        g.beginPath(); g.moveTo(ex + 10 * Math.sign(ex), -18); g.lineTo(ex - 6 * Math.sign(ex), -10); g.stroke();
        break;
      case 'happy': g.beginPath(); g.arc(ex, 0, 6, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); break;
      case 'shock':
        g.fillStyle = C.white; circle(g, ex, -3, 8); g.fill(); g.stroke();
        g.fillStyle = C.ink; circle(g, ex, -3, 3); g.fill();
        break;
    }
  }
  if (o.glasses) {
    g.beginPath(); g.arc(-15, -2, 11, 0, Math.PI * 2); g.moveTo(26, -2); g.arc(15, -2, 11, 0, Math.PI * 2);
    g.moveTo(-4, -3); g.lineTo(4, -3); g.stroke();
  }
  // nose
  g.beginPath(); g.arc(0, 8, 5, -0.2 * Math.PI, 0.9 * Math.PI); g.stroke();

  if (o.beard) {
    g.fillStyle = '#eeeaf2';
    g.beginPath(); g.moveTo(-36, 12); g.quadraticCurveTo(0, 70, 36, 12); g.quadraticCurveTo(0, 26, -36, 12); g.fill(); g.stroke();
  }
  if (o.mustache || o.beard) {
    g.fillStyle = o.beard ? '#eeeaf2' : '#3b2a20';
    g.beginPath();
    g.moveTo(0, 16);
    g.quadraticCurveTo(-14, 10, -22, 22);
    g.quadraticCurveTo(-8, 22, 0, 18);
    g.quadraticCurveTo(8, 22, 22, 22);
    g.quadraticCurveTo(14, 10, 0, 16);
    g.fill();
    g.stroke();
  }
  const mouth = o.mouth ?? 'flat';
  g.fillStyle = C.ink;
  switch (mouth) {
    case 'flat': g.beginPath(); g.moveTo(-8, 28); g.lineTo(8, 28); g.stroke(); break;
    case 'smile': g.beginPath(); g.arc(0, 24, 9, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); break;
    case 'open': g.beginPath(); g.ellipse(0, 30, 11, 8, 0, 0, Math.PI * 2); g.fill(); break;
    case 'o': g.beginPath(); g.ellipse(0, 29, 4, 5, 0, 0, Math.PI * 2); g.fill(); break;
  }
  g.restore();
}
