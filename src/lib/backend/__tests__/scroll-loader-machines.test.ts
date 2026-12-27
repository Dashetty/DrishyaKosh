import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BOUNDARY_CATCH_MS,
  BOUNDARY_EXIT_DELTA,
  PORTAL_LANDING_LOCK_MS,
  SNAP_LOCK_MS,
  createScrollMachineState,
  getScrollZone,
  reduceScrollState,
  type ScrollStops,
} from '../../scrollStateMachine.ts';
import {
  LOADER_WEIGHTS,
  createLoaderState,
  reduceLoaderState,
} from '../../loaderStateMachine.ts';

const STOPS: ScrollStops = {
  prelude: 0,
  heroTop: 1800,
  hero: 2200,
  archive: 3100,
  carouselStops: [0, 900, 1800, 2200],
};

describe('scrollStateMachine', () => {
  it('derives scroll zones accurately', () => {
    assert.equal(getScrollZone(0, STOPS), 'prelude');
    assert.equal(getScrollZone(2175, STOPS), 'prelude');
    assert.equal(getScrollZone(2176, STOPS), 'hero');
    assert.equal(getScrollZone(3095, STOPS), 'hero');
    assert.equal(getScrollZone(3096, STOPS), 'archive');
  });

  it('catches upward wheel at Archive top, absorbs initial inertia, and releases to Hero', () => {
    let state = createScrollMachineState();

    // Enter Archive zone via scroll update.
    ({ state } = reduceScrollState(state, {
      type: 'SCROLL_UPDATE',
      now: 100,
      y: 3100,
      stops: STOPS,
    }));
    assert.deepEqual(state.control, { kind: 'free', inArchiveZone: true });

    // First upward wheel near top enters `catching` at step 1/4.
    const hit = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -600,
      now: 200,
      y: 3105,
      targetScroll: 3105,
      stops: STOPS,
    });
    state = hit.state;
    assert.equal(state.control.kind, 'catching');
    if (state.control.kind === 'catching') {
      assert.equal(state.control.boundaryHitAt, 200);
      assert.equal(state.control.upwardAccum, 0);
      assert.equal(state.control.step, 1);
    }
    assert.equal(state.cuePhase, 'catch');
    assert.ok(hit.effects.some((e) => e.type === 'absorb'));
    assert.ok(
      hit.effects.some(
        (e) => e.type === 'emitCue' && e.detail.state === 'catch' && e.detail.step === 1,
      ),
    );

    // Wheel inside BOUNDARY_CATCH_MS (240ms) is absorbed without accumulating.
    const inertia = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -200,
      now: 200 + BOUNDARY_CATCH_MS - 10,
      y: 3100,
      targetScroll: 3100,
      stops: STOPS,
    });
    state = inertia.state;
    assert.equal(state.control.kind, 'catching');
    if (state.control.kind === 'catching') {
      assert.equal(state.control.upwardAccum, 0);
    }

    // After catch window, three 130px pushes accumulate to 390 >= BOUNDARY_EXIT_DELTA (360).
    let res = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -130,
      now: 500,
      y: 3100,
      targetScroll: 3100,
      stops: STOPS,
    });
    state = res.state;
    assert.equal(state.control.kind, 'catching');
    if (state.control.kind === 'catching') {
      assert.equal(state.control.upwardAccum, 130);
      assert.equal(state.control.step, 2);
    }

    res = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -130,
      now: 520,
      y: 3100,
      targetScroll: 3100,
      stops: STOPS,
    });
    state = res.state;
    if (state.control.kind === 'catching') {
      assert.equal(state.control.upwardAccum, 260);
      assert.equal(state.control.step, 3);
    }

    res = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -130,
      now: 540,
      y: 3100,
      targetScroll: 3100,
      stops: STOPS,
    });
    state = res.state;
    assert.deepEqual(state.control, {
      kind: 'releasing',
      dir: -1,
      until: 540 + SNAP_LOCK_MS,
    });
    assert.equal(state.cuePhase, 'release');
    assert.ok(
      res.effects.some(
        (e) =>
          e.type === 'emitCue' &&
          e.detail.state === 'release' &&
          e.detail.progress === 1 &&
          e.detail.step === 4 &&
          e.detail.total === 4,
      ),
    );
    assert.ok(
      res.effects.some(
        (e) => e.type === 'snapTo' && e.target === STOPS.hero && e.dir === -1,
      ),
    );
  });

  it('CUE_IDLE_TIMEOUT clears only the visual cue without cancelling an active releasing lock', () => {
    let state = createScrollMachineState();
    ({ state } = reduceScrollState(state, {
      type: 'SCROLL_UPDATE',
      now: 100,
      y: 3100,
      stops: STOPS,
    }));
    ({ state } = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -100,
      now: 200,
      y: 3100,
      targetScroll: 3100,
      stops: STOPS,
    }));
    ({ state } = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -BOUNDARY_EXIT_DELTA,
      now: 200 + BOUNDARY_CATCH_MS + 20,
      y: 3100,
      targetScroll: 3100,
      stops: STOPS,
    }));
    assert.equal(state.control.kind, 'releasing');
    assert.equal(state.cuePhase, 'release');

    const releaseUntil = state.control.kind === 'releasing' ? state.control.until : 0;

    // Even if CUE_IDLE_TIMEOUT fires while releasing lock is active, lock stays intact.
    const cueIdle = reduceScrollState(state, { type: 'CUE_IDLE_TIMEOUT' });
    state = cueIdle.state;
    assert.equal(state.cuePhase, 'idle');
    assert.deepEqual(state.control, {
      kind: 'releasing',
      dir: -1,
      until: releaseUntil,
    });
    assert.ok(cueIdle.effects.some((e) => e.type === 'emitCue' && e.detail.state === 'idle'));

    // Same-direction upward wheel tick is still absorbed while before `until`.
    const absorbed = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -80,
      now: releaseUntil - 50,
      y: 2500,
      targetScroll: 2200,
      stops: STOPS,
    });
    assert.ok(absorbed.effects.some((e) => e.type === 'absorb'));
    assert.equal(absorbed.state.control.kind, 'releasing');

    // Opposite-direction downward wheel tick immediately breaks the lock.
    const reversed = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: 80,
      now: releaseUntil - 40,
      y: 2500,
      targetScroll: 2200,
      stops: STOPS,
    });
    assert.equal(reversed.state.control.kind, 'free');
  });

  it('breaks snapping lock on opposite wheel direction and absorbs same direction', () => {
    let state = createScrollMachineState();
    const flick = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: 1800,
      now: 1000,
      y: 0,
      targetScroll: 0,
      stops: STOPS,
    });
    state = flick.state;
    assert.deepEqual(state.control, {
      kind: 'snapping',
      dir: 1,
      until: 1000 + SNAP_LOCK_MS,
      inArchiveZone: false,
    });
    assert.ok(
      flick.effects.some(
        (e) => e.type === 'snapTo' && e.target === STOPS.hero && e.duration === 1.15,
      ),
    );

    const sameDir = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: 120,
      now: 1200,
      y: 800,
      targetScroll: STOPS.hero,
      stops: STOPS,
    });
    assert.deepEqual(sameDir.effects, [{ type: 'absorb' }]);
    assert.equal(sameDir.state.control.kind, 'snapping');

    const oppDir = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -120,
      now: 1200,
      y: 800,
      targetScroll: STOPS.hero,
      stops: STOPS,
    });
    assert.notEqual(oppDir.state.control.kind, 'catching');
    assert.ok(
      oppDir.effects.some((e) => e.type === 'snapTo' && e.target === 0 && e.dir === -1),
    );
  });

  it('reconciles catching state if STOP_REFRESH moves stops away from Archive top', () => {
    let state = createScrollMachineState();
    ({ state } = reduceScrollState(state, {
      type: 'SCROLL_UPDATE',
      now: 100,
      y: 3100,
      stops: STOPS,
    }));
    ({ state } = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -120,
      now: 200,
      y: 3100,
      targetScroll: 3100,
      stops: STOPS,
    }));
    assert.equal(state.control.kind, 'catching');

    const shiftedStops: ScrollStops = { ...STOPS, archive: 3600 };
    const refreshed = reduceScrollState(state, {
      type: 'STOP_REFRESH',
      now: 250,
      y: 3100,
      stops: shiftedStops,
    });
    assert.deepEqual(refreshed.state.control, { kind: 'free', inArchiveZone: false });
    assert.equal(refreshed.state.cuePhase, 'idle');
    assert.ok(refreshed.effects.some((e) => e.type === 'emitCue' && e.detail.state === 'idle'));
  });

  it('steps one carousel slide at a time and handles Hero -> Archive / Prelude flicks', () => {
    let state = createScrollMachineState();

    // Prelude opening glide to panel 2 uses 1.35s cinemaInOut.
    const step1 = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: 80,
      now: 100,
      y: 0,
      targetScroll: 0,
      stops: STOPS,
    });
    assert.ok(
      step1.effects.some(
        (e) =>
          e.type === 'snapTo' &&
          e.target === 900 &&
          e.duration === 1.35 &&
          e.easing === 'cinemaInOut',
      ),
    );

    // Slide 3 -> closed Iris portal lands on heroTop and absorbs trailing scroll ticks
    // for PORTAL_LANDING_LOCK_MS so it never accidentally cracks open the Iris.
    const slide3Stops: ScrollStops = {
      prelude: 0,
      heroTop: 2700,
      hero: 3500,
      archive: 4400,
      carouselStops: [0, 900, 1800, 2700, 3500],
    };
    const toPortal = reduceScrollState(createScrollMachineState(), {
      type: 'WHEEL_INPUT',
      dy: 420,
      now: 1000,
      y: 1800,
      targetScroll: 1800,
      stops: slide3Stops,
    });
    assert.ok(
      toPortal.effects.some((e) => e.type === 'snapTo' && e.target === slide3Stops.heroTop),
    );
    assert.deepEqual(toPortal.state.control, {
      kind: 'snapping',
      dir: 1,
      until: 1000 + PORTAL_LANDING_LOCK_MS,
      inArchiveZone: false,
    });

    const trailingTick = reduceScrollState(toPortal.state, {
      type: 'WHEEL_INPUT',
      dy: 120,
      now: 1700,
      y: 2680,
      targetScroll: slide3Stops.heroTop,
      stops: slide3Stops,
    });
    assert.deepEqual(trailingTick.effects, [{ type: 'absorb' }]);

    const freshScroll = reduceScrollState(trailingTick.state, {
      type: 'WHEEL_INPUT',
      dy: 120,
      now: 1000 + PORTAL_LANDING_LOCK_MS + 50,
      y: slide3Stops.heroTop,
      targetScroll: slide3Stops.heroTop,
      stops: slide3Stops,
    });
    assert.ok(
      freshScroll.effects.some((e) => e.type === 'snapTo' && e.target === slide3Stops.hero),
    );

    // Hero -> Archive flick locks into archive zone.
    state = createScrollMachineState();
    const toArchive = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: 1400,
      now: 1000,
      y: STOPS.hero,
      targetScroll: STOPS.hero,
      stops: STOPS,
    });
    assert.deepEqual(toArchive.state.control, {
      kind: 'snapping',
      dir: 1,
      until: 1000 + SNAP_LOCK_MS,
      inArchiveZone: true,
    });
    assert.ok(
      toArchive.effects.some(
        (e) => e.type === 'snapTo' && e.target === STOPS.archive && e.dir === 1,
      ),
    );
  });

  it('settles partial scroll via SETTLE_FIRED and expires locks on SNAP_EXPIRED', () => {
    let state = createScrollMachineState();
    ({ state } = reduceScrollState(state, {
      type: 'TOUCH_END',
      dir: 1,
      now: 1000,
      y: 250,
      stops: STOPS,
    }));
    const settled = reduceScrollState(state, {
      type: 'SETTLE_FIRED',
      now: 1320,
      y: 250,
      velocity: 0.2,
      stops: STOPS,
    });
    assert.equal(settled.state.control.kind, 'snapping');
    assert.ok(settled.effects.some((e) => e.type === 'snapTo' && e.target === 900));

    const expired = reduceScrollState(settled.state, {
      type: 'SNAP_EXPIRED',
      now: 1320 + SNAP_LOCK_MS,
    });
    assert.deepEqual(expired.state.control, { kind: 'free', inArchiveZone: false });
  });

  it('ignores non-finite numeric inputs without poisoning catching or lock states', () => {
    let state = createScrollMachineState();
    ({ state } = reduceScrollState(state, {
      type: 'SCROLL_UPDATE',
      now: 100,
      y: 3100,
      stops: STOPS,
    }));
    ({ state } = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -100,
      now: 200,
      y: 3100,
      targetScroll: 3100,
      stops: STOPS,
    }));
    ({ state } = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -130,
      now: 500,
      y: 3100,
      targetScroll: 3100,
      stops: STOPS,
    }));
    assert.deepEqual(state.control, {
      kind: 'catching',
      boundaryHitAt: 200,
      upwardAccum: 130,
      step: 2,
    });

    // Non-finite dy (NaN / Infinity) must be a strict no-op and never poison upwardAccum/step.
    for (const badDy of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const badWheel = reduceScrollState(state, {
        type: 'WHEEL_INPUT',
        dy: badDy,
        now: 520,
        y: 3100,
        targetScroll: 3100,
        stops: STOPS,
      });
      assert.equal(badWheel.state, state);
      assert.deepEqual(badWheel.effects, []);
    }

    // Non-finite now/y/targetScroll/stops across events must also be safe no-ops.
    const badNowWheel = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -130,
      now: Number.NaN,
      y: 3100,
      targetScroll: 3100,
      stops: STOPS,
    });
    assert.equal(badNowWheel.state, state);
    assert.deepEqual(badNowWheel.effects, []);

    const badScroll = reduceScrollState(state, {
      type: 'SCROLL_UPDATE',
      now: 540,
      y: Number.NaN,
      stops: STOPS,
    });
    assert.equal(badScroll.state, state);
    assert.deepEqual(badScroll.effects, []);

    const badStops = reduceScrollState(state, {
      type: 'STOP_REFRESH',
      now: 540,
      y: 3100,
      stops: { ...STOPS, archive: Number.NaN },
    });
    assert.equal(badStops.state, state);
    assert.deepEqual(badStops.effects, []);

    const badTouch = reduceScrollState(state, {
      type: 'TOUCH_END',
      dir: 1,
      now: Number.NaN,
      y: 250,
      stops: STOPS,
    });
    assert.equal(badTouch.state, state);
    assert.deepEqual(badTouch.effects, []);

    const badSettle = reduceScrollState(state, {
      type: 'SETTLE_FIRED',
      now: 600,
      y: 250,
      velocity: Number.NaN,
      stops: STOPS,
    });
    assert.equal(badSettle.state, state);
    assert.deepEqual(badSettle.effects, []);

    const badExpire = reduceScrollState(state, {
      type: 'SNAP_EXPIRED',
      now: Number.NaN,
    });
    assert.equal(badExpire.state, state);
    assert.deepEqual(badExpire.effects, []);

    // State remains valid and can still complete release cleanly.
    const release = reduceScrollState(state, {
      type: 'WHEEL_INPUT',
      dy: -250,
      now: 560,
      y: 3100,
      targetScroll: 3100,
      stops: STOPS,
    });
    assert.equal(release.state.control.kind, 'releasing');
    assert.equal(release.state.cuePhase, 'release');
  });
});

describe('loaderStateMachine', () => {
  it('completes the standard counting -> holding-100 -> exiting -> done lifecycle', () => {
    let state = createLoaderState();
    assert.equal(state.phase, 'idle');

    ({ state } = reduceLoaderState(state, { type: 'START' }));
    assert.equal(state.phase, 'counting');

    ({ state } = reduceLoaderState(state, { type: 'SIGNAL_ARRIVED', key: 'fonts' }));
    assert.ok(Math.abs(state.target - LOADER_WEIGHTS.fonts) < 1e-9);
    // Duplicate signal does not double-count.
    ({ state } = reduceLoaderState(state, { type: 'SIGNAL_ARRIVED', key: 'fonts' }));
    assert.ok(Math.abs(state.target - LOADER_WEIGHTS.fonts) < 1e-9);

    ({ state } = reduceLoaderState(state, { type: 'SIGNAL_ARRIVED', key: 'assets' }));
    ({ state } = reduceLoaderState(state, { type: 'SIGNAL_ARRIVED', key: 'portrait' }));
    ({ state } = reduceLoaderState(state, { type: 'SIGNAL_ARRIVED', key: 'load' }));
    assert.equal(state.target, 1);

    const reached = reduceLoaderState(state, { type: 'COUNTER_REACHED_100' });
    state = reached.state;
    assert.equal(state.phase, 'holding-100');
    assert.deepEqual(reached.effects, [{ type: 'startHoldDelay' }]);

    const holdDone = reduceLoaderState(state, { type: 'HOLD_COMPLETE' });
    state = holdDone.state;
    assert.equal(state.phase, 'exiting');
    assert.deepEqual(holdDone.effects, [{ type: 'startExitTimeline' }]);

    const exitSig = reduceLoaderState(state, { type: 'EXIT_SIGNAL_DONE' });
    state = exitSig.state;
    assert.equal(state.signalled, true);
    assert.deepEqual(exitSig.effects, [{ type: 'signalDone' }]);

    // COMPLETE after EXIT_SIGNAL_DONE finishes without re-emitting signalDone.
    const completed = reduceLoaderState(state, { type: 'COMPLETE' });
    state = completed.state;
    assert.equal(state.phase, 'done');
    assert.deepEqual(completed.effects, [{ type: 'finish' }]);

    // Terminal phase ignores all subsequent events.
    const afterDone = reduceLoaderState(state, { type: 'SKIP' });
    assert.equal(afterDone.state, state);
    assert.deepEqual(afterDone.effects, []);
  });

  it('supports idempotent SKIP from counting, holding-100, and exiting', () => {
    for (const targetPhase of ['counting', 'holding-100', 'exiting'] as const) {
      let state = createLoaderState();
      ({ state } = reduceLoaderState(state, { type: 'START' }));
      if (targetPhase === 'holding-100' || targetPhase === 'exiting') {
        ({ state } = reduceLoaderState(state, { type: 'COUNTER_REACHED_100' }));
      }
      if (targetPhase === 'exiting') {
        ({ state } = reduceLoaderState(state, { type: 'HOLD_COMPLETE' }));
      }
      assert.equal(state.phase, targetPhase);

      const skipped = reduceLoaderState(state, { type: 'SKIP' });
      assert.equal(skipped.state.phase, 'done');
      assert.equal(skipped.state.signalled, true);
      assert.deepEqual(skipped.effects, [
        { type: 'killAll' },
        { type: 'signalDone' },
        { type: 'finish' },
      ]);

      // Second SKIP is a strict no-op.
      const again = reduceLoaderState(skipped.state, { type: 'SKIP' });
      assert.deepEqual(again.effects, []);
    }
  });

  it('handles REDUCED_MOTION directly from idle to done', () => {
    const state = createLoaderState();
    const res = reduceLoaderState(state, { type: 'REDUCED_MOTION' });
    assert.equal(res.state.phase, 'done');
    assert.equal(res.state.signalled, true);
    assert.deepEqual(res.effects, [{ type: 'signalDone' }, { type: 'finish' }]);
  });

  it('guards against out-of-order transitions', () => {
    let state = createLoaderState();
    // Cannot hold or exit before START.
    assert.deepEqual(reduceLoaderState(state, { type: 'COUNTER_REACHED_100' }).effects, []);
    assert.deepEqual(reduceLoaderState(state, { type: 'HOLD_COMPLETE' }).effects, []);
    assert.deepEqual(reduceLoaderState(state, { type: 'COMPLETE' }).effects, []);

    ({ state } = reduceLoaderState(state, { type: 'START' }));
    // Cannot COMPLETE directly from counting without holding/exiting.
    assert.deepEqual(reduceLoaderState(state, { type: 'COMPLETE' }).effects, []);
  });
});
