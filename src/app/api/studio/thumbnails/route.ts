import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { AppError, getSafeErrorMessage } from '@/lib/backend/errors';
import { MAX_THUMBNAIL_BYTES, SLUG_RE } from '@/lib/backend/validation';
import { ARCHIVE_CACHE_TAG, replaceReelThumbnail } from '@/lib/server/archive';
import { requireStudioSession, verifySameOrigin } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ ok: false, error: 'Invalid request origin' }, { status: 403 });
  }

  try {
    await requireStudioSession();

    const formData = await request.formData();
    const reelId = String(formData.get('reelId') ?? '').trim();
    const source = String(formData.get('source') ?? 'upload').trim();

    if (!reelId || !SLUG_RE.test(reelId)) {
      return NextResponse.json({ ok: false, error: 'Invalid Reel ID' }, { status: 400 });
    }

    let updated;
    if (source === 'youtube') {
      updated = await replaceReelThumbnail(reelId, { fromYouTube: true });
    } else {
      const file = formData.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json(
          { ok: false, error: 'Select an image file to upload' },
          { status: 400 },
        );
      }
      if (file.size === 0 || file.size > MAX_THUMBNAIL_BYTES) {
        return NextResponse.json(
          { ok: false, error: 'Image must be non-empty and 4 MB or smaller' },
          { status: 413 },
        );
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      updated = await replaceReelThumbnail(reelId, {
        rawBuffer: bytes,
        declaredMime: file.type || undefined,
      });
    }

    revalidateTag(ARCHIVE_CACHE_TAG, { expire: 0 });
    revalidatePath('/');
    revalidatePath('/studio');

    return NextResponse.json(
      { ok: true, reel: updated },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { ok: false, error: getSafeErrorMessage(error, 'Could not update thumbnail') },
      { status: 500 },
    );
  }
}
