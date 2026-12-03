/**
 * "Có gì mới": after an update, a player who played an older version gets the new version's notes ONCE (a toast at the
 * top of the menu). A brand-new player never sees it (everything is new to them); the version is simply remembered.
 * Stored under its own key; garbage / blocked storage → treated as "never seen" (shown once, never a crash).
 */
import { SafeStorage } from '../core/SafeStorage';
import { RELEASE_NOTES, type ReleaseNote } from '../data/releaseNotes';

export const SEEN_KEY = 'binh-tinh-nao/seen-version/v1';
const VERSION = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;

export interface WhatsNewDecision {
  show: boolean;
  note: ReleaseNote | null;
  /** remember `current` as seen now (also when nothing is shown: a new player, no notes for this version) */
  markSeen: boolean;
}

export function decideWhatsNew(i: { current: string; seen: unknown; onboarded: boolean; notes?: readonly ReleaseNote[] }): WhatsNewDecision {
  const seen = typeof i.seen === 'string' && VERSION.test(i.seen) ? i.seen : null;
  if (seen === i.current) return { show: false, note: null, markSeen: false };
  if (!i.onboarded) return { show: false, note: null, markSeen: true }; // new player: nothing is "new" to them
  const note = (i.notes ?? RELEASE_NOTES).find((n) => n.version === i.current) ?? null;
  return { show: !!note, note, markSeen: true };
}

/**
 * At boot, before any route: a player who never played (they go straight to the warm-up, not the menu) gets the
 * current version remembered now, so their first menu visit after the warm-up never shows "what's new".
 */
export function rememberIfNewPlayer(store: Pick<WhatsNewStore, 'markSeen'>, onboarded: boolean, current: string) {
  if (!onboarded) store.markSeen(current);
}

export class WhatsNewStore {
  get seen(): unknown {
    return SafeStorage.read<unknown>(SEEN_KEY);
  }

  markSeen(version: string) {
    if (VERSION.test(version)) SafeStorage.write(SEEN_KEY, version);
  }
}
