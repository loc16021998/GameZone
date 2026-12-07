/**
 * ChallengeLines: render + pick the friend-challenge lines (data in data/challengeLines.ts). Pure except for the
 * optional LineRotator storage; unit-tested in tests/challenge-lines.test.ts.
 *
 *   renderLine(t, vars)   {fails} {target} {diff} {mine} {n} → non-negative integers; strings as given.
 *                         A placeholder with no value is removed cleanly (never shown as "{…}").
 *   canRender(t, vars)    every placeholder of t has a value
 *   pickLine(pool, …)     a template that can be fully rendered; never the one shown last time from the same pool
 *                         (when the pool has ≥ 2 usable lines). `index` forces one, `rng` makes it deterministic.
 */
import { isObj, SafeStorage } from '../core/SafeStorage';

export type LineVars = Record<string, string | number | null | undefined>;

/** numeric placeholders: always shown as whole numbers ≥ 0 */
export const NUMERIC_VARS: ReadonlySet<string> = new Set(['fails', 'target', 'diff', 'mine', 'n', 'streak']);

const PH = /\{(\w+)\}/g;

export function placeholders(t: string): string[] {
  return [...t.matchAll(PH)].map((m) => m[1]);
}

/** The value a placeholder shows, or null when there is none. */
function valueOf(key: string, vars: LineVars): string | null {
  const v = vars[key];
  if (v === null || v === undefined) return null;
  if (NUMERIC_VARS.has(key)) {
    const n = typeof v === 'number' ? v : Number(v);
    return Number.isFinite(n) ? String(Math.max(0, Math.floor(n))) : null;
  }
  const s = String(v);
  return s.trim() ? s : null;
}

export function canRender(t: string, vars: LineVars): boolean {
  return placeholders(t).every((k) => valueOf(k, vars) !== null);
}

/** Fill the placeholders; a missing one is dropped with its leftover spacing / empty brackets. */
export function renderLine(t: string, vars: LineVars): string {
  return t
    .replace(PH, (_m, k: string) => valueOf(k, vars) ?? '')
    .replace(/\(\s*\)|“\s*”|"\s*"/g, '')
    .replace(/\s+([,.!?:;…])/g, '$1')
    // a value that already ends a sentence ("Bình Tĩnh Nào, Cậu Bé!") never gets a 2nd stop: "Cậu Bé!." → "Cậu Bé!"
    .replace(/([!?])\.(?!\.)/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// ------------------------------------------------------------------ "don't repeat the last line"
export interface LineMemory {
  last(pool: string): number | null;
  remember(pool: string, index: number): void;
}

const KEY = 'binh-tinh-nao/lines/v1';

/** Remembers the last line index per pool (memory, + localStorage when `persist`: a re-sent dare tomorrow differs too). */
export class LineRotator implements LineMemory {
  private map = new Map<string, number>();

  constructor(private persist = true) {
    if (!persist) return;
    const raw = SafeStorage.read<unknown>(KEY);
    if (isObj(raw)) {
      for (const [k, v] of Object.entries(raw).slice(0, 64)) {
        if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1000) this.map.set(k.slice(0, 80), v);
      }
    }
  }

  last(pool: string): number | null {
    return this.map.get(pool) ?? null;
  }

  remember(pool: string, index: number) {
    this.map.set(pool, index);
    if (this.persist) SafeStorage.write(KEY, Object.fromEntries(this.map));
  }
}

export interface PickOptions {
  /** 0..1 random source (default Math.random) */
  rng?: () => number;
  /** force this template (modulo the pool size) */
  index?: number;
  /** remembers the last line per pool; `poolKey` names the pool in it */
  memory?: LineMemory | null;
  poolKey?: string;
}

/**
 * Pick + render one line of `pool`. Only templates whose placeholders all have values are candidates
 * (if none qualify, the first template is rendered with the missing parts removed). The line shown last time
 * from this pool is avoided when another candidate exists. Returns the template index too.
 */
export function pickLine(pool: readonly string[], vars: LineVars, o: PickOptions = {}): { text: string; index: number } {
  if (!pool.length) return { text: '', index: -1 };
  let index: number;
  if (o.index !== undefined && Number.isFinite(o.index)) {
    index = ((Math.floor(o.index) % pool.length) + pool.length) % pool.length;
  } else {
    const ok = pool.map((t, i) => (canRender(t, vars) ? i : -1)).filter((i) => i >= 0);
    const last = o.memory && o.poolKey ? o.memory.last(o.poolKey) : null;
    const fresh = ok.length > 1 && last !== null ? ok.filter((i) => i !== last) : ok;
    if (!fresh.length) index = 0;
    else {
      const r = (o.rng ?? Math.random)();
      index = fresh[Math.min(fresh.length - 1, Math.floor((Number.isFinite(r) ? Math.max(0, r) : 0) * fresh.length))];
    }
  }
  if (o.memory && o.poolKey) o.memory.remember(o.poolKey, index);
  return { text: renderLine(pool[index], vars), index };
}
