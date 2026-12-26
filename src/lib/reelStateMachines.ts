/**
 * Pure explicit state machines for ReelIndex, TicketDialog, and TicketFrame.
 *
 * Intentionally free of `@/` path aliases, `gsap`, `lenis`, and React imports so
 * `node --test --experimental-strip-types` can import and test this module directly.
 */

export interface ClosingTicketSnapshot<TVideo = unknown> {
  video: TVideo;
  index: number;
  total: number;
  stepDelta: number;
  seq: number;
}

export type TicketModalState<TVideo = unknown> =
  | { status: 'closed' }
  | { status: 'open'; slug: string | null; index: number; stepDelta: number; seq: number }
  | { status: 'closing'; ticket: ClosingTicketSnapshot<TVideo> };

export type TicketModalEvent<TVideo = unknown> =
  | { type: 'OPEN'; slug: string | null; index: number }
  | { type: 'SURPRISE'; slug: string | null; index: number }
  | { type: 'STEP'; nextIndex: number; delta: number; total: number }
  | { type: 'REQUEST_CLOSE'; videos: readonly TVideo[]; activeSlug: string | null }
  | { type: 'CLOSE_COMPLETE' }
  | { type: 'SYNC_CATEGORY'; activeSlug: string | null };

export const INITIAL_TICKET_MODAL_STATE: TicketModalState<never> = { status: 'closed' };

export function reduceTicketModalState<TVideo>(
  state: TicketModalState<TVideo>,
  event: TicketModalEvent<TVideo>,
): TicketModalState<TVideo> {
  switch (event.type) {
    case 'OPEN':
    case 'SURPRISE': {
      if (!Number.isInteger(event.index) || event.index < 0) return state;
      return {
        status: 'open',
        slug: event.slug,
        index: event.index,
        stepDelta: 0,
        seq: 0,
      };
    }

    case 'STEP': {
      if (
        state.status !== 'open' ||
        !Number.isInteger(event.total) ||
        event.total <= 0 ||
        !Number.isInteger(event.nextIndex) ||
        !Number.isFinite(event.delta)
      ) {
        return state;
      }
      const wrappedIndex = ((event.nextIndex % event.total) + event.total) % event.total;
      return {
        ...state,
        index: wrappedIndex,
        stepDelta: event.delta,
        seq: state.seq + 1,
      };
    }

    case 'REQUEST_CLOSE': {
      if (state.status !== 'open') return state;
      if (state.slug !== event.activeSlug) {
        return { status: 'closed' };
      }
      const currentVideo = event.videos[state.index];
      if (!currentVideo) {
        return { status: 'closed' };
      }
      return {
        status: 'closing',
        ticket: {
          video: currentVideo,
          index: state.index,
          total: event.videos.length,
          stepDelta: 0,
          seq: 0,
        },
      };
    }

    case 'CLOSE_COMPLETE': {
      if (state.status !== 'closing') return state;
      return { status: 'closed' };
    }

    case 'SYNC_CATEGORY': {
      if (state.status === 'open' && state.slug !== event.activeSlug) {
        return { status: 'closed' };
      }
      return state;
    }
  }
}

export type FilterTransitionState = 'idle' | 'exiting' | 'entering';

export type FilterTransitionEvent =
  | 'START_EXIT'
  | 'CANCEL_EXIT'
  | 'EXIT_DONE'
  | 'START_ENTER'
  | 'ENTER_DONE'
  | 'RESET';

export function reduceFilterTransition(
  state: FilterTransitionState,
  event: FilterTransitionEvent,
): FilterTransitionState {
  switch (event) {
    case 'START_EXIT':
      return 'exiting';
    case 'CANCEL_EXIT':
      return state === 'exiting' ? 'entering' : state;
    case 'EXIT_DONE':
      return state === 'exiting' ? 'idle' : state;
    case 'START_ENTER':
      return 'entering';
    case 'ENTER_DONE':
      return state === 'entering' ? 'idle' : state;
    case 'RESET':
      return 'idle';
  }
}

export const DRAG_ACTIVATE_PX = 8;
export const DRAG_VELOCITY_PROJECTION_MS = 180;
export const DRAG_SNAP_MAX_THRESHOLD_PX = 180;
export const DRAG_SNAP_STRIDE_RATIO = 0.18;
export const DRAG_LIMIT_MIN_PX = 200;
export const DRAG_LIMIT_STRIDE_RATIO = 1.4;

export type TrackDragState =
  | { kind: 'idle' }
  | {
      kind: 'armed';
      pointerId: number;
      startX: number;
      startY: number;
      startOffset: number;
      lastX: number;
      lastTime: number;
      velocity: number;
    }
  | {
      kind: 'dragging';
      pointerId: number;
      startX: number;
      startY: number;
      startOffset: number;
      lastX: number;
      lastTime: number;
      velocity: number;
    }
  | { kind: 'settling' };

export type TrackDragEvent =
  | {
      type: 'POINTER_DOWN';
      pointerId: number;
      x: number;
      y: number;
      offset: number;
      now: number;
    }
  | { type: 'POINTER_MOVE'; pointerId: number; x: number; y: number; now: number }
  | { type: 'POINTER_RELEASE'; pointerId: number; willSettle: boolean }
  | { type: 'SETTLE_COMPLETE' }
  | { type: 'RESET' };

export const INITIAL_TRACK_DRAG_STATE: TrackDragState = { kind: 'idle' };

export function reduceTrackDragState(
  state: TrackDragState,
  event: TrackDragEvent,
): TrackDragState {
  switch (event.type) {
    case 'POINTER_DOWN': {
      if (state.kind !== 'idle' && state.kind !== 'settling') return state;
      if (
        !Number.isFinite(event.pointerId) ||
        !Number.isFinite(event.x) ||
        !Number.isFinite(event.y) ||
        !Number.isFinite(event.offset) ||
        !Number.isFinite(event.now)
      ) {
        return state;
      }
      return {
        kind: 'armed',
        pointerId: event.pointerId,
        startX: event.x,
        startY: event.y,
        startOffset: event.offset,
        lastX: event.x,
        lastTime: event.now,
        velocity: 0,
      };
    }

    case 'POINTER_MOVE': {
      if (state.kind !== 'armed' && state.kind !== 'dragging') return state;
      if (
        !Number.isFinite(event.pointerId) ||
        !Number.isFinite(event.x) ||
        !Number.isFinite(event.y) ||
        !Number.isFinite(event.now)
      ) {
        return state;
      }
      if (state.pointerId !== event.pointerId) return state;

      if (state.kind === 'armed') {
        const dx = event.x - state.startX;
        const dy = event.y - state.startY;
        if (Math.abs(dx) < DRAG_ACTIVATE_PX || Math.abs(dx) <= Math.abs(dy)) {
          return state;
        }
        const dt = Math.max(1, event.now - state.lastTime);
        return {
          kind: 'dragging',
          pointerId: state.pointerId,
          startX: state.startX,
          startY: state.startY,
          startOffset: state.startOffset,
          lastX: event.x,
          lastTime: event.now,
          velocity: (event.x - state.lastX) / dt,
        };
      }

      const dt = Math.max(1, event.now - state.lastTime);
      return {
        ...state,
        lastX: event.x,
        lastTime: event.now,
        velocity: (event.x - state.lastX) / dt,
      };
    }

    case 'POINTER_RELEASE': {
      if (state.kind !== 'armed' && state.kind !== 'dragging') return state;
      if (!Number.isFinite(event.pointerId) || state.pointerId !== event.pointerId) return state;
      if (state.kind === 'armed') return { kind: 'idle' };
      return event.willSettle ? { kind: 'settling' } : { kind: 'idle' };
    }

    case 'SETTLE_COMPLETE': {
      return state.kind === 'settling' ? { kind: 'idle' } : state;
    }

    case 'RESET': {
      return state.kind === 'idle' ? state : { kind: 'idle' };
    }
  }
}

export function clampTrackOffset(startOffset: number, dx: number, stride: number): number {
  if (
    !Number.isFinite(startOffset) ||
    !Number.isFinite(dx) ||
    !Number.isFinite(stride) ||
    stride <= 0
  ) {
    return 0;
  }
  const limit = Math.max(DRAG_LIMIT_MIN_PX, stride * DRAG_LIMIT_STRIDE_RATIO);
  return Math.max(-limit, Math.min(limit, startOffset + dx));
}

export function computeTrackSnapDelta(
  trackX: number,
  velocity: number,
  stride: number,
): -1 | 0 | 1 {
  if (
    !Number.isFinite(trackX) ||
    !Number.isFinite(velocity) ||
    !Number.isFinite(stride) ||
    stride <= 0
  ) {
    return 0;
  }
  const projected = trackX + velocity * DRAG_VELOCITY_PROJECTION_MS;
  const threshold = Math.min(DRAG_SNAP_MAX_THRESHOLD_PX, stride * DRAG_SNAP_STRIDE_RATIO);
  if (projected <= -threshold) return 1;
  if (projected >= threshold) return -1;
  return 0;
}

export interface ThumbFallbackState {
  key: string;
  index: number;
  exhausted: boolean;
}

export type ThumbFallbackEvent =
  | { type: 'FAIL'; key: string; candidateCount: number }
  | { type: 'RECOVER'; key: string }
  | { type: 'RESET'; key: string };

export function createThumbFallbackState(key: string): ThumbFallbackState {
  return { key, index: 0, exhausted: false };
}

export function reduceThumbFallback(
  state: ThumbFallbackState,
  event: ThumbFallbackEvent,
): ThumbFallbackState {
  switch (event.type) {
    case 'RESET': {
      if (state.key === event.key && state.index === 0 && !state.exhausted) return state;
      return createThumbFallbackState(event.key);
    }

    case 'RECOVER': {
      if (state.key !== event.key) {
        return createThumbFallbackState(event.key);
      }
      if (!state.exhausted) return state;
      return { ...state, exhausted: false };
    }

    case 'FAIL': {
      const base = state.key === event.key ? state : createThumbFallbackState(event.key);
      if (!Number.isInteger(event.candidateCount) || event.candidateCount <= 0) {
        return base.exhausted && base.index === 0
          ? base
          : { key: event.key, index: 0, exhausted: true };
      }
      if (base.exhausted) return base;
      const nextIndex = base.index + 1;
      if (nextIndex >= event.candidateCount) {
        return { key: event.key, index: base.index, exhausted: true };
      }
      return { key: event.key, index: nextIndex, exhausted: false };
    }
  }
}
