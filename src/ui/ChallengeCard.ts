/**
 * Friend challenge modals over the title screen:
 *   intro  "Thẻ Lời Khiêu Chiến": level, "a friend failed it 12 times", the challenger's Báo Thủ title + excuse (from
 *          the link), a teasing line, the goal → [⚔️ NHẬN KÈO NGAY] in the thumb zone
 *   entry  type / paste a code: a bare code (BT-6-12-5-K3, dashes and case optional), a link, or the whole chat message
 */
import { fmt, ui } from '../i18n';
import type { ChallengeSpec } from '../systems/Challenge';
import { el, onPress, onTap, tree } from './dom';

export interface ChallengeIntroExtras {
  /** "🔮 Báo Thủ Hệ Tâm Linh" of the challenger (from the link), null = none */
  from: string | null;
  /** the challenger's excuse, already in the player's language */
  excuse: string | null;
  /** a teasing line for the receiver (receive_challenge_hook) */
  taunt: string;
  /** 🔄: another line (never the same one twice in a row); null = no button */
  reroll?: (() => string) | null;
}

export class ChallengeCard {
  private root: HTMLElement | null = null;
  private offs: (() => void)[] = [];

  constructor(private layer: HTMLElement) {}

  get open() {
    return !!this.root;
  }

  showIntro(spec: ChallengeSpec, levelNo: number, levelTitle: string, resume: { attempts: number } | null, x: ChallengeIntroExtras, onAccept: () => void) {
    this.close();
    const u = ui();
    const accept = el('button', 'btn-retry hot', u.chAccept);
    const close = el('button', 'btn-link', u.close);
    const taunt = el('p', 'ch-taunt', x.taunt);
    const rerollBtn = el('button', 'ch-reroll', '🔄');
    rerollBtn.setAttribute('aria-label', u.chReroll);
    this.root = tree(
      el('div', 'overlay daily-card challenge-card'),
      tree(
        el('div', 'card'),
        el('div', 'kicker', u.chKicker),
        el('small', 'ch-level', fmt(u.level, { n: levelNo })),
        el('h2', '', levelTitle),
        el('p', 'ch-intro', spec.fails > 0 ? fmt(u.chIntro, { f: spec.fails }) : u.chIntroZero),
        x.from ? el('small', 'ch-from', fmt(u.chFrom, { t: x.from })) : null,
        x.excuse ? tree(el('div', 'ch-excuse'), el('small', '', u.chTheirExcuse), el('p', '', `“${x.excuse}”`)) : null,
        x.reroll ? tree(el('div', 'ch-taunt-row'), taunt, rerollBtn) : taunt,
        el('div', 'ch-goal', fmt(u.chGoal, { t: spec.target })),
        resume ? el('p', 'dc-done', fmt(u.chResume, { a: resume.attempts, t: spec.target })) : null,
        el('p', 'dc-nomercy', u.chRules),
      ),
      accept,
      close,
    );
    this.layer.appendChild(this.root);
    this.offs.push(
      onPress(accept, () => {
        this.close();
        onAccept();
      }, 200),
      onTap(close, () => this.close(), 150),
    );
    const reroll = x.reroll;
    if (reroll) this.offs.push(onTap(rerollBtn, () => (taunt.textContent = reroll()), 150));
  }

  /** `submit` returns an error message, or null when the code was accepted. */
  showEntry(submit: (code: string) => string | null) {
    this.close();
    const u = ui();
    const input = el('input', 'ch-input allow-native');
    // long enough for a whole pasted chat message (the code / link is found inside it)
    Object.assign(input, { type: 'text', placeholder: u.chPlaceholder, autocomplete: 'off', spellcheck: false, maxLength: 600 });
    input.setAttribute('autocapitalize', 'characters');
    input.setAttribute('enterkeyhint', 'go');
    const err = el('p', 'ch-error');
    const go = el('button', 'btn-retry hot', u.chGo);
    const close = el('button', 'btn-link', u.close);
    this.root = tree(
      el('div', 'overlay daily-card challenge-card'),
      tree(el('div', 'card'), el('div', 'kicker', u.chEnter), input, err),
      go,
      close,
    );
    this.layer.appendChild(this.root);
    const run = () => {
      const msg = submit(input.value);
      if (msg) {
        err.textContent = msg;
        input.classList.remove('shake');
        void input.offsetWidth;
        input.classList.add('shake');
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Enter') run();
    };
    // the stage swallows pointer events for gameplay: let the field take focus + the keyboard
    const stop = (e: PointerEvent) => e.stopPropagation();
    input.addEventListener('keydown', key);
    input.addEventListener('pointerdown', stop);
    this.offs.push(
      () => input.removeEventListener('keydown', key),
      () => input.removeEventListener('pointerdown', stop),
      onTap(go, run, 150),
      onTap(close, () => this.close(), 150),
    );
    setTimeout(() => input.focus({ preventScroll: true }), 50);
  }

  close() {
    for (const f of this.offs) f();
    this.offs = [];
    this.root?.remove();
    this.root = null;
  }
}
