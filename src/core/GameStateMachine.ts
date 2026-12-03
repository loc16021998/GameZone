/**
 * Explicit, typed finite-state machine for the whole game.
 *
 *   menu ──▶ level_select ──▶ playing ──▶ fail_excuse ──▶ playing (retry)
 *     │                          ▲  │                   └─▶ level_select / menu
 *     ├──────────────────────────┘  └──▶ win ──▶ playing (next) / level_select / menu
 *     └──▶ excuse_dex ──▶ menu
 *
 * Illegal transitions are refused (and logged), which keeps UI bugs such as
 * "double tap on Retry starts two levels" from corrupting the flow.
 */
import type { FailReason } from '../levels/types';

/**
 * normal = a level from the registry · hook = first-launch warm-up · daily = today's challenge
 * challenge = a friend's challenge code (limited tries, never touches progress)
 */
export type PlayMode = 'normal' | 'hook' | 'daily' | 'challenge' | 'bonus';

export type GameState = 'menu' | 'level_select' | 'playing' | 'fail_excuse' | 'win' | 'excuse_dex' | 'locker';

/** Data passed when entering each state. */
export interface StatePayloads {
  menu: void;
  level_select: void;
  /** relayout = rebuilt because the viewport changed: not a new attempt */
  playing: { index: number; quick?: boolean; relayout?: boolean; mode?: PlayMode };
  /** nearHook: progress 0..1 when the loss deserves the "so close!" retry hook, else null */
  fail_excuse: { reason: FailReason; near: boolean; fails: number; nearHook: number | null };
  win: { time: number; newBest: boolean; daily?: { streak: number; firstToday: boolean; newBadge: number | null } };
  excuse_dex: void;
  /** the cosmetics locker / hall of shame (which tab to open) */
  locker: { tab: 'locker' | 'hall' } | void;
}

export interface StateHandler<S extends GameState> {
  enter?(payload: StatePayloads[S], from: GameState | null): void;
  exit?(to: GameState): void;
  /** realDt = wall-clock seconds, dt = slow-mo scaled seconds. */
  update?(realDt: number, dt: number): void;
}

export type StateHandlers = { [S in GameState]: StateHandler<S> };

const TRANSITIONS: Record<GameState, readonly GameState[]> = {
  menu: ['level_select', 'playing', 'excuse_dex', 'locker'],
  excuse_dex: ['menu', 'level_select'],
  locker: ['menu', 'level_select'],
  level_select: ['menu', 'playing', 'excuse_dex', 'locker'],
  // playing → playing = instant restart (e.g. after a screen resize)
  playing: ['playing', 'fail_excuse', 'win', 'level_select', 'menu'],
  fail_excuse: ['playing', 'level_select', 'menu'],
  win: ['playing', 'level_select', 'menu'],
};

export class GameStateMachine {
  private current: GameState | null = null;

  constructor(private handlers: StateHandlers) {}

  get state(): GameState | null {
    return this.current;
  }

  can(to: GameState): boolean {
    return this.current === null || TRANSITIONS[this.current].includes(to);
  }

  go<S extends GameState>(to: S, ...payload: StatePayloads[S] extends void ? [] : [StatePayloads[S]]): boolean {
    if (!this.can(to)) {
      console.warn(`[FSM] refused ${this.current} → ${to}`);
      return false;
    }
    const from = this.current;
    if (from) this.handlers[from].exit?.(to);
    this.current = to;
    (this.handlers[to] as StateHandler<S>).enter?.(payload[0] as StatePayloads[S], from);
    return true;
  }

  update(realDt: number, dt: number) {
    if (this.current) this.handlers[this.current].update?.(realDt, dt);
  }
}
