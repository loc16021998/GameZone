/**
 * Friend-challenge lines: the 4 context groups, safe interpolation, no back-to-back repeats, and the controller
 * picking beat_challenger vs both_failed_tie.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SafeStorage } from '../src/core/SafeStorage';
import { CHALLENGE_GROUPS, CHALLENGE_LINES, type ChallengeLineGroup, type LineVariant } from '../src/data/challengeLines';
import { setLang, type Lang } from '../src/i18n';
import { challengeMessage } from '../src/systems/Challenge';
import { canRender, LineRotator, pickLine, placeholders, renderLine } from '../src/systems/ChallengeLines';
import { FriendChallengeController } from '../src/systems/FriendChallengeController';
import { ChallengeCard } from '../src/ui/ChallengeCard';

const LEFTOVER = /\{\w*\}/;
const FULL = { fails: 9, target: 5, diff: 3, mine: 6, lvl: 'Bưng Phở Cho Ông', n: 3, game: 'Bình Tĩnh Nào, Cậu Bé!', who: '🔮 Báo Thủ Hệ Tâm Linh' };
const KNOWN = new Set(Object.keys(FULL));

beforeEach(() => {
  setLang('vi');
  localStorage.clear();
  SafeStorage.clearMemory('binh-tinh-nao/');
});

/** a memory that never persists (fresh per test) */
const mem = () => new LineRotator(false);
const ctl = (lang: Lang = 'vi', o: { rng?: () => number } = {}) => new FriendChallengeController({ lang: () => lang, memory: mem(), ...o });

// ====================================================================== the bank
describe('the line bank', () => {
  it('has the 4 groups in VI and EN, each with lines, and only known placeholders', () => {
    expect(CHALLENGE_GROUPS).toEqual(['send_challenge', 'receive_challenge_hook', 'beat_challenger', 'both_failed_tie']);
    for (const lang of ['vi', 'en'] as const) {
      for (const g of CHALLENGE_GROUPS) {
        const bank = CHALLENGE_LINES[lang][g];
        expect(bank.main.length, `${lang}/${g}`).toBeGreaterThan(0);
        for (const [variant, lines] of Object.entries(bank)) {
          for (const l of lines ?? []) {
            for (const p of placeholders(l)) expect(KNOWN.has(p), `${lang}/${g}/${variant}: {${p}}`).toBe(true);
            expect(renderLine(l, FULL)).not.toMatch(LEFTOVER);
            expect(l.length, l).toBeLessThanOrEqual(130); // fits the card / a chat preview
          }
        }
      }
      // the same variants exist in both languages
      for (const g of CHALLENGE_GROUPS) expect(Object.keys(CHALLENGE_LINES.en[g]).sort()).toEqual(Object.keys(CHALLENGE_LINES.vi[g]).sort());
    }
  });
});

describe('punctuation with the real game title ("Bình Tĩnh Nào, Cậu Bé!" ends with "!")', () => {
  it('no line of any group ever renders "!." or "?." (it used to say "…Cậu Bé!.")', () => {
    for (const lang of ['vi', 'en'] as const) {
      const game = lang === 'vi' ? 'Bình Tĩnh Nào, Cậu Bé!' : 'Calm Down, Kid!';
      for (const g of CHALLENGE_GROUPS)
        for (const lines of Object.values(CHALLENGE_LINES[lang][g]))
          for (const l of lines ?? []) {
            const out = renderLine(l, { ...FULL, game, lvl: 'Bấm Đi Nào!' });
            expect(out, `${lang}/${g}: ${out}`).not.toMatch(/[!?]\.(?!\.)/);
          }
    }
    expect(renderLine('⚔️ Thua 6 lần trong {game}. Cậu dám không?', { game: 'Bình Tĩnh Nào, Cậu Bé!' })).toBe('⚔️ Thua 6 lần trong Bình Tĩnh Nào, Cậu Bé! Cậu dám không?');
    expect(renderLine('Chờ chút...', {})).toBe('Chờ chút...'); // a real ellipsis is untouched
  });
});

// ====================================================================== interpolation
describe('renderLine: safe interpolation', () => {
  it('fills {fails} {target} {diff} as non-negative whole numbers', () => {
    expect(renderLine('{fails}/{target}/{diff}', { fails: 9, target: 5, diff: 3 })).toBe('9/5/3');
    expect(renderLine('{fails}/{target}/{diff}', { fails: -4, target: 2.9, diff: NaN })).toBe('0/2/');
    expect(renderLine('{fails} lần', { fails: '7' })).toBe('7 lần');
    expect(renderLine('{fails} lần', { fails: Infinity })).toBe('lần');
  });
  it('a missing value never shows as "{…}": the placeholder (and an emptied bracket / quote) is removed', () => {
    expect(renderLine('Thua {fails} lần ({lvl}).', {})).toBe('Thua lần.');
    expect(renderLine('Giỏi hơn {who}: hay!', { who: '   ' })).toBe('Giỏi hơn: hay!');
    expect(renderLine('Màn "{lvl}" khó', { lvl: null })).toBe('Màn khó');
  });
  it('canRender: every placeholder has a value (0 counts, empty / NaN do not)', () => {
    expect(canRender('{fails} {target}', { fails: 0, target: 1 })).toBe(true);
    expect(canRender('{fails} {who}', { fails: 3, who: '' })).toBe(false);
    expect(canRender('{diff}', { diff: NaN })).toBe(false);
  });
  it('pickLine prefers templates it can fully render; with none, it renders the first one cleanly', () => {
    const pool = ['Hơn {who} {diff} lần', 'Ít hơn {diff} lần thua'];
    for (let r = 0; r < 1; r += 0.1) expect(pickLine(pool, { diff: 2 }, { rng: () => r }).text).toBe('Ít hơn 2 lần thua');
    expect(pickLine(['Hơn {who}!'], {}).text).toBe('Hơn!');
    expect(pickLine([], {})).toEqual({ text: '', index: -1 });
  });
});

// ====================================================================== rotation
describe('no back-to-back repeats; deterministic when forced', () => {
  it('re-sending / rerolling never shows the same line twice in a row (200 draws, random rng)', () => {
    const c = ctl();
    for (const g of ['send', 'hook'] as const) {
      let prev = '';
      for (let i = 0; i < 200; i++) {
        const line = g === 'send' ? c.sendLine({ lvl: 'X', n: 1, fails: 4, target: 2, game: 'G' }) : c.receiveHook({ fails: 4, target: 2 });
        expect(line).not.toBe(prev);
        prev = line;
      }
    }
  });
  it('a 1-line pool can only repeat (and does not break)', () => {
    const c = ctl();
    const a = c.settle({ won: true, receiverFails: 0, challengerFails: 0, attempts: 1, target: 1 });
    const b = c.settle({ won: true, receiverFails: 0, challengerFails: 0, attempts: 1, target: 1 });
    expect(a.line).toBe(b.line);
    expect(a.variant).toBe('zero');
  });
  it('rng / index make it deterministic; index wraps', () => {
    const v = { lvl: 'X', n: 2, fails: 3, target: 2, game: 'G' };
    expect(ctl('vi').sendLine(v, { index: 1 })).toBe(ctl('vi').sendLine(v, { index: 1 }));
    expect(ctl('vi').sendLine(v, { index: 1 + CHALLENGE_LINES.vi.send_challenge.main.length })).toBe(ctl('vi').sendLine(v, { index: 1 }));
    expect(ctl('vi', { rng: () => 0.99 }).receiveHook({ fails: 3, target: 2 })).toBe(ctl('vi', { rng: () => 0.99 }).receiveHook({ fails: 3, target: 2 }));
    expect(ctl('vi').sendLine(v, { index: -1 })).toBe(ctl('vi').sendLine(v, { index: CHALLENGE_LINES.vi.send_challenge.main.length - 1 }));
  });
  it('the last line is remembered across reloads (localStorage); damaged memory is ignored', () => {
    const v = { fails: 3, target: 2 };
    const a = FriendChallengeController.withStorage(() => 'vi');
    const first = a.receiveHook(v, { rng: () => 0 });
    // a fresh controller (= next app launch) with an rng that would pick the same line: it moves on
    const b = FriendChallengeController.withStorage(() => 'vi');
    expect(b.receiveHook(v, { rng: () => 0 })).not.toBe(first);
    for (const bad of ['{', '[]', JSON.stringify({ 'vi:x:main': -1, y: 'z', z: 1e9 })]) {
      localStorage.setItem('binh-tinh-nao/lines/v1', bad);
      SafeStorage.clearMemory('binh-tinh-nao/');
      expect(() => FriendChallengeController.withStorage(() => 'vi').receiveHook(v)).not.toThrow();
    }
  });
});

// ====================================================================== the controller
describe('FriendChallengeController: which group / variant', () => {
  const S = (won: boolean, mine: number, theirs: number, attempts: number, target: number) =>
    ctl('vi', { rng: () => 0 }).settle({ won, receiverFails: mine, challengerFails: theirs, attempts, target, who: '🔮 Báo Thủ Hệ Tâm Linh' });

  it('send_challenge / receive_challenge_hook: main when the challenger failed, zero when flawless', () => {
    const c = ctl('vi', { rng: () => 0 });
    expect(CHALLENGE_LINES.vi.send_challenge.main.map((t) => renderLine(t, { ...FULL, fails: 9 }))).toContain(c.sendLine({ lvl: FULL.lvl, n: 3, fails: 9, target: 5, game: FULL.game }));
    expect(c.sendLine({ lvl: 'A', n: 1, fails: 0, target: 1, game: 'G' })).toMatch(/lần đầu|Một phát/);
    expect(c.receiveHook({ fails: 9, target: 5 })).not.toMatch(LEFTOVER);
    expect(CHALLENGE_LINES.vi.receive_challenge_hook.zero).toContain(c.receiveHook({ fails: 0, target: 1 }));
  });

  it('fewer fails than the challenger → beat_challenger with {diff} = theirs − mine', () => {
    const r = S(true, 2, 9, 3, 5);
    expect(r).toMatchObject({ outcome: 'outplayed', group: 'beat_challenger', variant: 'main', diff: 7 });
    expect(r.line).toContain('7');
    expect(r.line).not.toMatch(LEFTOVER);
    expect(S(true, 0, 0, 1, 1)).toMatchObject({ group: 'beat_challenger', variant: 'zero', diff: 0 });
  });

  it('as many / more fails, or out of tries → both_failed_tie (main / zero / out)', () => {
    expect(S(true, 12, 9, 13, 5)).toMatchObject({ outcome: 'same_club', group: 'both_failed_tie', variant: 'main', diff: 3 });
    expect(S(true, 9, 9, 10, 5)).toMatchObject({ group: 'both_failed_tie', variant: 'zero', diff: 0 });
    expect(S(false, 9, 9, 9, 99)).toMatchObject({ group: 'both_failed_tie', variant: 'zero' });
    const out = S(false, 5, 9, 5, 5);
    expect(out).toMatchObject({ group: 'both_failed_tie', variant: 'out', diff: 0 });
    expect(out.line).toContain('5');
    expect(S(false, 1, 0, 1, 1)).toMatchObject({ group: 'both_failed_tie', variant: 'main', diff: 1 });
  });

  it('still trying → no verdict, no line', () => {
    expect(S(false, 2, 9, 2, 5)).toEqual({ outcome: 'pending', group: null, variant: null, diff: 0, line: null });
  });

  it('garbage numbers never leak into the text (NaN / negative / fractional)', () => {
    for (const [mine, theirs] of [[NaN, 9], [-3, 9], [2.7, 9.9], [9, -1]] as const) {
      const r = ctl('en', { rng: () => 0.5 }).settle({ won: true, receiverFails: mine, challengerFails: theirs, attempts: 3, target: 5 });
      expect(r.line ?? '').not.toMatch(/NaN|-\d|\d\.\d|\{/);
    }
  });

  it('every group × variant × language renders without placeholders for typical values', () => {
    for (const lang of ['vi', 'en'] as const) {
      for (const g of CHALLENGE_GROUPS as readonly ChallengeLineGroup[]) {
        for (const v of ['main', 'zero', 'out'] as LineVariant[]) {
          for (let i = 0; i < 6; i++) expect(ctl(lang).line(g, v, FULL, { index: i })).not.toMatch(LEFTOVER);
        }
      }
    }
  });
});

// ====================================================================== in the UI / message
describe('wired into the message and the card', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });
  it('the sent message starts with the given send_challenge line', () => {
    const line = ctl('vi').sendLine({ lvl: 'Thả Diều', n: 6, fails: 4, target: 2, game: 'G' }, { index: 2 });
    const m = challengeMessage({ lvl: 6, fails: 4, target: 2 }, 'Thả Diều', 6, { line, link: 'https://x.example/?c=1' });
    expect(m.text.split('\n')[0]).toBe(line);
    expect(m.text).toContain('Mã thách đấu: BT-6-4-2-');
  });
  it('🔄 on the dare card swaps the hook for another line (never the same twice in a row)', () => {
    let clock = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => clock);
    const layer = document.body.appendChild(document.createElement('div'));
    const c = ctl('vi');
    const card = new ChallengeCard(layer);
    const p = { lvl: 3, fails: 9, target: 5 };
    card.showIntro(p, 3, 'Bưng Phở Cho Ông', null, { from: null, excuse: null, taunt: c.receiveHook(p), reroll: () => c.receiveHook(p) }, () => {});
    const taunt = () => layer.querySelector('.ch-taunt')!.textContent;
    const btn = layer.querySelector('.ch-reroll')!;
    expect(btn.getAttribute('aria-label')).toBe('Đổi câu khác');
    clock += 200;
    const seen = [taunt()];
    for (let i = 0; i < 8; i++) {
      const o = { bubbles: true, pointerId: 1, clientX: 0, clientY: 0, button: 0 };
      btn.dispatchEvent(new PointerEvent('pointerdown', o));
      btn.dispatchEvent(new PointerEvent('pointerup', o));
      expect(taunt()).not.toBe(seen.at(-1));
      expect(taunt()).not.toMatch(LEFTOVER);
      seen.push(taunt());
    }
    card.close();
  });
});
