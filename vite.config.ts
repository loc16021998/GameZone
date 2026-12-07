import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readdirSync, readFileSync } from 'node:fs';
import { fillHead, normalizeSiteUrl, siteDescription } from './src/config/site';

// Build stamp shown on the title screen + in the tester JSON: "v1.0.0 · 2026-12-03 09:00 UTC"
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
// Link previews (Open Graph) need the public address: `SITE_URL=https://… npm run build` (default: GitHub Pages)
const SITE_URL = normalizeSiteUrl(process.env.SITE_URL);
// the level count in the description / previews is counted, never typed: it can't go stale when levels are added
const LEVEL_COUNT = readdirSync(new URL('./src/levels', import.meta.url)).filter((d) => /^\d{2}-/.test(d)).length;
const DESC = siteDescription(LEVEL_COUNT);
const stamp = `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`;

// Brand colours, kept in sync with :root in src/styles.css and <meta name="theme-color"> in index.html
const THEME = '#ffcf5c'; // --yellow: status bar / title bar
const BACKGROUND = '#fff4e0'; // --cream: splash screen, same as the game stage

export default defineConfig({
  // Relative base so the build works on any static host (GitHub Pages sub-folder, Netlify...)
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_TIME__: JSON.stringify(stamp),
  },
  server: { host: true },
  build: {
    // fail loudly if a chunk ever balloons (engine and levels are split below)
    chunkSizeWarningLimit: 300,
    rollupOptions: {
      output: {
        // the levels (+ their CSS) in their own chunks: an engine fix doesn't re-download every level and vice versa.
        // Two chunks by level number (01–25 / 26+), each under the 300 kB budget.
        // Everything the level modules import (drawing kit, characters, types…) goes to a "kit" chunk that imports
        // no level chunk: otherwise Rollup may park core/draw inside "levels", the registry there loads "levels-2"
        // first, and a level using `C` at module level crashes with a TDZ ReferenceError (seen in a real build).
        manualChunks: (raw) => {
          const id = raw.replace(/\\/g, '/');
          if (/\/src\/(core\/draw|core\/Input|ui\/dom|levels\/types)\.ts$/.test(id) || id.includes('/src/characters/')) return 'kit';
          const m = /\/src\/levels\/(\d{2})-[^/]+\//.exec(id);
          if (m) return Number(m[1]) <= 25 ? 'levels' : 'levels-2';
          return id.includes('/src/levels/') ? 'levels' : undefined;
        },
      },
    },
  },
  plugins: [
    // index.html %TOKENS%: absolute og:url / og:image, the description with the real level count
    { name: 'site-meta', transformIndexHtml: (html: string) => fillHead(html, { siteUrl: SITE_URL, levels: LEVEL_COUNT }) },
    VitePWA({
      // 'prompt' (not 'autoUpdate'): a new build waits until the player is somewhere safe (menu, level list…)
      // and is applied there (core/Updater.ts), instead of reloading the page in the middle of a level
      registerType: 'prompt',
      includeAssets: ['icons/*.png'],
      manifest: {
        id: './',
        name: 'Bình Tĩnh Nào, Cậu Bé!',
        short_name: 'Bình Tĩnh!',
        description: `${DESC.vi} ${DESC.en}`,
        lang: 'vi',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['standalone'],
        prefer_related_applications: false,
        // re-opening the home-screen icon focuses the running game instead of a second copy
        launch_handler: { client_mode: 'focus-existing' },
        orientation: 'portrait',
        background_color: BACKGROUND,
        theme_color: THEME,
        categories: ['games', 'entertainment'],
        icons: [
          // npm run icons: every size is drawn from the same vector-ish recipe (sharp at any density)
          ...[96, 144, 192, 256, 384, 512].map((s) => ({ src: `icons/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any' })),
          // maskable: the face sits in the 80 % safe circle (Android adaptive icons never crop it)
          { src: 'icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Android Chrome shows a richer install sheet when screenshots are provided (npm run screenshots)
        screenshots: [
          { src: 'screenshots/title.png', sizes: '1080x1920', type: 'image/png', form_factor: 'narrow', label: 'Màn hình chính' },
          { src: 'screenshots/level.png', sizes: '1080x1920', type: 'image/png', form_factor: 'narrow', label: 'Màn chơi' },
          { src: 'screenshots/excuse.png', sizes: '1080x1920', type: 'image/png', form_factor: 'narrow', label: 'Lời bào chữa' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg}'],
        // screenshots are only for the install sheet, og-image.png only for link previews (Facebook / Zalo fetch it
        // from the site): don't make every player download them into the offline cache
        globIgnores: ['**/screenshots/**', '**/og-image.png'],
        cleanupOutdatedCaches: true,
        // the new service worker takes over only when the page asks for it (Updater.apply → SKIP_WAITING)
        clientsClaim: true,
        // the app shell (index.html) is always the one matching the cached JS: no blank screen after a deploy
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});
