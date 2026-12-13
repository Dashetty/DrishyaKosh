import { NextResponse } from 'next/server';
import { AppError, getSafeErrorMessage } from '@/lib/backend/errors';
import { parseYouTubeId } from '@/lib/backend/validation';
import { fetchYouTubeMetadata } from '@/lib/backend/youtube';
import { requireStudioSession, verifySameOrigin } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, error: 'Invalid request origin' }, { status: 403 });
  }

  try {
    await requireStudioSession();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
    }

    const raw =
      body && typeof body === 'object' && 'youtubeInput' in body
        ? String((body as { youtubeInput?: unknown }).youtubeInput ?? '')
        : '';

    const youtubeId = parseYouTubeId(raw);
    if (!youtubeId) {
      return NextResponse.json(
        { ok: false, error: 'Enter a valid YouTube URL or 11-character video ID' },
        { status: 400 },
      );
    }

    const metadata = await fetchYouTubeMetadata(youtubeId);
    return NextResponse.json(
      { ok: true, metadata },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
    }
    const message =
      error instanceof Error && error.message.startsWith('YouTube')
        ? error.message
        : getSafeErrorMessage(error, 'Could not fetch YouTube details');
    return NextResponse.json({ ok: false, error: message }, { status: 422 });
  }
}
