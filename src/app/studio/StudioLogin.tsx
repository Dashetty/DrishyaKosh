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
              className="mt-2 w-full rounded-md border border-hairline bg-ink px-3.5 py-2.5 text-sm text-bone outline-none transition-colors focus:border-amber"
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
            className="w-full rounded-md bg-amber px-4 py-2.5 font-meta text-xs tracking-[0.25em] text-ink uppercase transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isPending ? 'Checking…' : 'Enter Studio'}
          </button>
        </form>

        <div className="mt-6 border-t border-hairline pt-4">
          <Link
            href="/"
            className="font-meta text-xs tracking-[0.2em] text-smoke uppercase transition-colors hover:text-bone"
          >
            ← Return to public Archive
          </Link>
        </div>
      </div>
    </main>
  );
}
