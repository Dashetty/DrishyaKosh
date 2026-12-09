# Tests wait on app signals, not on the clock

The Playwright suite waits for the app to say it is ready — the **Intro Gate**
for the opening, the ReelIndex pin range for the archive, scroll settle for a
scrub — instead of sleeping and hoping. A fixed sleep is allowed only where the
assertion is that *nothing* happens (a scroll lock holding, a timeline not
replaying), because a settle helper returns at once when the page is already
still. Specs that are not about the intro start the session as a **replay**, so
the ~2.7s brand beat is paid only where the intro is what is being tested.

## Considered Options

- **`waitForLoadState("networkidle")` plus fixed sleeps** — the original
  approach. Dropped: `networkidle` never settles on some Next dev-server
  navigations (one request stays open). That cost a test its full 60s timeout,
  which then passed on retry. The sleeps also added ~4.4s of dead time to every
  spec that boots the archive.
- **Run against a production build** — faster page loads. Dropped: the telemetry
  spec measures CLS, long tasks and layout count, and the dev build is the
  environment those numbers police. A build step would also add ~40s before the
  first test.
- **Parallel workers** — the obvious way to cut wall clock. Dropped: the specs
  append to one `.audit/telemetry.json` with read-modify-write, and motion and
  CLS numbers get noisy under CPU contention.
- **Test the real first-visit path in every spec** — higher fidelity. Dropped:
  it pays the brand beat 24 times for no assertion. `flash-detection.spec.ts`
  covers the intro on the real path, including the session flag the app writes.

## Consequences

- A helper that cannot reach its signal fails with a named timeout, or with the
  last value it read (`settleOn`), never with a bare "test timed out".
- `tests/harness.ts` is the first place to look for a wait. Adding
  `waitForTimeout` outside a negative assertion is the thing to catch in review.
- The suite is serial on purpose. Speeding it up further means merging specs,
  not adding workers.
