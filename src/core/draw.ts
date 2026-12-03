// Small drawing + math helpers shared by everything that renders on the canvas.

export const FONT = "'Baloo 2', ui-rounded, 'Segoe UI', system-ui, sans-serif";

export const C = {
  ink: '#2d2235',
  cream: '#fff4e0',
  yellow: '#ffcf5c',
  red: '#ff5d5d',
  teal: '#3cc6b3',
  purple: '#7b5cff',
  blue: '#5cb8ff',
  skin: '#ffd6ad',
  wood: '#d9a066',
  white: '#ffffff',
  green: '#4cc76b',
} as const;

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export function circle(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
}

export function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

export interface TextOpts {
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  weight?: number;
  stroke?: string;
  strokeWidth?: number;
}

export function text(
  g: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  o: TextOpts = {},
) {
  g.font = `${o.weight ?? 800} ${size}px ${FONT}`;
  g.textAlign = o.align ?? 'center';
  g.textBaseline = o.baseline ?? 'middle';
  if (o.stroke) {
    g.lineJoin = 'round';
    g.lineWidth = o.strokeWidth ?? 5;
    g.strokeStyle = o.stroke;
    g.strokeText(s, x, y);
  }
  g.fillStyle = color;
  g.fillText(s, x, y);
}

/** Speech bubble whose tail points down-left to (x, y). */
export function bubble(g: CanvasRenderingContext2D, x: number, y: number, s: string, size = 16, fill: string = C.white) {
  g.font = `800 ${size}px ${FONT}`;
  const w = g.measureText(s).width + 22;
  const h = size + 16;
  const bx = x - 14;
  const by = y - h - 12;
  g.lineWidth = 3;
  g.strokeStyle = C.ink;
  g.fillStyle = fill;
  rr(g, bx, by, w, h, 12);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(bx + 12, by + h - 2);
  g.lineTo(x - 4, y);
  g.lineTo(bx + 26, by + h - 2);
  g.fill();
  g.stroke();
  // hide the seam between tail and box
  g.fillRect(bx + 13, by + h - 5, 12, 5);
  text(g, s, bx + w / 2, by + h / 2 + 1, size, C.ink);
}

export function ellipse(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}
