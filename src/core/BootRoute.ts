/**
 * Where the app opens (pure, unit-tested in tests/hook-intro.test.ts):
 *
 *   ?level=N      dev jump into level N
 *   ?daily        the daily challenge
 *   ?c=CODE       a friend's challenge link → the challenge card (even for a brand-new player)
 *                 (also ?challenge=CODE, and #c=CODE for chat apps that drop the query string)
 *   ?hook         dev: replay the warm-up
 *   new player    → the WARM-UP ("Màn Chào Sân", levels/special/hook.ts): no menu, no tutorial,
 *                   playing within the first second
 *   otherwise     → the menu
 *
 * "New" = Progress.onboarded is false (stored in localStorage binh-tinh-nao/progress/v2). It turns true
 * when the warm-up is won, skipped or left, and for older saves that already have any progress.
 */
export type BootRoute =
  | { kind: 'level'; index: number }
  | { kind: 'daily' }
  | { kind: 'challenge'; code: string }
  | { kind: 'hook' }
  | { kind: 'menu' };

/** The query string + the challenge keys of the hash (#c=…&t=…), the query winning on conflicts. */
export function bootParams(search: string, hash = ''): URLSearchParams {
  const p = new URLSearchParams(search);
  try {
    const h = new URLSearchParams(hash.replace(/^#/, ''));
    for (const k of ['c', 'challenge', 't', 'x']) {
      const v = h.get(k);
      if (v !== null && !p.has(k)) p.set(k, v);
    }
  } catch {
    /* ignore */
  }
  return p;
}

export function bootRoute(params: URLSearchParams, s: { onboarded: boolean; levelCount: number }): BootRoute {
  const jump = Number(params.get('level')) - 1;
  if (Number.isInteger(jump) && jump >= 0 && jump < s.levelCount) return { kind: 'level', index: jump };
  if (params.has('daily')) return { kind: 'daily' };
  const code = params.get('c') ?? params.get('challenge');
  if (code !== null) return { kind: 'challenge', code };
  if (!s.onboarded || params.has('hook')) return { kind: 'hook' };
  return { kind: 'menu' };
}
