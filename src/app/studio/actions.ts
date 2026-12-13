'use server';

import 'server-only';
import { revalidatePath, updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { getSafeErrorMessage } from '@/lib/backend/errors';
import { verifyPassphrase } from '@/lib/backend/session-crypto';
import {
  SLUG_RE,
  createCategorySchema,
  createReelSchema,
  formatZodError,
  loginSchema,
  reorderCategoriesSchema,
  reorderReelsSchema,
  setReelStatusSchema,
  updateCategorySchema,
  updateReelSchema,
} from '@/lib/backend/validation';
import {
  ARCHIVE_CACHE_TAG,
  createCategory,
  createReel,
  deleteCategory,
  deleteReelPermanently,
  reorderCategories,
  reorderCategoryReels,
  setReelStatus,
  updateCategory,
  updateReel,
} from '@/lib/server/archive';
import { getStudioAuthEnv } from '@/lib/server/env';
import { checkStudioLoginRateLimit, clearStudioLoginRateLimit } from '@/lib/server/rate-limit';
import {
  clearStudioSessionCookie,
  getClientIp,
  requireStudioSession,
  setStudioSessionCookie,
} from '@/lib/server/session';
import type { ReelStatus, StudioCategory, StudioReel } from '@/types';

export type ActionResult<T = undefined> =
  { ok: true; data?: T; message?: string } | { ok: false; error: string };

function refreshArchiveCaches() {
  updateTag(ARCHIVE_CACHE_TAG);
  revalidatePath('/');
  revalidatePath('/studio');
}

export async function loginStudioAction(
  _prevState: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const authEnv = getStudioAuthEnv();
  if (!authEnv) {
    return {
      ok: false,
      error: 'Studio login is not configured. Check .env.local and restart the server.',
    };
  }

  const parsed = loginSchema.safeParse({
    passphrase: String(formData.get('passphrase') ?? ''),
  });
  if (!parsed.success) {
    return { ok: false, error: formatZodError(parsed.error) };
  }

  const clientIp = await getClientIp();
  const limit = await checkStudioLoginRateLimit(clientIp);
  if (!limit.allowed) {
    const minutes = Math.max(1, Math.ceil(limit.retryAfterSeconds / 60));
    return {
      ok: false,
      error: `Too many failed attempts. Wait ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} and try again.`,
    };
  }

  const valid = verifyPassphrase(parsed.data.passphrase, authEnv);
  if (!valid) {
    return {
      ok: false,
      error:
        limit.remainingAttempts > 0
          ? `Incorrect passphrase (${limit.remainingAttempts} ${limit.remainingAttempts === 1 ? 'attempt' : 'attempts'} left).`
          : 'Incorrect passphrase. Studio login is temporarily locked.',
    };
  }

  await clearStudioLoginRateLimit(clientIp);
  await setStudioSessionCookie();
  redirect('/studio');
}

export async function logoutStudioAction(): Promise<void> {
  await clearStudioSessionCookie();
  redirect('/studio');
}

export async function createReelAction(formData: FormData): Promise<ActionResult<StudioReel>> {
  try {
    await requireStudioSession();

    const parsed = createReelSchema.safeParse({
      id: String(formData.get('id') ?? ''),
      youtubeInput: String(formData.get('youtubeInput') ?? ''),
      title: String(formData.get('title') ?? ''),
      creator: String(formData.get('creator') ?? ''),
      year: formData.get('year'),
      genre: String(formData.get('genre') ?? ''),
      subgenre: String(formData.get('subgenre') ?? ''),
      category: String(formData.get('category') ?? ''),
      duration: String(formData.get('duration') ?? ''),
      curatorNote: String(formData.get('curatorNote') ?? ''),
      note: String(formData.get('note') ?? ''),
      catalogNumber: String(formData.get('catalogNumber') ?? ''),
      status: String(formData.get('status') ?? 'draft'),
      syncYoutubeThumbnail: formData.get('syncYoutubeThumbnail') !== 'false',
    });

    if (!parsed.success) {
      return { ok: false, error: formatZodError(parsed.error) };
    }

    const reel = await createReel(parsed.data);
    refreshArchiveCaches();
    return { ok: true, data: reel, message: `Saved ${reel.catalogNumber}` };
  } catch (error) {
    return { ok: false, error: getSafeErrorMessage(error, 'Could not create Reel') };
  }
}

export async function updateReelAction(formData: FormData): Promise<ActionResult<StudioReel>> {
  try {
    await requireStudioSession();

    const parsed = updateReelSchema.safeParse({
      id: String(formData.get('id') ?? ''),
      youtubeInput: String(formData.get('youtubeInput') ?? ''),
      title: String(formData.get('title') ?? ''),
      creator: String(formData.get('creator') ?? ''),
      year: formData.get('year'),
      genre: String(formData.get('genre') ?? ''),
      subgenre: String(formData.get('subgenre') ?? ''),
      category: String(formData.get('category') ?? ''),
      duration: String(formData.get('duration') ?? ''),
      curatorNote: String(formData.get('curatorNote') ?? ''),
      note: String(formData.get('note') ?? ''),
      status: String(formData.get('status') ?? 'draft'),
    });

    if (!parsed.success) {
      return { ok: false, error: formatZodError(parsed.error) };
    }

    const reel = await updateReel(parsed.data);
    refreshArchiveCaches();
    return { ok: true, data: reel, message: `Updated ${reel.catalogNumber}` };
  } catch (error) {
    return { ok: false, error: getSafeErrorMessage(error, 'Could not update Reel') };
  }
}

export async function setReelStatusAction(
  id: string,
  status: ReelStatus,
): Promise<ActionResult<StudioReel>> {
  try {
    await requireStudioSession();

    const parsed = setReelStatusSchema.safeParse({ id, status });
    if (!parsed.success) {
      return { ok: false, error: formatZodError(parsed.error) };
    }

    const reel = await setReelStatus(parsed.data.id, parsed.data.status);
    refreshArchiveCaches();
    return { ok: true, data: reel, message: `${reel.catalogNumber} is now ${reel.status}` };
  } catch (error) {
    return { ok: false, error: getSafeErrorMessage(error, 'Could not change Reel status') };
  }
}

export async function deleteReelAction(id: string): Promise<ActionResult> {
  try {
    await requireStudioSession();

    if (!SLUG_RE.test(id)) {
      return { ok: false, error: 'Invalid Reel ID' };
    }

    await deleteReelPermanently(id);
    refreshArchiveCaches();
    return { ok: true, message: 'Reel permanently deleted' };
  } catch (error) {
    return { ok: false, error: getSafeErrorMessage(error, 'Could not delete Reel') };
  }
}

export async function reorderReelsAction(
  category: string,
  reelIds: string[],
): Promise<ActionResult> {
  try {
    await requireStudioSession();

    const parsed = reorderReelsSchema.safeParse({ category, reelIds });
    if (!parsed.success) {
      return { ok: false, error: formatZodError(parsed.error) };
    }

    await reorderCategoryReels(parsed.data.category, parsed.data.reelIds);
    refreshArchiveCaches();
    return { ok: true, message: 'Running order updated' };
  } catch (error) {
    return { ok: false, error: getSafeErrorMessage(error, 'Could not reorder Reels') };
  }
}

export async function createCategoryAction(
  formData: FormData,
): Promise<ActionResult<StudioCategory>> {
  try {
    await requireStudioSession();

    const parsed = createCategorySchema.safeParse({
      slug: String(formData.get('slug') ?? ''),
      number: String(formData.get('number') ?? ''),
      title: String(formData.get('title') ?? ''),
      creditLabel: String(formData.get('creditLabel') ?? 'CREATOR'),
    });

    if (!parsed.success) {
      return { ok: false, error: formatZodError(parsed.error) };
    }

    const category = await createCategory(parsed.data);
    refreshArchiveCaches();
    return { ok: true, data: category, message: `Added Category ${category.number}` };
  } catch (error) {
    return { ok: false, error: getSafeErrorMessage(error, 'Could not create Category') };
  }
}

export async function updateCategoryAction(
  formData: FormData,
): Promise<ActionResult<StudioCategory>> {
  try {
    await requireStudioSession();

    const parsed = updateCategorySchema.safeParse({
      slug: String(formData.get('slug') ?? ''),
      number: String(formData.get('number') ?? ''),
      title: String(formData.get('title') ?? ''),
      creditLabel: String(formData.get('creditLabel') ?? 'CREATOR'),
    });

    if (!parsed.success) {
      return { ok: false, error: formatZodError(parsed.error) };
    }

    const category = await updateCategory(parsed.data);
    refreshArchiveCaches();
    return { ok: true, data: category, message: `Updated Category ${category.number}` };
  } catch (error) {
    return { ok: false, error: getSafeErrorMessage(error, 'Could not update Category') };
  }
}

export async function deleteCategoryAction(slug: string): Promise<ActionResult> {
  try {
    await requireStudioSession();

    if (!SLUG_RE.test(slug)) {
      return { ok: false, error: 'Invalid Category slug' };
    }

    await deleteCategory(slug);
    refreshArchiveCaches();
    return { ok: true, message: 'Category deleted' };
  } catch (error) {
    return { ok: false, error: getSafeErrorMessage(error, 'Could not delete Category') };
  }
}

export async function reorderCategoriesAction(slugs: string[]): Promise<ActionResult> {
  try {
    await requireStudioSession();

    const parsed = reorderCategoriesSchema.safeParse({ slugs });
    if (!parsed.success) {
      return { ok: false, error: formatZodError(parsed.error) };
    }

    await reorderCategories(parsed.data.slugs);
    refreshArchiveCaches();
    return { ok: true, message: 'Category order updated' };
  } catch (error) {
    return { ok: false, error: getSafeErrorMessage(error, 'Could not reorder Categories') };
  }
}
