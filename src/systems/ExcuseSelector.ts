/**
 * Choosing what the kid says after a loss.
 *
 * 1. CONTEXT: every loss tag (FailReason.tag) maps to one or more contexts (reverse_input,
 *    timeout_near_miss, physics_fail, caught_sneak, confused_rule). A near miss always adds
 *    timeout_near_miss.
 * 2. SOURCES, mixed so every level keeps its own voice while sharing one bank:
 *      level    the level's own lines matching the tag, at the tier for the fail count (data/excuses.ts)
 *      bank     the shared 50-line bank, lines whose context fits (data/excuseBank.ts);
 *               on a near miss, the bank lines tagged timeout_near_miss come first
 *      generic  the old "any" lines (rarely: variety + last resort)
 *    weights: level 0.5 · bank 0.4 · generic 0.1 (only among non-empty sources)
 * 3. NO REPEATS: within the chosen source the last RECENT lines are avoided while it has unused ones;
 *    then anything but the line just said. Never the same line twice in a row while anything else fits
 *    (a source whose only line is the one just said is skipped).
 * 4. COLLECTION: when `seen` is given, unseen lines are preferred 60 % of the time so the Excuse Book fills.
 * 5. PRIORITY GROUPS (in this order):
 *      near_miss         a near miss
 *      multi_phase_boss  the level is a multi-phase boss (38 / 39 / 40), or a gauntlet. / paradox. / finale. tag
 *      bait_trap         fell for a fake / decoy / bait button (FOOLED_TAG, or a tag naming trap / bait / decoy / fake)
 *      timing_rhythm     the level's mechanic is 'timing', or a timing-level tag (timing. boss. hand. bell. nail. pour.,
 *                        paradox.stretch). A plain time.out in any other level is NOT one (that's timeout_near_miss).
 *    Whenever the pick is NOT the level's own line (that 50 % keeps every level's voice and the Excuse Book
 *    collectable), it comes from the first applicable group that still has lines not said recently; then the next
 *    group; only then the general bank / generic lines. Other losses consume exactly the same random numbers as before.
 *
 * Pure (inject `rng` for tests); ExcuseSystem keeps the recent list between picks.
 */
import { ALL_EXCUSES, EXCUSE_BANK, isBankExcuse, PRIORITY_CONTEXTS, type BankExcuse, type ExcuseContext } from '../data/excuseBank';
import { FOOLED_TAG } from './HallOfFame';
import { EXCUSES, type Excuse } from '../data/excuses';

export const RECENT = 5;
export const WEIGHTS = { level: 0.5, bank: 0.4, generic: 0.1 } as const;

/** Excuses get sillier the more often the player fails the same level. */
export function tierFor(fails: number): 1 | 2 | 3 {
  return fails <= 2 ? 1 : fails <= 5 ? 2 : 3;
}

/** A level line fits a loss tag: same tag, a parent tag ("physics" ⊃ "physics.cat"), or "any". */
export const matchesTag = (excuseTag: string, reasonTag: string) =>
  excuseTag === 'any' || reasonTag === excuseTag || reasonTag.startsWith(excuseTag + '.');

/**
 * Loss tag → contexts. Ordered rules, every matching rule adds its contexts.
 * Anything no rule knows falls back to confused_rule, so every loss has at least one context.
 */
const RULES: [RegExp, ExcuseContext[]][] = [
  // fell for a fake / decoy / trap button, or did it backwards
  [/^(trick|misdirect|mixed\.fake|tug\.fake|hook\.(early|bait)|patience|door\.push|ad\.grow|elevator\.(81|close|wrong)|battery\.ok|photo\.flash|text\.(autocorrect|wrongpick)|final\.cancel|bell\.(fake|early)|pay\.cancel|alarm\.snooze|food\.(wrong|late)|queue\.yield|gauntlet\.p1\.wrongway|gauntlet\.p2\.(plus|agree)|gauntlet\.p4\.cancel|paradox\.quit|finale\.(yes|no|error)|wake\.snooze|lift\.bonk|order\.(panic|overpay)|wink\.bait|steady\.bait|think\.bait|guard\.p2\.bait|magic\.(p1\.label|p2\.fake|p3\.fakewin)|cart\.cancel|light\.fake|otp\.(spam|paste)|typing\.fake|change\.fake|puddle\.hidden|ticket\.wrongdesk|route\.sign|noodle\.fake|snack\.disguise|bus\.eighty|plug\.dead|wifi\.free|upload\.fake)/, ['reverse_input']],
  // out of time
  [/(^time\.out$|\.slow$|\.late$|\.dead$|^paradox\.stretch$|^queue\.out$)/, ['timeout_near_miss']],
  // balance, spills, physics, breaking things
  [/^(physics|tea\.|toss|pour|jar|tug\.tear|lunch|nail\.ouch|blanket\.pop|draft\.rip|timing\.swat|final\.cup|sign\.smudge|steady\.spill|guard\.p3\.bonk|kick\.over|puddle\.splash|zip\.snag|plug\.miss)/, ['physics_fail']],
  // caught red-handed, exposed, too hasty
  [/^(timing\.(caught|final)|boss\.|hand\.called|draft\.seen|gauntlet\.p3|env\.loud|mixed\.hold|line\.(bump|cut)|light\.red)/, ['caught_sneak']],
  // lost the rules, sleepy, the group changed its mind, flaky network
  [/^(rules|sheep|flag|food|pay|alarm|timing\.blink|photo\.blink|mixed\.slow|text\.slow|hand\.slow|bell\.late|blanket\.slow|queue|wink\.wrong|count\.early|guard\.p1\.wrong|magic\.p3\.offbeat|bus\.wrong|wifi\.(wrong|shuffle))/, ['confused_rule']],
];

/** What the selector may know about the level (from its LevelDef): id + main mechanic. */
export interface LevelHint {
  id?: string;
  mechanic?: string;
}

/**
 * The multi-phase boss levels: 38 (4 phases), 39 (corridor → fake cup → real cup), 40 (the jury's 2 final tests),
 * 51 (mini-boss, 3 phases), 52 (the misdirection boss closing 46–51, 3 phases).
 */
export const MULTI_PHASE_BOSS_LEVELS: ReadonlySet<string> = new Set(['38-boss-gauntlet', '39-paradox-cup', '40-grand-finale', '51-gate-guard', '52-magic-show']);

export const isMultiPhaseBoss = (reasonTag: string, level?: LevelHint) =>
  (!!level?.id && MULTI_PHASE_BOSS_LEVELS.has(level.id)) || /^(gauntlet|paradox|finale|guard|magic)\./.test(reasonTag);

/** A timing / rhythm loss: the level's mechanic is 'timing', or a tag only timing levels use. */
export const isTimingRhythm = (reasonTag: string, level?: LevelHint) =>
  level?.mechanic === 'timing' || /^(timing|boss|hand|bell|nail|pour)\.|^paradox\.stretch$|^magic\.p3\.offbeat$/.test(reasonTag);

/** Fell for a fake / decoy / bait button (the Hall of Fame "fooled" tags), or a tag that says so. */
export const isBaitTrap = (reasonTag: string) => FOOLED_TAG.test(reasonTag) || /(^|\.)(trap|bait|decoy|fake)(\.|$)/.test(reasonTag);

export function lossContexts(reasonTag: string, near = false, level?: LevelHint): ExcuseContext[] {
  const out = new Set<ExcuseContext>();
  for (const [re, ctx] of RULES) if (re.test(reasonTag)) ctx.forEach((c) => out.add(c));
  if (near) out.add('timeout_near_miss');
  if (!out.size) out.add('confused_rule');
  // priority contexts (never the only one: the broad context above is always there too)
  for (const c of priorityContexts(reasonTag, near, level)) out.add(c);
  return [...out];
}

/** The priority groups of a loss, in priority order: near_miss → multi_phase_boss → bait_trap → timing_rhythm. */
export function priorityContexts(reasonTag: string, near: boolean, level?: LevelHint): ExcuseContext[] {
  const out: ExcuseContext[] = [];
  if (near) out.push('near_miss');
  if (isMultiPhaseBoss(reasonTag, level)) out.push('multi_phase_boss');
  if (isBaitTrap(reasonTag)) out.push('bait_trap');
  if (isTimingRhythm(reasonTag, level)) out.push('timing_rhythm');
  return out;
}

/** Does this excuse make sense for this loss? (level lines by tag, bank lines by context) */
export function fitsLoss(e: Excuse, reasonTag: string, near = false, level?: LevelHint): boolean {
  if (isBankExcuse(e)) {
    const ctx = lossContexts(reasonTag, near, level);
    return e.tags.some((t) => ctx.includes(t));
  }
  return matchesTag(e.tag, reasonTag);
}

export interface SelectInput {
  reasonTag: string;
  near: boolean;
  /** fails on this level so far (picks the level lines' tier) */
  fails: number;
  /** recently shown excuses, most recent last */
  recent?: readonly Excuse[];
  /** collection check: unseen excuses are preferred */
  seen?: (e: Excuse) => boolean;
  rng?: () => number;
  /** the level (id + mechanic): picks the multi_phase_boss / timing_rhythm groups */
  level?: LevelHint;
}

export interface Selected {
  excuse: Excuse;
  source: 'level' | 'bank' | 'generic';
}

export function selectExcuse(i: SelectInput): Selected {
  const rng = i.rng ?? Math.random;
  const recent = i.recent ?? [];
  const tier = i.near ? 'close' : tierFor(i.fails);
  const ctx = lossContexts(i.reasonTag, i.near, i.level);

  const level = EXCUSES.filter((e) => e.tier === tier && e.tag !== 'any' && matchesTag(e.tag, i.reasonTag));
  // the general bank: lines of the broad contexts (the priority groups are handled below)
  let bank: BankExcuse[] = EXCUSE_BANK.filter((e) => e.tags.some((t) => ctx.includes(t)) && !isPriorityOnly(e));
  // a near miss: the bank's "so close" lines first (fall back to the whole fitting bank if all were just used)
  if (i.near) {
    const close = bank.filter((e) => e.tags.includes('timeout_near_miss'));
    if (close.some((e) => !recent.includes(e))) bank = close;
  }
  // the priority group (near_miss, then bait_trap): its lines not said recently, else any but the last one
  let priority: BankExcuse[] = [];
  for (const c of priorityContexts(i.reasonTag, i.near, i.level)) {
    const group = EXCUSE_BANK.filter((e) => e.tags.includes(c));
    const fresh = group.filter((e) => !recent.includes(e));
    if (fresh.length) {
      priority = fresh;
      break;
    }
  }
  const generic = EXCUSES.filter((e) => e.tier === tier && e.tag === 'any');
  const sources: Record<Selected['source'], Excuse[]> = { level, bank, generic };

  // weighted choice among the sources that have something other than the line just said
  // (a small level pool is NOT dropped just because its lines were heard recently: the level keeps its voice)
  const fresh = (list: Excuse[]) => list.filter((e) => !recent.includes(e));
  const last = recent[recent.length - 1];
  const order = (['level', 'bank', 'generic'] as const).filter((k) => sources[k].length);
  const notLast = order.filter((k) => sources[k].some((e) => e !== last));
  const candidates = notLast.length ? notLast : order;
  let source: Selected['source'] = candidates[0] ?? 'generic';
  const total = candidates.reduce((s, k) => s + WEIGHTS[k], 0);
  let r = rng() * total;
  for (const k of candidates) {
    r -= WEIGHTS[k];
    if (r < 0) {
      source = k;
      break;
    }
  }

  // not the level's own line → the priority group first (fallback: the general bank / generic lines)
  if (priority.length && source !== 'level') source = 'bank';
  let pool: Excuse[] = priority.length && source === 'bank' ? priority : sources[source];
  if (!pool.length) pool = EXCUSES.filter((e) => e.tier === 1 && e.tag === 'any'); // last resort, can't happen in practice
  let options = fresh(pool);
  if (!options.length) options = pool.filter((e) => e !== last);
  if (!options.length) options = pool;
  if (i.seen) {
    const unseen = options.filter((e) => !i.seen!(e));
    if (unseen.length && rng() < 0.6) options = unseen;
  }
  return { excuse: options[Math.floor(rng() * options.length)], source };
}

/** A bank line that only fits the priority contexts (never offered as a general line). */
function isPriorityOnly(e: BankExcuse): boolean {
  return e.tags.every((t) => PRIORITY_CONTEXTS.includes(t));
}

/** All lines a player could ever hear (the Excuse Book's universe). */
export { ALL_EXCUSES };
