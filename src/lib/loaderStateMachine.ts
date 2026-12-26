/**
 * Pure state machine for the intro LoadingScreen lifecycle.
 *
 * Intentionally free of `@/` path aliases and `gsap` imports so Node's native
 * test runner can import it directly.
 */

export const LOADER_WEIGHTS = {
  fonts: 0.3,
  assets: 0.15,
  portrait: 0.25,
  load: 0.3,
} as const;

export type LoaderSignal = keyof typeof LOADER_WEIGHTS;
export type LoaderPhase = 'idle' | 'counting' | 'holding-100' | 'exiting' | 'done';

export interface LoaderState {
  phase: LoaderPhase;
  signals: ReadonlySet<LoaderSignal>;
  target: number;
  signalled: boolean;
}

export type LoaderEvent =
  | { type: 'START' }
  | { type: 'REDUCED_MOTION' }
  | { type: 'SIGNAL_ARRIVED'; key: LoaderSignal }
  | { type: 'COUNTER_REACHED_100' }
  | { type: 'HOLD_COMPLETE' }
  | { type: 'EXIT_SIGNAL_DONE' }
  | { type: 'COMPLETE' }
  | { type: 'SKIP' };

export type LoaderEffect =
  | { type: 'startHoldDelay' }
  | { type: 'startExitTimeline' }
  | { type: 'killAll' }
  | { type: 'signalDone' }
  | { type: 'finish' };

export function createLoaderState(): LoaderState {
  return {
    phase: 'idle',
    signals: new Set<LoaderSignal>(),
    target: 0,
    signalled: false,
  };
}

export function reduceLoaderState(
  state: LoaderState,
  event: LoaderEvent,
): { state: LoaderState; effects: LoaderEffect[] } {
  if (state.phase === 'done') {
    return { state, effects: [] };
  }

  switch (event.type) {
    case 'START': {
      if (state.phase !== 'idle') return { state, effects: [] };
      return {
        state: { ...state, phase: 'counting' },
        effects: [],
      };
    }

    case 'REDUCED_MOTION': {
      if (state.phase !== 'idle') return { state, effects: [] };
      const effects: LoaderEffect[] = [];
      if (!state.signalled) effects.push({ type: 'signalDone' });
      effects.push({ type: 'finish' });
      return {
        state: { ...state, phase: 'done', signalled: true },
        effects,
      };
    }

    case 'SIGNAL_ARRIVED': {
      if (state.signals.has(event.key)) return { state, effects: [] };
      const nextSignals = new Set(state.signals);
      nextSignals.add(event.key);
      let nextTarget = 0;
      for (const key of nextSignals) {
        nextTarget += LOADER_WEIGHTS[key];
      }
      return {
        state: {
          ...state,
          signals: nextSignals,
          target: Math.min(1, Math.max(0, nextTarget)),
        },
        effects: [],
      };
    }

    case 'COUNTER_REACHED_100': {
      if (state.phase !== 'counting') return { state, effects: [] };
      return {
        state: { ...state, phase: 'holding-100' },
        effects: [{ type: 'startHoldDelay' }],
      };
    }

    case 'HOLD_COMPLETE': {
      if (state.phase !== 'holding-100') return { state, effects: [] };
      return {
        state: { ...state, phase: 'exiting' },
        effects: [{ type: 'startExitTimeline' }],
      };
    }

    case 'EXIT_SIGNAL_DONE': {
      if (state.phase !== 'exiting' || state.signalled) return { state, effects: [] };
      return {
        state: { ...state, signalled: true },
        effects: [{ type: 'signalDone' }],
      };
    }

    case 'COMPLETE': {
      if (state.phase !== 'exiting') return { state, effects: [] };
      const effects: LoaderEffect[] = [];
      if (!state.signalled) effects.push({ type: 'signalDone' });
      effects.push({ type: 'finish' });
      return {
        state: { ...state, phase: 'done', signalled: true },
        effects,
      };
    }

    case 'SKIP': {
      if (state.phase !== 'counting' && state.phase !== 'holding-100' && state.phase !== 'exiting') {
        return { state, effects: [] };
      }
      const effects: LoaderEffect[] = [{ type: 'killAll' }];
      if (!state.signalled) effects.push({ type: 'signalDone' });
      effects.push({ type: 'finish' });
      return {
        state: { ...state, phase: 'done', signalled: true },
        effects,
      };
    }
  }
}
