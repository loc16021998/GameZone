/**
 * Version + release notes stay in sync, and "Có gì mới" shows once per version, only to returning players.
 */
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { SafeStorage } from '../src/core/SafeStorage';
import { RELEASE_NOTES } from '../src/data/releaseNotes';
import { decideWhatsNew, rememberIfNewPlayer, SEEN_KEY, WhatsNewStore } from '../src/systems/WhatsNew';
import { toast } from '../src/ui/ReportCard';

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as { version: string; packages: Record<string, { version?: string }> };
const changelog = readFileSync('CHANGELOG.md', 'utf8');

describe('version + notes are in sync', () => {
  it('package.json, package-lock.json, the newest in-game note and CHANGELOG.md all name the same version', () => {
    expect(lock.version).toBe(pkg.version);
    expect(lock.packages[''].version).toBe(pkg.version);
    expect(RELEASE_NOTES[0].version).toBe(pkg.version);
    expect(changelog).toContain(`## [${pkg.version}]`);
    // the changelog's newest entry is the current version
    expect(/## \[(\d+\.\d+\.\d+)\]/.exec(changelog)?.[1]).toBe(pkg.version);
  });
  it('every note: a unique semver, newest first, a title + 2 lines per language, each short enough for one phone line', () => {
    const versions = RELEASE_NOTES.map((n) => n.version);
    expect(new Set(versions).size).toBe(versions.length);
    const num = (v: string) => v.split('.').map(Number).reduce((a, b) => a * 1000 + b, 0);
    expect([...versions].sort((a, b) => num(b) - num(a))).toEqual(versions);
    for (const n of RELEASE_NOTES) {
      expect(n.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(changelog, n.version).toContain(`## [${n.version}]`);
      for (const l of ['vi', 'en'] as const) {
        expect(n.text[l]).toHaveLength(3);
        for (const line of n.text[l]) expect([...line].length, `${n.version} ${l}: ${line}`).toBeLessThanOrEqual(46);
      }
    }
  });
});

describe('decideWhatsNew', () => {
  const cur = RELEASE_NOTES[0].version;
  it('a returning player on an older version → shown once, then remembered', () => {
    expect(decideWhatsNew({ current: cur, seen: '1.0.0', onboarded: true })).toEqual({ show: true, note: RELEASE_NOTES[0], markSeen: true });
    expect(decideWhatsNew({ current: cur, seen: cur, onboarded: true })).toEqual({ show: false, note: null, markSeen: false });
  });
  it('a player from before this feature (nothing stored, but has played) → shown', () => {
    expect(decideWhatsNew({ current: cur, seen: null, onboarded: true }).show).toBe(true);
  });
  it('a brand-new player → never shown, the version is just remembered', () => {
    expect(decideWhatsNew({ current: cur, seen: null, onboarded: false })).toEqual({ show: false, note: null, markSeen: true });
  });
  it('garbage in storage never crashes and counts as "not seen"', () => {
    for (const g of [42, {}, [], 'v1', '1.2', '<script>', true]) expect(decideWhatsNew({ current: cur, seen: g, onboarded: true }).show, String(g)).toBe(true);
  });
  it('a version without notes (e.g. a silent patch) shows nothing but is remembered', () => {
    expect(decideWhatsNew({ current: '9.9.9', seen: '1.0.0', onboarded: true })).toEqual({ show: false, note: null, markSeen: true });
  });
});

describe('WhatsNewStore + toast', () => {
  beforeEach(() => {
    localStorage.clear();
    SafeStorage.clearMemory('binh-tinh-nao/');
  });
  it('remembers only real versions', () => {
    const s = new WhatsNewStore();
    expect(s.seen).toBeNull();
    s.markSeen('1.2.0');
    expect(new WhatsNewStore().seen).toBe('1.2.0');
    s.markSeen('not a version');
    expect(new WhatsNewStore().seen).toBe('1.2.0');
    localStorage.setItem(SEEN_KEY, '{broken');
    expect(() => new WhatsNewStore().seen).not.toThrow();
  });
  it('the toast takes the "whats-new" class and the 3 lines', () => {
    const layer = document.createElement('div');
    toast(layer, RELEASE_NOTES[0].text.vi.join('\n'), 5200, 'whats-new');
    const t = layer.querySelector('.toast.whats-new')!;
    expect(t.textContent).toBe(RELEASE_NOTES[0].text.vi.join('\n'));
    toast(layer, 'plain');
    expect(layer.querySelectorAll('.toast:not(.whats-new)')).toHaveLength(1);
  });
});

describe('a brand-new player never gets "what\'s new" (warm-up first, then the menu)', () => {
  beforeEach(() => {
    localStorage.clear();
    SafeStorage.clearMemory('binh-tinh-nao/');
  });
  it('boot (not onboarded) remembers the version → after the warm-up, the first menu shows nothing', () => {
    const cur = RELEASE_NOTES[0].version;
    const store = new WhatsNewStore();
    rememberIfNewPlayer(store, false, cur); // boot, before the warm-up
    // … the warm-up is won: onboarded = true, then the first menu
    expect(decideWhatsNew({ current: cur, seen: store.seen, onboarded: true }).show).toBe(false);
  });
  it('a returning player at boot is left alone (their old version stays, so the menu can show the notes)', () => {
    const store = new WhatsNewStore();
    store.markSeen('1.0.0');
    rememberIfNewPlayer(store, true, RELEASE_NOTES[0].version);
    expect(store.seen).toBe('1.0.0');
    expect(decideWhatsNew({ current: RELEASE_NOTES[0].version, seen: store.seen, onboarded: true }).show).toBe(true);
  });
});
