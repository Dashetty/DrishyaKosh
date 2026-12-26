'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { loginStudioAction, type ActionResult } from './actions';

export function StudioLogin() {
  const [state, formAction, isPending] = useActionState<ActionResult | null, FormData>(
    loginStudioAction,
    null,
  );

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <div className="rounded-xl border border-hairline bg-ink-2 p-8 shadow-paper-compact">
        <p className="font-meta text-xs tracking-[0.28em] text-amber uppercase">
          DRISHYAKOSH · STUDIO
        </p>
        <h1 className="mt-3 font-display text-2xl tracking-tight text-bone">Curator sign in</h1>
        <p className="mt-2 text-sm text-smoke">
          Enter the Studio passphrase to manage Reels, Categories, and thumbnails.
        </p>

        <form action={formAction} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="studio-passphrase"
              className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
            >
              Passphrase
            </label>
            <input
              id="studio-passphrase"
              name="passphrase"
              type="password"
              required
              autoComplete="current-password"
              autoFocus
              className="mt-2 w-full rounded-md border border-hairline bg-ink px-3.5 py-2.5 text-base text-bone transition-colors focus:border-amber focus-visible:ring-2 focus-visible:ring-amber focus-visible:outline-none sm:text-sm"
            />
          </div>

          {state && !state.ok && (
            <p
              role="alert"
              className="rounded-md border border-cat-01/40 bg-cat-01/10 px-3 py-2 text-sm text-bone"
            >
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-md bg-amber px-4 py-2.5 font-meta text-xs tracking-[0.25em] text-ink uppercase transition-[opacity,transform] duration-[140ms] ease-[var(--ease-out)] hover:opacity-90 focus-visible:ring-2 focus-visible:ring-amber focus-visible:ring-offset-2 focus-visible:ring-offset-ink-2 focus-visible:outline-none active:scale-[0.98] motion-reduce:active:scale-100 disabled:opacity-50"
          >
            {isPending ? 'Checking…' : 'Enter Studio'}
          </button>
        </form>

        <div className="mt-6 border-t border-hairline pt-4">
          <Link
            href="/"
            className="inline-block rounded font-meta text-xs tracking-[0.2em] text-smoke uppercase transition-colors hover:text-bone focus-visible:ring-2 focus-visible:ring-amber focus-visible:outline-none"
          >
            ← Return to public Archive
          </Link>
        </div>
      </div>
    </main>
  );
}
