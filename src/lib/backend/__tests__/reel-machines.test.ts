import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  INITIAL_TICKET_MODAL_STATE,
  INITIAL_TRACK_DRAG_STATE,
  clampTrackOffset,
  computeTrackSnapDelta,
  createThumbFallbackState,
  reduceFilterTransition,
  reduceThumbFallback,
  reduceTicketModalState,
  reduceTrackDragState,
  type TicketModalState,
} from '../../reelStateMachines.ts';

interface DummyVideo {
  id: string;
  title: string;
}

const VIDEOS: DummyVideo[] = [
  { id: 'v1', title: 'Helvetica' },
  { id: 'v2', title: 'Objectified' },
  { id: 'v3', title: 'Urbanized' },
];

describe('TicketModalState', () => {
  it('opens, steps with wrap-around, and increments seq', () => {
    let state: TicketModalState<DummyVideo> = INITIAL_TICKET_MODAL_STATE;
    state = reduceTicketModalState(state, { type: 'OPEN', slug: null, index: 0 });
    assert.deepEqual(state, { status: 'open', slug: null, index: 0, stepDelta: 0, seq: 0 });

    state = reduceTicketModalState(state, { type: 'STEP', nextIndex: -1, delta: -1, total: 3 });
    assert.deepEqual(state, { status: 'open', slug: null, index: 2, stepDelta: -1, seq: 1 });

    state = reduceTicketModalState(state, { type: 'STEP', nextIndex: 3, delta: 1, total: 3 });
    assert.deepEqual(state, { status: 'open', slug: null, index: 0, stepDelta: 1, seq: 2 });
  });

  it('transitions open -> closing -> closed and ignores stale CLOSE_COMPLETE after rapid reopen', () => {
    const opened = reduceTicketModalState<DummyVideo>(INITIAL_TICKET_MODAL_STATE, {
      type: 'OPEN',
      slug: 'design',
      index: 1,
    });
    const closing = reduceTicketModalState(opened, {
      type: 'REQUEST_CLOSE',
      videos: VIDEOS,
      activeSlug: 'design',
    });
    assert.equal(closing.status, 'closing');
    if (closing.status === 'closing') {
      assert.equal(closing.ticket.video.id, 'v2');
      assert.equal(closing.ticket.index, 1);
      assert.equal(closing.ticket.total, 3);
    }

    // Reopen before the 260ms exit timer completes
    const reopened = reduceTicketModalState(closing, {
      type: 'SURPRISE',
      slug: 'design',
      index: 2,
    });
    assert.deepEqual(reopened, { status: 'open', slug: 'design', index: 2, stepDelta: 0, seq: 0 });

    // Stale CLOSE_COMPLETE must NOT close the newly opened ticket
    const afterStaleTimer = reduceTicketModalState(reopened, { type: 'CLOSE_COMPLETE' });
    assert.deepEqual(afterStaleTimer, reopened);

    // Normal close cycle completes cleanly
    const closingAgain = reduceTicketModalState(afterStaleTimer, {
      type: 'REQUEST_CLOSE',
      videos: VIDEOS,
      activeSlug: 'design',
    });
    const closed = reduceTicketModalState(closingAgain, { type: 'CLOSE_COMPLETE' });
    assert.deepEqual(closed, { status: 'closed' });
  });

  it('syncs category changes by closing mismatched open tickets and keeping matching ones', () => {
    const openDesign = reduceTicketModalState<DummyVideo>(INITIAL_TICKET_MODAL_STATE, {
      type: 'OPEN',
      slug: 'design',
      index: 0,
    });

    assert.deepEqual(
      reduceTicketModalState(openDesign, { type: 'SYNC_CATEGORY', activeSlug: 'design' }),
      openDesign,
    );

    assert.deepEqual(
      reduceTicketModalState(openDesign, { type: 'SYNC_CATEGORY', activeSlug: 'music' }),
      { status: 'closed' },
    );

    // REQUEST_CLOSE when slug already drifted closes immediately without snapshot
    assert.deepEqual(
      reduceTicketModalState(openDesign, {
        type: 'REQUEST_CLOSE',
        videos: VIDEOS,
        activeSlug: 'music',
      }),
      { status: 'closed' },
    );
  });

  it('ignores non-integer or non-finite indices in OPEN, SURPRISE, and STEP', () => {
    const closed = INITIAL_TICKET_MODAL_STATE;
    assert.equal(reduceTicketModalState(closed, { type: 'OPEN', slug: null, index: Number.NaN }), closed);
    assert.equal(reduceTicketModalState(closed, { type: 'OPEN', slug: null, index: 1.5 }), closed);
    assert.equal(
      reduceTicketModalState(closed, { type: 'SURPRISE', slug: null, index: Number.POSITIVE_INFINITY }),
      closed,
    );

    const open = reduceTicketModalState<DummyVideo>(closed, { type: 'OPEN', slug: null, index: 1 });
    assert.equal(
      reduceTicketModalState(open, { type: 'STEP', nextIndex: Number.NaN, delta: 1, total: 3 }),
      open,
    );
    assert.equal(
      reduceTicketModalState(open, { type: 'STEP', nextIndex: 2, delta: 1, total: Number.NaN }),
      open,
    );
    assert.equal(
      reduceTicketModalState(open, { type: 'STEP', nextIndex: 2, delta: 1, total: 2.5 }),
      open,
    );
    assert.equal(
      reduceTicketModalState(open, { type: 'STEP', nextIndex: 2, delta: Number.NaN, total: 3 }),
      open,
    );
  });
});

describe('FilterTransitionState', () => {
  it('transitions through exit, cancel/restore, enter, and reset cleanly', () => {
    let phase = reduceFilterTransition('idle', 'START_EXIT');
    assert.equal(phase, 'exiting');

    // Re-clicking active tab mid-exit cancels exit and enters restore
    phase = reduceFilterTransition(phase, 'CANCEL_EXIT');
    assert.equal(phase, 'entering');

    phase = reduceFilterTransition(phase, 'ENTER_DONE');
    assert.equal(phase, 'idle');

    phase = reduceFilterTransition(phase, 'START_EXIT');
    phase = reduceFilterTransition(phase, 'EXIT_DONE');
    assert.equal(phase, 'idle');

    phase = reduceFilterTransition(phase, 'START_ENTER');
    assert.equal(phase, 'entering');

    phase = reduceFilterTransition(phase, 'RESET');
    assert.equal(phase, 'idle');
  });
});

describe('TrackDragState & snap physics', () => {
  it('arms, ignores sub-threshold/vertical movement, activates dragging, and settles', () => {
    let drag = reduceTrackDragState(INITIAL_TRACK_DRAG_STATE, {
      type: 'POINTER_DOWN',
      pointerId: 7,
      x: 500,
      y: 300,
      offset: 0,
      now: 100,
    });
    assert.equal(drag.kind, 'armed');

    // Mismatched pointer ignored
    drag = reduceTrackDragState(drag, {
      type: 'POINTER_MOVE',
      pointerId: 99,
      x: 400,
      y: 300,
      now: 110,
    });
    assert.equal(drag.kind, 'armed');

    // Small move (<8px) stays armed
    drag = reduceTrackDragState(drag, {
      type: 'POINTER_MOVE',
      pointerId: 7,
      x: 495,
      y: 300,
      now: 110,
    });
    assert.equal(drag.kind, 'armed');

    // Mostly vertical move stays armed
    drag = reduceTrackDragState(drag, {
      type: 'POINTER_MOVE',
      pointerId: 7,
      x: 488,
      y: 320,
      now: 115,
    });
    assert.equal(drag.kind, 'armed');

    // Horizontal move >= 8px activates dragging
    drag = reduceTrackDragState(drag, {
      type: 'POINTER_MOVE',
      pointerId: 7,
      x: 460,
      y: 302,
      now: 120,
    });
    assert.equal(drag.kind, 'dragging');
    if (drag.kind === 'dragging') {
      assert.equal(drag.velocity, -2);
    }

    // Release with snap back -> settling -> idle
    drag = reduceTrackDragState(drag, {
      type: 'POINTER_RELEASE',
      pointerId: 7,
      willSettle: true,
    });
    assert.equal(drag.kind, 'settling');

    drag = reduceTrackDragState(drag, { type: 'SETTLE_COMPLETE' });
    assert.equal(drag.kind, 'idle');
  });

  it('clamps track offset and computes velocity-projected snap deltas', () => {
    assert.equal(clampTrackOffset(0, 2000, 900), 900 * 1.4);
    assert.equal(clampTrackOffset(0, -2000, 100), -200);

    // Stride 1000 => threshold 180
    assert.equal(computeTrackSnapDelta(-190, 0, 1000), 1);
    assert.equal(computeTrackSnapDelta(190, 0, 1000), -1);
    assert.equal(computeTrackSnapDelta(-50, 0, 1000), 0);
    // High leftward velocity projects past threshold
    assert.equal(computeTrackSnapDelta(-20, -1.0, 1000), 1);
  });

  it('guards non-positive stride and non-finite inputs across drag state, clamp, and snap', () => {
    assert.equal(computeTrackSnapDelta(0, 0, 0), 0);
    assert.equal(computeTrackSnapDelta(0, 0, -100), 0);
    assert.equal(computeTrackSnapDelta(Number.NaN, 0, 1000), 0);
    assert.equal(computeTrackSnapDelta(0, Number.POSITIVE_INFINITY, 1000), 0);
    assert.equal(computeTrackSnapDelta(0, 0, Number.NaN), 0);

    assert.equal(clampTrackOffset(0, 50, 0), 0);
    assert.equal(clampTrackOffset(0, 50, -10), 0);
    assert.equal(clampTrackOffset(Number.NaN, 50, 1000), 0);
    assert.equal(clampTrackOffset(0, Number.NaN, 1000), 0);
    assert.equal(clampTrackOffset(0, 50, Number.NaN), 0);

    // Non-finite POINTER_DOWN / POINTER_MOVE / POINTER_RELEASE events are ignored
    assert.equal(
      reduceTrackDragState(INITIAL_TRACK_DRAG_STATE, {
        type: 'POINTER_DOWN',
        pointerId: Number.NaN,
        x: 500,
        y: 300,
        offset: 0,
        now: 100,
      }),
      INITIAL_TRACK_DRAG_STATE,
    );
    assert.equal(
      reduceTrackDragState(INITIAL_TRACK_DRAG_STATE, {
        type: 'POINTER_DOWN',
        pointerId: 1,
        x: Number.NaN,
        y: 300,
        offset: 0,
        now: 100,
      }),
      INITIAL_TRACK_DRAG_STATE,
    );

    const armed = reduceTrackDragState(INITIAL_TRACK_DRAG_STATE, {
      type: 'POINTER_DOWN',
      pointerId: 1,
      x: 500,
      y: 300,
      offset: 0,
      now: 100,
    });
    assert.equal(
      reduceTrackDragState(armed, {
        type: 'POINTER_MOVE',
        pointerId: 1,
        x: Number.NaN,
        y: 300,
        now: 120,
      }),
      armed,
    );
    assert.equal(
      reduceTrackDragState(armed, {
        type: 'POINTER_MOVE',
        pointerId: 1,
        x: 450,
        y: 300,
        now: Number.POSITIVE_INFINITY,
      }),
      armed,
    );
    assert.equal(
      reduceTrackDragState(armed, {
        type: 'POINTER_RELEASE',
        pointerId: Number.NaN,
        willSettle: false,
      }),
      armed,
    );
  });
});

describe('ThumbFallbackState', () => {
  it('advances across candidates and latches exhausted on the last candidate', () => {
    let state = createThumbFallbackState('custom.webp');
    assert.deepEqual(state, { key: 'custom.webp', index: 0, exhausted: false });

    state = reduceThumbFallback(state, { type: 'FAIL', key: 'custom.webp', candidateCount: 3 });
    assert.deepEqual(state, { key: 'custom.webp', index: 1, exhausted: false });

    state = reduceThumbFallback(state, { type: 'FAIL', key: 'custom.webp', candidateCount: 3 });
    assert.deepEqual(state, { key: 'custom.webp', index: 2, exhausted: false });

    // Failing on last candidate marks exhausted: true without overflowing index
    state = reduceThumbFallback(state, { type: 'FAIL', key: 'custom.webp', candidateCount: 3 });
    assert.deepEqual(state, { key: 'custom.webp', index: 2, exhausted: true });

    // Further FAIL calls return the exact same object reference (preventing error loops)
    const afterLoop = reduceThumbFallback(state, {
      type: 'FAIL',
      key: 'custom.webp',
      candidateCount: 3,
    });
    assert.equal(afterLoop, state);

    // RECOVER clears exhausted; RESET returns to index 0
    const recovered = reduceThumbFallback(state, { type: 'RECOVER', key: 'custom.webp' });
    assert.deepEqual(recovered, { key: 'custom.webp', index: 2, exhausted: false });
    assert.equal(reduceThumbFallback(recovered, { type: 'RECOVER', key: 'custom.webp' }), recovered);

    const nextVideo = reduceThumbFallback(state, {
      type: 'FAIL',
      key: 'other.webp',
      candidateCount: 2,
    });
    assert.deepEqual(nextVideo, { key: 'other.webp', index: 1, exhausted: false });

    assert.deepEqual(reduceThumbFallback(nextVideo, { type: 'RESET', key: 'other.webp' }), {
      key: 'other.webp',
      index: 0,
      exhausted: false,
    });

    // Non-finite or non-positive candidateCount marks exhausted safely without overflowing
    assert.deepEqual(
      reduceThumbFallback(createThumbFallbackState('bad.webp'), {
        type: 'FAIL',
        key: 'bad.webp',
        candidateCount: Number.NaN,
      }),
      { key: 'bad.webp', index: 0, exhausted: true },
    );
  });
});
