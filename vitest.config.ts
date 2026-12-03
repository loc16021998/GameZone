import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts on purpose: tests don't need the PWA plugin, and the build doesn't need test settings.
export default defineConfig({
  // same build stamps as vite.config.ts (src/env.d.ts)
  define: { __APP_VERSION__: JSON.stringify('test'), __BUILD_TIME__: JSON.stringify('test') },
  test: {
    environment: 'happy-dom', // the engine touches a little DOM (level root div, document listeners)
    include: ['tests/**/*.test.ts'],
    restoreMocks: true,
    // worker threads, not child processes: no spawn needed (works in sandboxed CI / locked-down shells), faster startup
    pool: 'threads',
    testTimeout: 20000,
  },
});
