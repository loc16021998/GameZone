// Captures the 1080×1920 PWA screenshots (public/screenshots/*.png) used by the install sheet.
// Needs a production preview running:  npm run build && npm run preview   (port 4173)
// Then:  npm run screenshots          (set CHROME=/path/to/chrome if it isn't auto-detected)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/';
const candidates = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const CHROME = candidates.find((p) => existsSync(p));
if (!CHROME) throw new Error('Chrome not found: set CHROME=/path/to/chrome');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const prof = mkdtempSync(join(tmpdir(), 'btn-shots-'));
const port = 9471;
const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, 'about:blank']);
let ws;
for (let i = 0; i < 50 && !ws; i++) {
  try { const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page'); if (t) ws = new WebSocket(t.webSocketDebuggerUrl); } catch {}
  if (!ws) await sleep(200);
}
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = (e) => send('Runtime.evaluate', { expression: e, awaitPromise: true });
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`public/screenshots/${name}.png`, Buffer.from(r.result.data, 'base64'));
  console.log(`public/screenshots/${name}.png`);
};
const go = async (q, wait) => { await send('Page.navigate', { url: BASE + q }); await sleep(wait); };

mkdirSync('public/screenshots', { recursive: true });
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 3, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
await go('', 1200);
await ev(`localStorage.clear(); localStorage.setItem('binh-tinh-nao/install-dismissed', JSON.stringify(Date.now())); localStorage.setItem('binh-tinh-nao/progress/v2', JSON.stringify({version:2,lang:'vi',muted:true,haptics:true,unlocked:12,best:{},fails:{},near:{},painful:{}}))`);
await go('', 1800);
await shot('title');
await go('?level=4', 3200);
await shot('level');
await go('?level=12', 2000);
await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: 300 }] });
await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await sleep(1500);
await shot('excuse');
proc.kill();
await sleep(300);
try { rmSync(prof, { recursive: true, force: true }); } catch {}
process.exit(0);
