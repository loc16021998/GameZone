/**
 * LevelRegistry: the single source of truth for which levels exist and in what order.
 *
 * Levels are auto-discovered from `levels/<id>/index.ts` (sorted by folder name),
 * and every definition is validated on registration, so a broken level fails
 * loudly at startup instead of mid-game.
 */
import { LANGS } from '../i18n';
import { BALANCE } from './balance';
import type { LevelDef } from './types';

export class LevelRegistry {
  private defs: LevelDef[] = [];

  /** Register one level. Throws if the definition breaks the contract. */
  register(def: LevelDef): this {
    LevelRegistry.applyBalance(def);
    const problems = LevelRegistry.validate(def);
    if (this.defs.some((d) => d.id === def.id)) problems.push(`duplicate id "${def.id}"`);
    if (problems.length) throw new Error(`[LevelRegistry] level "${def.id ?? '?'}": ${problems.join('; ')}`);
    this.defs.push(def);
    this.defs.sort((a, b) => a.id.localeCompare(b.id));
    return this;
  }

  /** Register every module from an `import.meta.glob(..., { eager: true })` result. */
  discover(modules: Record<string, { default: LevelDef }>): this {
    for (const key of Object.keys(modules)) this.register(modules[key].default);
    return this;
  }

  get count() {
    return this.defs.length;
  }

  at(index: number): LevelDef | undefined {
    return this.defs[index];
  }

  indexOf(id: string) {
    return this.defs.findIndex((d) => d.id === id);
  }

  list(): readonly LevelDef[] {
    return this.defs;
  }

  ids(): string[] {
    return this.defs.map((d) => d.id);
  }

  /**
   * Merge the central balance table (levels/balance.ts) into the definition:
   * timeLimit, tune overrides, mercy rules and pity lines. Unknown knob names are reported,
   * so a typo in balance.ts can't silently do nothing.
   */
  static applyBalance(def: LevelDef) {
    const b = BALANCE[def.id];
    if (!b) {
      console.warn(`[balance] no entry for "${def.id}" in levels/balance.ts (using level defaults, no pity lines)`);
      return;
    }
    const known = new Set(Object.keys(def.tune ?? {}));
    for (const k of [...Object.keys(b.tune ?? {}), ...Object.keys(b.mercy ?? {})]) {
      if (!known.has(k)) console.warn(`[balance] "${def.id}": unknown knob "${k}" (not in the level's tune defaults)`);
    }
    if (b.timeLimit !== undefined) def.timeLimit = b.timeLimit;
    def.tune = { ...(def.tune ?? {}), ...(b.tune ?? {}) };
    def.mercy = { ...(b.mercy ?? {}) };
    def.pity = b.pity;
  }

  static validate(def: LevelDef): string[] {
    const p: string[] = [];
    if (!def || typeof def !== 'object') return ['not a LevelDef (did you forget `export default defineLevel(...)`?)'];
    if (!/^\d{2}-[a-z0-9-]+$/.test(def.id ?? '')) p.push('id must look like "06-my-level"');
    if (!(def.timeLimit > 0)) p.push('timeLimit must be > 0');
    if (typeof def.create !== 'function') p.push('create() missing');
    if (!def.mechanic) p.push('mechanic missing');
    for (const l of LANGS) {
      const s = def.strings?.[l];
      if (!s) p.push(`strings.${l} missing`);
      else if (!s.title || !s.instruction || !Array.isArray(s.hints)) p.push(`strings.${l} needs title, instruction, hints[]`);
    }
    return p;
  }
}

export const levelRegistry = new LevelRegistry().discover(
  import.meta.glob<{ default: LevelDef }>('./*/index.ts', { eager: true }),
);
