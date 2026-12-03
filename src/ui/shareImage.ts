/**
 * Renders the Troll Card as a 1080×1920 PNG (9:16: fits TikTok / Facebook & Instagram Stories / Zalo,
 * and still reads well in a chat bubble). Drawn in a 360×640 virtual space and scaled ×3, reusing
 * the game's own art and fonts.
 */
import { drawBoy, type Mood } from '../characters/Boy';
import { C, FONT, rr, text } from '../core/draw';
import { fmt, ui } from '../i18n';
import type { LevelReport } from '../systems/LevelReport';
import { look } from '../systems/Locker';

const VW = 360;
const VH = 640;
const SCALE = 3;
const NHO_COLORS = ['#3cc6b3', '#9bd35a', '#ffcf5c', '#ff9f43', '#ff5d5d'];
const BAO_COLORS = ['#3cc6b3', '#9bd35a', '#ffcf5c', '#ff9f43', '#ff5d5d', '#7b5cff'];
const NHO_MOOD: Mood[] = ['smug', 'happy', 'nervous', 'cry', 'dazed'];
const FOOTER = 34;

function wrap(g: CanvasRenderingContext2D, s: string, maxW: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function box(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  g.fillStyle = fill;
  g.strokeStyle = C.ink;
  g.lineWidth = 3;
  rr(g, x, y, w, h, r);
  g.fill();
  g.stroke();
}

export function renderReportImage(r: LevelReport): Promise<Blob> {
  const u = ui();
  const c = document.createElement('canvas');
  c.width = VW * SCALE;
  c.height = VH * SCALE;
  const g = c.getContext('2d')!;
  g.scale(SCALE, SCALE);

  // background + rays
  const bg = g.createLinearGradient(0, 0, 0, VH);
  bg.addColorStop(0, '#ffe28a');
  bg.addColorStop(1, C.cream);
  g.fillStyle = bg;
  g.fillRect(0, 0, VW, VH);
  g.save();
  g.translate(VW / 2, 330);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 12; i++) {
    g.rotate(Math.PI / 6);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-26, -VH);
    g.lineTo(26, -VH);
    g.fill();
  }
  g.restore();

  // header
  g.fillStyle = C.ink;
  rr(g, VW / 2 - 66, 16, 132, 20, 10);
  g.fill();
  text(g, u.trollKicker, VW / 2, 27, 11, C.white);
  g.font = `800 23px ${FONT}`;
  const titleLines = wrap(g, u.reportTitle.toUpperCase(), 300);
  titleLines.forEach((ln, i) => text(g, ln, VW / 2, 58 + i * 25, 23, C.red, { stroke: C.ink, strokeWidth: 5 }));
  let y = 58 + titleLines.length * 25 + 4;

  // level + stamp
  text(g, `${fmt(u.level, { n: r.index + 1 })} · ${r.title}`, VW / 2, y, 16, C.ink);
  y += 18;
  g.save();
  g.translate(VW - 48, 26);
  g.rotate(0.12);
  g.strokeStyle = r.cleared ? C.teal : C.red;
  g.lineWidth = 3;
  rr(g, -38, -12, 76, 24, 6);
  g.stroke();
  text(g, r.cleared ? u.cleared1 : u.notCleared, 0, 1, 12, r.cleared ? C.teal : C.red);
  g.restore();

  // "báo thủ" rank: the headline of the card
  g.font = `800 19px ${FONT}`;
  const rank = u.baoTitles[r.bao];
  const rw = Math.min(VW - 40, g.measureText(rank).width + 40);
  g.save();
  g.translate(VW / 2, y + 18);
  g.rotate(-0.025);
  box(g, -rw / 2, -18, rw, 36, 18, BAO_COLORS[r.bao]);
  text(g, rank, 0, 1, 19, r.bao === 5 ? C.white : C.ink);
  g.restore();
  y += 48;

  // stat tiles
  const tiles: [string, string, string][] = [
    ['💀', String(r.fails), u.rFailsShort],
    ['⏱', r.time !== undefined ? r.time.toFixed(1) : r.best !== undefined ? r.best.toFixed(1) : '–', r.time !== undefined ? u.rTime : u.rBest],
    ['😱', String(r.nearMisses), u.rNearShort],
  ];
  tiles.forEach(([icon, big, small], i) => {
    const x = 18 + i * 110;
    box(g, x, y, 104, 62, 14, C.white);
    text(g, icon, x + 20, y + 21, 16, C.ink);
    text(g, big, x + 62, y + 24, 25, C.ink);
    text(g, small, x + 52, y + 48, 11, 'rgba(45,34,53,0.65)', { weight: 700 });
  });
  y += 76;

  // the kid + the most painful excuse
  drawBoy(g, 62, y + 60, 0.9, NHO_MOOD[r.nho], { t: 0.4, hat: look.hat });
  const qx = 120;
  const qw = VW - qx - 16;
  g.font = `700 15px ${FONT}`;
  const quote = r.painful ? `“${r.painful.text}”` : u.rNoPain;
  const qLines = wrap(g, quote, qw - 20).slice(0, 5);
  const qh = 30 + qLines.length * 19;
  box(g, qx, y, qw, qh, 14, C.white);
  g.beginPath();
  g.moveTo(qx + 2, y + 30);
  g.lineTo(qx - 14, y + 40);
  g.lineTo(qx + 2, y + 44);
  g.fill();
  text(g, u.rPainful, qx + 12, y + 14, 10, 'rgba(45,34,53,0.6)', { align: 'left', weight: 700 });
  qLines.forEach((ln, i) => text(g, ln, qx + 12, y + 34 + i * 19, 15, C.ink, { align: 'left', weight: 700 }));
  y = Math.max(y + qh, y + 136) + 12;

  // bottom blocks are laid out from the footer up; the moments diary gets whatever is left
  const chH = 64;
  const chY = VH - FOOTER - 14 - chH;
  const nhoY = chY - 46;

  // "Khoảnh khắc cười" diary
  if (r.moments.length) {
    const maxH = nhoY - 12 - y;
    g.font = `700 12px ${FONT}`;
    const rows: string[] = [];
    for (const m of r.moments.slice(0, 5)) for (const ln of wrap(g, m, VW - 64)) rows.push(ln);
    const fit = Math.max(0, Math.min(rows.length, Math.floor((maxH - 32) / 16)));
    if (fit > 0) {
      const h = 30 + fit * 16;
      box(g, 18, y, VW - 36, h, 14, '#f4f0ff');
      text(g, u.momTitle, 32, y + 15, 12, C.purple, { align: 'left' });
      rows.slice(0, fit).forEach((ln, i) => text(g, ln, 32, y + 34 + i * 16, 12, C.ink, { align: 'left', weight: 700 }));
    }
  }

  // bad-luck meter
  text(g, `${u.nhoLabel}: ${u.nhoNames[r.nho]}`, VW / 2, nhoY + 8, 14, C.ink);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i <= r.nho ? NHO_COLORS[r.nho] : 'rgba(45,34,53,0.12)';
    g.strokeStyle = C.ink;
    g.lineWidth = 2;
    rr(g, 50 + i * 54, nhoY + 20, 48, 13, 6.5);
    g.fill();
    g.stroke();
  }

  // the challenge: what turns a screenshot into a "your turn"
  box(g, 18, chY, VW - 36, chH, 16, C.ink);
  text(g, fmt(u.chGoal, { t: r.challenge.target }), VW / 2, chY + 20, 14, C.yellow);
  text(g, r.challenge.code, VW / 2, chY + 45, 22, C.white, { stroke: C.purple, strokeWidth: 4 });

  // footer
  g.fillStyle = C.ink;
  g.fillRect(0, VH - FOOTER, VW, FOOTER);
  text(g, `🧘 ${u.gameTitle}`, 14, VH - 17, 14, C.yellow, { align: 'left' });
  text(g, u.hashtag, VW - 14, VH - 17, 11, C.white, { align: 'right', weight: 700 });

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'));
}
