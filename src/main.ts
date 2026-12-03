import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { Game } from './core/Game';
import { updater } from './core/Updater';

// service worker in 'prompt' mode: new builds are applied on a safe screen, never mid-level (core/Updater.ts)
updater.start(registerSW);

// installed app (standalone): lock portrait where the browser allows it (Android); the manifest's
// orientation does the same at launch, CSS shows "turn your phone" everywhere else
const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
if (standalone) {
  try {
    void (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.('portrait')?.catch(() => {});
  } catch {
    /* not supported (iOS): ignored */
  }
}

// ---- Mobile hardening: the page itself must never scroll, zoom, or pop menus while playing.
const block = (e: Event) => {
  // the share sheet must keep long-press 'Save image' and text selection (manual copy fallback)
  if ((e.target as Element | null)?.closest?.('.allow-native')) return;
  e.preventDefault();
};
// Scrolling / pull-to-refresh / double-tap zoom are blocked by CSS (`touch-action`, `overscroll-behavior`),
// NOT by a non-passive touchmove listener: such a listener makes the browser wait for the main thread
// on every finger movement, which adds input latency exactly when the player needs fast reflexes.
document.addEventListener('gesturestart', block); // iOS pinch-zoom
document.addEventListener('dblclick', block); // double-tap zoom
document.addEventListener('contextmenu', block); // long-press menu
document.addEventListener('selectstart', block);
document.addEventListener('dragstart', block);

const start = () => {
  const game = new Game(document.getElementById('app')!, document.getElementById('stage')!);
  updater.attach(() => game.state);
};
// Wait (briefly) for the web font so canvas text uses it from frame one.
Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 800))]).finally(start);
