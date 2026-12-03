/**
 * localStorage that can never crash the game.
 *  - Storage missing / blocked (Safari private mode, disabled cookies, sandboxed iframe): falls back to memory.
 *  - Quota exceeded or setItem throwing: keeps working in memory, reports `persistent = false`.
 *  - Corrupted JSON: read() returns null (callers start fresh) and the bad value is kept aside
 *    under "<key>.corrupt" for debugging instead of being silently lost.
 */
const memory = new Map<string, string>();

function probe(): boolean {
  try {
    const k = '__btn_probe__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

export const SafeStorage = {
  /** false = progress will not survive a reload (shown as a small warning on the title screen). */
  persistent: probe(),

  read<T>(key: string): T | null {
    let raw: string | null = null;
    try {
      raw = this.persistent ? localStorage.getItem(key) : memory.get(key) ?? null;
    } catch {
      raw = memory.get(key) ?? null;
    }
    if (raw == null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      try {
        localStorage.setItem(`${key}.corrupt`, raw.slice(0, 2000));
      } catch {
        /* ignore */
      }
      return null;
    }
  },

  write(key: string, value: unknown): boolean {
    const raw = JSON.stringify(value);
    memory.set(key, raw);
    if (!this.persistent) return false;
    try {
      localStorage.setItem(key, raw);
      return true;
    } catch {
      this.persistent = false; // quota / revoked mid-session
      return false;
    }
  },

  /** Forget every in-memory copy whose key starts with `prefix` (the test-data reset). */
  clearMemory(prefix: string) {
    for (const k of [...memory.keys()]) if (k.startsWith(prefix)) memory.delete(k);
  },

  remove(key: string) {
    memory.delete(key);
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

// ---- validators used to sanitize saved data field by field -------------------------------

/** Keys that must never be copied from untrusted JSON into a plain object. */
export const unsafeKey = (k: string) => k === '__proto__' || k === 'constructor' || k === 'prototype';

export const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Keep only finite numbers in [min, max] (and optionally integers) from a {key: number} map. */
export function numMap(v: unknown, min = 0, max = 1e6, int = false): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isObj(v)) return out;
  for (const [k, n] of Object.entries(v)) {
    if (unsafeKey(k)) continue;
    if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max) continue;
    out[k] = int ? Math.floor(n) : n;
  }
  return out;
}
