/**
 * Intro gate — landing animations wait for the loading screen to hand over.
 *
 * LoadingScreen dispatches `dk:intro:done` as its exit begins and drops
 * `html.intro-pending` right after. On session replays (and reduced motion)
 * the overlay never runs, so the class is absent and callers start at once.
 *
 * Returns a cleanup that cancels a pending callback.
 */
export function introDone() {
  return !document.documentElement.classList.contains('intro-pending');
}

type GateState = 'waiting' | 'fired' | 'cancelled';

export function onIntroDone(cb: () => void): () => void {
  if (introDone()) {
    cb();
    return () => {};
  }

  let gateState: GateState = 'waiting';
  let observer: MutationObserver | null = null;

  const cleanup = () => {
    window.removeEventListener('dk:intro:done', fire);
    observer?.disconnect();
    observer = null;
  };

  const fire = () => {
    if (gateState !== 'waiting') return;
    gateState = 'fired';
    cleanup();
    cb();
  };

  const cancel = () => {
    if (gateState !== 'waiting') return;
    gateState = 'cancelled';
    cleanup();
  };

  window.addEventListener('dk:intro:done', fire, { once: true });

  observer = new MutationObserver(() => {
    if (introDone()) fire();
  });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });

  // Re-check immediately in case `intro-pending` was cleared between checks.
  if (introDone()) fire();

  return cancel;
}
