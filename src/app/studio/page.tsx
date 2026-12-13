import Link from 'next/link';
import { getStudioArchive } from '@/lib/server/archive';
import { getStudioAuthEnv, getStudioConfigIssues, isSupabaseConfigured } from '@/lib/server/env';
import { getStudioSession } from '@/lib/server/session';
import { StudioDashboard } from './StudioDashboard';
import { StudioLogin } from './StudioLogin';

export const dynamic = 'force-dynamic';

export default async function StudioPage() {
  const configIssues = getStudioConfigIssues();
  const authReady = getStudioAuthEnv() !== null;
  const supabaseReady = isSupabaseConfigured();

  if (!authReady || !supabaseReady) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-16">
        <p className="font-meta text-xs tracking-[0.25em] text-amber uppercase">
          DRISHYAKOSH · CURATOR STUDIO
        </p>
        <h1 className="mt-3 font-display text-3xl tracking-tight text-bone">
          Finish local setup first
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-bone-dim">
          Studio requires Supabase credentials and a session secret in{' '}
          <code className="rounded bg-ink-2 px-1.5 py-0.5 text-bone">.env.local</code>. Copy{' '}
          <code className="rounded bg-ink-2 px-1.5 py-0.5 text-bone">.env.example</code>, run{' '}
          <code className="rounded bg-ink-2 px-1.5 py-0.5 text-bone">supabase/0001_init.sql</code>{' '}
          in Supabase SQL Editor, and restart the server.
        </p>

        <ul className="mt-6 space-y-2 rounded-lg border border-hairline bg-ink-2 p-5 text-sm text-bone-dim">
          {configIssues.map((issue) => (
            <li key={issue} className="flex items-start gap-2.5">
              <span aria-hidden className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber" />
              <span>{issue}</span>
            </li>
          ))}
        </ul>

        <div className="mt-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded border border-hairline px-4 py-2 font-meta text-xs tracking-[0.2em] text-bone uppercase transition-colors hover:border-amber hover:text-amber"
          >
            ← Back to Archive
          </Link>
        </div>
      </main>
    );
  }

  const session = await getStudioSession();
  if (!session) {
    return <StudioLogin />;
  }

  const { categories, reels } = await getStudioArchive();
  return <StudioDashboard initialCategories={categories} initialReels={reels} />;
}
