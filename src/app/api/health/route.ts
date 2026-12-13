import { NextResponse } from 'next/server';
import { checkDatabaseHealth } from '@/lib/server/archive';

export const dynamic = 'force-dynamic';

export async function GET() {
  const health = await checkDatabaseHealth();
  const status = health.db === 'error' ? 503 : 200;

  return NextResponse.json(
    {
      ok: health.db !== 'error',
      mode: health.mode,
      db: health.db,
    },
    {
      status,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
