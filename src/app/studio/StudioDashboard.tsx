'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { resolveCategorySpine } from '@/lib/reelTokens';
import { thumbnailUrl, type ReelStatus, type StudioCategory, type StudioReel } from '@/types';
import {
  createCategoryAction,
  createReelAction,
  deleteCategoryAction,
  deleteReelAction,
  logoutStudioAction,
  reorderCategoriesAction,
  reorderReelsAction,
  setReelStatusAction,
  updateCategoryAction,
  updateReelAction,
} from './actions';

type StudioTab = 'reels' | 'categories';
type StatusFilter = 'all' | ReelStatus;

interface ReelFormState {
  mode: 'create' | 'edit';
  id: string;
  catalogNumber: string;
  youtubeInput: string;
  title: string;
  creator: string;
  year: string;
  genre: string;
  subgenre: string;
  category: string;
  duration: string;
  curatorNote: string;
  note: string;
  status: ReelStatus;
  syncYoutubeThumbnail: boolean;
}

interface CategoryFormState {
  mode: 'create' | 'edit';
  slug: string;
  number: string;
  title: string;
  creditLabel: string;
}

function emptyReelForm(defaultCategory: string): ReelFormState {
  return {
    mode: 'create',
    id: '',
    catalogNumber: '',
    youtubeInput: '',
    title: '',
    creator: '',
    year: String(new Date().getFullYear()),
    genre: '',
    subgenre: '',
    category: defaultCategory,
    duration: '',
    curatorNote: '',
    note: '',
    status: 'draft',
    syncYoutubeThumbnail: true,
  };
}

function reelToForm(reel: StudioReel): ReelFormState {
  return {
    mode: 'edit',
    id: reel.id,
    catalogNumber: reel.catalogNumber,
    youtubeInput: reel.youtubeId,
    title: reel.title,
    creator: reel.creator,
    year: String(reel.year),
    genre: reel.genre,
    subgenre: reel.subgenre,
    category: reel.category,
    duration: reel.duration,
    curatorNote: reel.curatorNote,
    note: reel.note,
    status: reel.status,
    syncYoutubeThumbnail: false,
  };
}

function emptyCategoryForm(nextNumber: string): CategoryFormState {
  return {
    mode: 'create',
    slug: `category-${nextNumber}`,
    number: nextNumber,
    title: '',
    creditLabel: 'CREATOR',
  };
}

export function StudioDashboard({
  initialCategories,
  initialReels,
}: {
  initialCategories: StudioCategory[];
  initialReels: StudioReel[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [tab, setTab] = useState<StudioTab>('reels');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const defaultCatSlug = initialCategories[0]?.slug ?? 'category-01';
  const [reelForm, setReelForm] = useState<ReelFormState>(() => emptyReelForm(defaultCatSlug));
  const [fetchingYt, setFetchingYt] = useState(false);
  const [uploadingThumbId, setUploadingThumbId] = useState<string | null>(null);

  const nextCategoryNum = String(initialCategories.length + 1).padStart(2, '0');
  const [catForm, setCatForm] = useState<CategoryFormState>(() =>
    emptyCategoryForm(nextCategoryNum),
  );

  const counts = useMemo(() => {
    let published = 0;
    let draft = 0;
    let archived = 0;
    for (const r of initialReels) {
      if (r.status === 'published') published += 1;
      else if (r.status === 'draft') draft += 1;
      else archived += 1;
    }
    return { published, draft, archived, total: initialReels.length };
  }, [initialReels]);

  const categoryBySlug = useMemo(
    () => new Map(initialCategories.map((c) => [c.slug, c])),
    [initialCategories],
  );
  const categoryIndexBySlug = useMemo(
    () => new Map(initialCategories.map((c, idx) => [c.slug, idx])),
    [initialCategories],
  );

  const reelCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const reel of initialReels) {
      map.set(reel.category, (map.get(reel.category) ?? 0) + 1);
    }
    return map;
  }, [initialReels]);

  const filteredReels = useMemo(
    () =>
      initialReels.filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
        return true;
      }),
    [initialReels, statusFilter, categoryFilter],
  );

  const showResult = (res: { ok: boolean; message?: string; error?: string }) => {
    if (res.ok) {
      setNotice({ kind: 'ok', text: res.message ?? 'Saved' });
      router.refresh();
    } else {
      setNotice({ kind: 'error', text: res.error ?? 'Operation failed' });
    }
  };

  const handleFetchYouTube = async () => {
    if (!reelForm.youtubeInput.trim()) {
      setNotice({ kind: 'error', text: 'Paste a YouTube URL or 11-character ID first' });
      return;
    }
    setFetchingYt(true);
    setNotice(null);
    try {
      const response = await fetch('/api/studio/youtube', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ youtubeInput: reelForm.youtubeInput }),
      });
      const json = (await response.json()) as {
        ok: boolean;
        error?: string;
        metadata?: { youtubeId: string; title: string; creator: string };
      };
      if (!response.ok || !json.ok || !json.metadata) {
        setNotice({ kind: 'error', text: json.error ?? 'Could not fetch YouTube details' });
        return;
      }
      const { youtubeId, title, creator } = json.metadata;
      setReelForm((prev) => ({
        ...prev,
        youtubeInput: youtubeId,
        title: prev.title || title,
        creator: prev.creator || creator,
      }));
      setNotice({ kind: 'ok', text: `Loaded metadata for ${youtubeId}` });
    } catch {
      setNotice({ kind: 'error', text: 'Network error while contacting YouTube' });
    } finally {
      setFetchingYt(false);
    }
  };

  const handleSaveReel = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    const fd = new FormData();
    fd.set('id', reelForm.id);
    fd.set('catalogNumber', reelForm.catalogNumber);
    fd.set('youtubeInput', reelForm.youtubeInput);
    fd.set('title', reelForm.title);
    fd.set('creator', reelForm.creator);
    fd.set('year', reelForm.year);
    fd.set('genre', reelForm.genre);
    fd.set('subgenre', reelForm.subgenre);
    fd.set('category', reelForm.category);
    fd.set('duration', reelForm.duration);
    fd.set('curatorNote', reelForm.curatorNote);
    fd.set('note', reelForm.note);
    fd.set('status', reelForm.status);
    fd.set('syncYoutubeThumbnail', reelForm.syncYoutubeThumbnail ? 'true' : 'false');

    startTransition(async () => {
      const res =
        reelForm.mode === 'create' ? await createReelAction(fd) : await updateReelAction(fd);
      showResult(res);
      if (res.ok) {
        setReelForm(emptyReelForm(reelForm.category));
      }
    });
  };

  const handleStatusChange = (reel: StudioReel, nextStatus: ReelStatus) => {
    setNotice(null);
    startTransition(async () => {
      const res = await setReelStatusAction(reel.id, nextStatus);
      showResult(res);
    });
  };

  const handleDeleteReel = (reel: StudioReel) => {
    if (!window.confirm(`Permanently delete ${reel.catalogNumber} (${reel.title})?`)) {
      return;
    }
    setNotice(null);
    startTransition(async () => {
      const res = await deleteReelAction(reel.id);
      showResult(res);
      if (res.ok && reelForm.id === reel.id) {
        setReelForm(emptyReelForm(defaultCatSlug));
      }
    });
  };

  const handleMoveReel = (reel: StudioReel, direction: -1 | 1) => {
    const siblings = initialReels.filter((r) => r.category === reel.category);
    const currentIndex = siblings.findIndex((r) => r.id === reel.id);
    const targetIndex = currentIndex + direction;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= siblings.length) return;

    const reordered = [...siblings];
    const [moved] = reordered.splice(currentIndex, 1);
    reordered.splice(targetIndex, 0, moved);

    setNotice(null);
    startTransition(async () => {
      const res = await reorderReelsAction(
        reel.category,
        reordered.map((r) => r.id),
      );
      showResult(res);
    });
  };

  const handleThumbnailUpdate = async (
    reelId: string,
    payload: { source: 'youtube' } | { source: 'upload'; file: File },
  ) => {
    setUploadingThumbId(reelId);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.set('reelId', reelId);
      fd.set('source', payload.source);
      if (payload.source === 'upload') {
        fd.set('file', payload.file);
      }
      const response = await fetch('/api/studio/thumbnails', {
        method: 'POST',
        body: fd,
      });
      const json = (await response.json()) as { ok: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setNotice({ kind: 'error', text: json.error ?? 'Could not update thumbnail' });
        return;
      }
      setNotice({ kind: 'ok', text: 'Thumbnail converted to WebP and synced to Storage' });
      router.refresh();
    } catch {
      setNotice({ kind: 'error', text: 'Network error while uploading thumbnail' });
    } finally {
      setUploadingThumbId(null);
    }
  };

  const handleSaveCategory = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    const fd = new FormData();
    fd.set('slug', catForm.slug);
    fd.set('number', catForm.number);
    fd.set('title', catForm.title);
    fd.set('creditLabel', catForm.creditLabel);

    startTransition(async () => {
      const res =
        catForm.mode === 'create' ? await createCategoryAction(fd) : await updateCategoryAction(fd);
      showResult(res);
      if (res.ok) {
        setCatForm(emptyCategoryForm(String(initialCategories.length + 2).padStart(2, '0')));
      }
    });
  };

  const handleMoveCategory = (slug: string, direction: -1 | 1) => {
    const idx = initialCategories.findIndex((c) => c.slug === slug);
    const target = idx + direction;
    if (idx < 0 || target < 0 || target >= initialCategories.length) return;
    const reordered = [...initialCategories];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(target, 0, moved);

    setNotice(null);
    startTransition(async () => {
      const res = await reorderCategoriesAction(reordered.map((c) => c.slug));
      showResult(res);
    });
  };

  const handleDeleteCategory = (cat: StudioCategory) => {
    if (!window.confirm(`Delete Category ${cat.number} (${cat.title})?`)) return;
    setNotice(null);
    startTransition(async () => {
      const res = await deleteCategoryAction(cat.slug);
      showResult(res);
    });
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-6">
        <div>
          <p className="font-meta text-xs tracking-[0.28em] text-amber uppercase">
            DRISHYAKOSH · CURATOR STUDIO
          </p>
          <h1 className="mt-1 font-display text-2xl tracking-tight text-bone">Archive Manager</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="rounded-md border border-hairline px-3.5 py-2 font-meta text-xs tracking-[0.2em] text-bone uppercase transition-colors hover:border-amber hover:text-amber"
          >
            View Live Archive ↗
          </Link>
          <form action={logoutStudioAction}>
            <button
              type="submit"
              className="rounded-md border border-hairline px-3.5 py-2 font-meta text-xs tracking-[0.2em] text-smoke uppercase transition-colors hover:border-bone hover:text-bone"
            >
              Sign Out
            </button>
          </form>
        </div>
      </header>

      <section aria-label="Archive summary" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Published', counts.published],
          ['Drafts', counts.draft],
          ['Archived', counts.archived],
          ['Categories', initialCategories.length],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg border border-hairline bg-ink-2 px-4 py-3">
            <p className="font-meta text-[0.65rem] tracking-[0.24em] text-smoke uppercase">
              {label}
            </p>
            <p className="mt-1 font-display text-2xl tabular-nums text-bone">{value}</p>
          </div>
        ))}
      </section>

      {notice && (
        <div
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={`mt-5 flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            notice.kind === 'error'
              ? 'border-cat-01/50 bg-cat-01/15 text-bone'
              : 'border-amber/40 bg-amber/10 text-bone'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="ml-4 font-meta text-xs tracking-[0.15em] text-smoke uppercase hover:text-bone"
          >
            Dismiss
          </button>
        </div>
      )}

      <nav className="mt-8 flex gap-2 border-b border-hairline" aria-label="Studio sections">
        {(['reels', 'categories'] as const).map((key) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`border-b-2 px-4 py-2.5 font-meta text-xs tracking-[0.22em] uppercase transition-colors ${
                active
                  ? 'border-amber text-bone'
                  : 'border-transparent text-smoke hover:text-bone-dim'
              }`}
            >
              {key === 'reels'
                ? `Reels (${counts.total})`
                : `Categories (${initialCategories.length})`}
            </button>
          );
        })}
      </nav>

      {tab === 'reels' ? (
        <div className="mt-8 grid gap-8 lg:grid-cols-[24rem_minmax(0,1fr)]">
          <section
            aria-label={reelForm.mode === 'create' ? 'Add Reel' : 'Edit Reel'}
            className="h-fit rounded-xl border border-hairline bg-ink-2 p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg text-bone">
                {reelForm.mode === 'create' ? 'Add Reel' : `Edit ${reelForm.catalogNumber}`}
              </h2>
              {reelForm.mode === 'edit' && (
                <button
                  type="button"
                  onClick={() => setReelForm(emptyReelForm(defaultCatSlug))}
                  className="font-meta text-xs tracking-[0.18em] text-smoke uppercase hover:text-bone"
                >
                  Cancel
                </button>
              )}
            </div>

            <form onSubmit={handleSaveReel} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="reel-yt"
                  className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                >
                  YouTube URL or ID
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="reel-yt"
                    type="text"
                    required
                    placeholder="https://youtu.be/... or 11-char ID"
                    value={reelForm.youtubeInput}
                    onChange={(e) => setReelForm({ ...reelForm, youtubeInput: e.target.value })}
                    className="min-w-0 flex-1 rounded-md border border-hairline bg-ink px-3 py-2 text-sm text-bone outline-none focus:border-amber"
                  />
                  <button
                    type="button"
                    disabled={fetchingYt}
                    onClick={handleFetchYouTube}
                    className="shrink-0 rounded-md border border-hairline px-3 py-2 font-meta text-[0.68rem] tracking-[0.16em] text-amber uppercase transition-colors hover:border-amber disabled:opacity-50"
                  >
                    {fetchingYt ? '…' : 'Fetch'}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reel-title"
                  className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                >
                  Title
                </label>
                <input
                  id="reel-title"
                  type="text"
                  required
                  maxLength={200}
                  value={reelForm.title}
                  onChange={(e) => setReelForm({ ...reelForm, title: e.target.value })}
                  className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm text-bone outline-none focus:border-amber"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reel-creator"
                    className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                  >
                    Creator
                  </label>
                  <input
                    id="reel-creator"
                    type="text"
                    required
                    maxLength={120}
                    value={reelForm.creator}
                    onChange={(e) => setReelForm({ ...reelForm, creator: e.target.value })}
                    className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm text-bone outline-none focus:border-amber"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reel-year"
                    className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                  >
                    Year
                  </label>
                  <input
                    id="reel-year"
                    type="number"
                    required
                    min={1888}
                    max={2100}
                    value={reelForm.year}
                    onChange={(e) => setReelForm({ ...reelForm, year: e.target.value })}
                    className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm tabular-nums text-bone outline-none focus:border-amber"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reel-category"
                    className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                  >
                    Category
                  </label>
                  <select
                    id="reel-category"
                    value={reelForm.category}
                    onChange={(e) => setReelForm({ ...reelForm, category: e.target.value })}
                    className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm text-bone outline-none focus:border-amber"
                  >
                    {initialCategories.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {cat.number} · {cat.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="reel-duration"
                    className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                  >
                    Runtime
                  </label>
                  <input
                    id="reel-duration"
                    type="text"
                    required
                    placeholder="8:29 or 1:12:05"
                    value={reelForm.duration}
                    onChange={(e) => setReelForm({ ...reelForm, duration: e.target.value })}
                    className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm tabular-nums text-bone outline-none focus:border-amber"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reel-genre"
                    className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                  >
                    Genre
                  </label>
                  <input
                    id="reel-genre"
                    type="text"
                    required
                    maxLength={60}
                    placeholder="Video Essay"
                    value={reelForm.genre}
                    onChange={(e) => setReelForm({ ...reelForm, genre: e.target.value })}
                    className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm text-bone outline-none focus:border-amber"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reel-subgenre"
                    className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                  >
                    Sub-genre
                  </label>
                  <input
                    id="reel-subgenre"
                    type="text"
                    maxLength={60}
                    placeholder="Optional"
                    value={reelForm.subgenre}
                    onChange={(e) => setReelForm({ ...reelForm, subgenre: e.target.value })}
                    className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm text-bone outline-none focus:border-amber"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reel-curator-note"
                  className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                >
                  Curator&apos;s Note (pull-quote)
                </label>
                <textarea
                  id="reel-curator-note"
                  rows={2}
                  maxLength={400}
                  placeholder="Required before publishing"
                  value={reelForm.curatorNote}
                  onChange={(e) => setReelForm({ ...reelForm, curatorNote: e.target.value })}
                  className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 font-quote text-sm italic text-bone outline-none focus:border-amber"
                />
              </div>

              <div>
                <label
                  htmlFor="reel-note"
                  className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                >
                  My Take (opened ticket, optional)
                </label>
                <textarea
                  id="reel-note"
                  rows={3}
                  maxLength={2000}
                  placeholder="2 to 6 lines for the opened paper panel"
                  value={reelForm.note}
                  onChange={(e) => setReelForm({ ...reelForm, note: e.target.value })}
                  className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm text-bone outline-none focus:border-amber"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reel-status"
                    className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                  >
                    Status
                  </label>
                  <select
                    id="reel-status"
                    value={reelForm.status}
                    onChange={(e) =>
                      setReelForm({ ...reelForm, status: e.target.value as ReelStatus })
                    }
                    className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm text-bone outline-none focus:border-amber"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                {reelForm.mode === 'create' && (
                  <div>
                    <label
                      htmlFor="reel-catalog"
                      className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                    >
                      Catalog # (optional)
                    </label>
                    <input
                      id="reel-catalog"
                      type="text"
                      placeholder="Auto (DK-013)"
                      value={reelForm.catalogNumber}
                      onChange={(e) => setReelForm({ ...reelForm, catalogNumber: e.target.value })}
                      className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm tabular-nums text-bone outline-none focus:border-amber"
                    />
                  </div>
                )}
              </div>

              {reelForm.mode === 'create' && (
                <label className="flex items-center gap-2.5 text-xs text-bone-dim">
                  <input
                    type="checkbox"
                    checked={reelForm.syncYoutubeThumbnail}
                    onChange={(e) =>
                      setReelForm({ ...reelForm, syncYoutubeThumbnail: e.target.checked })
                    }
                    className="h-4 w-4 accent-amber"
                  />
                  <span>Download and optimize YouTube still to WebP in Storage</span>
                </label>
              )}

              <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-md bg-amber px-4 py-2.5 font-meta text-xs tracking-[0.24em] text-ink uppercase transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {isPending ? 'Saving…' : reelForm.mode === 'create' ? 'Save Reel' : 'Update Reel'}
              </button>
            </form>
          </section>

          <section aria-label="Reel list" className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'published', 'draft', 'archived'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`rounded-md border px-3 py-1.5 font-meta text-[0.68rem] tracking-[0.18em] uppercase transition-colors ${
                      statusFilter === status
                        ? 'border-amber bg-amber/15 text-bone'
                        : 'border-hairline text-smoke hover:text-bone'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter by Category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-md border border-hairline bg-ink-2 px-3 py-1.5 text-xs text-bone outline-none focus:border-amber"
              >
                <option value="all">All Categories</option>
                {initialCategories.map((cat) => (
                  <option key={cat.slug} value={cat.slug}>
                    {cat.number} · {cat.title}
                  </option>
                ))}
              </select>
            </div>

            <ol className="mt-4 space-y-3">
              {filteredReels.length === 0 ? (
                <li className="rounded-xl border border-hairline bg-ink-2 p-8 text-center text-sm text-smoke">
                  No Reels match this filter.
                </li>
              ) : (
                filteredReels.map((reel) => {
                  const cat = categoryBySlug.get(reel.category);
                  const catIdx = categoryIndexBySlug.get(reel.category) ?? 0;
                  const spine = resolveCategorySpine(reel.category, catIdx);
                  const thumb = reel.thumbUrl ?? thumbnailUrl(reel.youtubeId, 'mq');
                  const busyThumb = uploadingThumbId === reel.id;

                  return (
                    <li
                      key={reel.id}
                      className="flex flex-col gap-4 rounded-xl border border-hairline bg-ink-2 p-4 sm:flex-row sm:items-start"
                    >
                      <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-md bg-ink sm:w-40">
                        <span
                          aria-hidden
                          className={`absolute inset-y-0 left-0 z-10 w-1.5 ${spine.chip}`}
                        />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={thumb}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-meta text-xs tracking-[0.2em] tabular-nums text-amber">
                            {reel.catalogNumber}
                          </span>
                          <span className="rounded bg-ink px-2 py-0.5 font-meta text-[0.62rem] tracking-[0.18em] text-bone-dim uppercase">
                            {reel.status}
                          </span>
                          {cat && (
                            <span className="font-meta text-[0.65rem] tracking-[0.18em] text-smoke uppercase">
                              {cat.number} {cat.title}
                            </span>
                          )}
                          {reel.thumbPath && (
                            <span className="font-meta text-[0.62rem] tracking-[0.14em] text-cat-03 uppercase">
                              WebP cached
                            </span>
                          )}
                        </div>

                        <h3 className="mt-1 font-display text-base text-bone">{reel.title}</h3>
                        <p className="text-xs text-smoke">
                          {reel.creator} · {reel.year} · {reel.genre} · {reel.duration}
                        </p>
                        {reel.curatorNote && (
                          <p className="mt-1.5 font-quote text-sm italic text-bone-dim">
                            &ldquo;{reel.curatorNote}&rdquo;
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setReelForm(reelToForm(reel))}
                            className="rounded border border-hairline px-2.5 py-1 font-meta text-[0.65rem] tracking-[0.16em] text-bone uppercase hover:border-amber"
                          >
                            Edit
                          </button>

                          {reel.status !== 'published' && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleStatusChange(reel, 'published')}
                              className="rounded border border-amber/50 px-2.5 py-1 font-meta text-[0.65rem] tracking-[0.16em] text-amber uppercase hover:bg-amber hover:text-ink"
                            >
                              Publish
                            </button>
                          )}

                          {reel.status === 'published' && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleStatusChange(reel, 'draft')}
                              className="rounded border border-hairline px-2.5 py-1 font-meta text-[0.65rem] tracking-[0.16em] text-bone-dim uppercase hover:border-bone"
                            >
                              Move to Draft
                            </button>
                          )}

                          {reel.status !== 'archived' && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleStatusChange(reel, 'archived')}
                              className="rounded border border-hairline px-2.5 py-1 font-meta text-[0.65rem] tracking-[0.16em] text-smoke uppercase hover:border-bone hover:text-bone"
                            >
                              Archive
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleMoveReel(reel, -1)}
                            aria-label={`Move ${reel.title} up in ${cat?.title ?? reel.category}`}
                            className="rounded border border-hairline px-2 py-1 font-meta text-[0.65rem] text-smoke hover:text-bone"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleMoveReel(reel, 1)}
                            aria-label={`Move ${reel.title} down in ${cat?.title ?? reel.category}`}
                            className="rounded border border-hairline px-2 py-1 font-meta text-[0.65rem] text-smoke hover:text-bone"
                          >
                            ↓
                          </button>

                          <button
                            type="button"
                            disabled={busyThumb}
                            onClick={() => handleThumbnailUpdate(reel.id, { source: 'youtube' })}
                            className="rounded border border-hairline px-2.5 py-1 font-meta text-[0.65rem] tracking-[0.14em] text-smoke uppercase hover:text-bone disabled:opacity-50"
                          >
                            {busyThumb ? 'Syncing…' : 'Sync YT Thumb'}
                          </button>

                          <label className="cursor-pointer rounded border border-hairline px-2.5 py-1 font-meta text-[0.65rem] tracking-[0.14em] text-smoke uppercase hover:text-bone">
                            <span>Upload Thumb</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/avif"
                              className="sr-only"
                              disabled={busyThumb}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  void handleThumbnailUpdate(reel.id, { source: 'upload', file });
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>

                          {reel.status !== 'published' && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleDeleteReel(reel)}
                              className="rounded border border-cat-01/40 px-2.5 py-1 font-meta text-[0.65rem] tracking-[0.14em] text-cat-01 uppercase hover:bg-cat-01 hover:text-ink"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })
              )}
            </ol>
          </section>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <section
            aria-label={catForm.mode === 'create' ? 'Add Category' : 'Edit Category'}
            className="h-fit rounded-xl border border-hairline bg-ink-2 p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg text-bone">
                {catForm.mode === 'create' ? 'Add Category' : `Edit ${catForm.slug}`}
              </h2>
              {catForm.mode === 'edit' && (
                <button
                  type="button"
                  onClick={() => setCatForm(emptyCategoryForm(nextCategoryNum))}
                  className="font-meta text-xs tracking-[0.18em] text-smoke uppercase hover:text-bone"
                >
                  Cancel
                </button>
              )}
            </div>

            <form onSubmit={handleSaveCategory} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="cat-slug"
                  className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                >
                  Slug
                </label>
                <input
                  id="cat-slug"
                  type="text"
                  required
                  disabled={catForm.mode === 'edit'}
                  value={catForm.slug}
                  onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
                  className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm text-bone outline-none focus:border-amber disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="cat-number"
                    className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                  >
                    Number
                  </label>
                  <input
                    id="cat-number"
                    type="text"
                    required
                    placeholder="05"
                    value={catForm.number}
                    onChange={(e) => setCatForm({ ...catForm, number: e.target.value })}
                    className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm tabular-nums text-bone outline-none focus:border-amber"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cat-credit"
                    className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                  >
                    Credit Label
                  </label>
                  <input
                    id="cat-credit"
                    type="text"
                    required
                    placeholder="CREATOR"
                    value={catForm.creditLabel}
                    onChange={(e) => setCatForm({ ...catForm, creditLabel: e.target.value })}
                    className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm uppercase text-bone outline-none focus:border-amber"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cat-title"
                  className="block font-meta text-[0.68rem] tracking-[0.2em] text-bone-dim uppercase"
                >
                  Title
                </label>
                <input
                  id="cat-title"
                  type="text"
                  required
                  placeholder="Architecture"
                  value={catForm.title}
                  onChange={(e) => setCatForm({ ...catForm, title: e.target.value })}
                  className="mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-sm text-bone outline-none focus:border-amber"
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="w-full rounded-md bg-amber px-4 py-2.5 font-meta text-xs tracking-[0.24em] text-ink uppercase transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {isPending
                  ? 'Saving…'
                  : catForm.mode === 'create'
                    ? 'Add Category'
                    : 'Update Category'}
              </button>
            </form>
          </section>

          <section aria-label="Category list" className="space-y-3">
            {initialCategories.map((cat, index) => {
              const spine = resolveCategorySpine(cat.slug, index);
              const reelCount = reelCountByCategory.get(cat.slug) ?? 0;
              return (
                <div
                  key={cat.slug}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-hairline bg-ink-2 p-4"
                >
                  <div className="flex items-center gap-3.5">
                    <span aria-hidden className={`h-10 w-2 rounded-full ${spine.chip}`} />
                    <div>
                      <p className="font-meta text-xs tracking-[0.22em] tabular-nums text-amber uppercase">
                        {cat.number} · {cat.slug}
                      </p>
                      <h3 className="font-display text-base text-bone">{cat.title}</h3>
                      <p className="text-xs text-smoke">
                        Credit label: {cat.creditLabel} · {reelCount}{' '}
                        {reelCount === 1 ? 'Reel' : 'Reels'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCatForm({
                          mode: 'edit',
                          slug: cat.slug,
                          number: cat.number,
                          title: cat.title,
                          creditLabel: cat.creditLabel,
                        })
                      }
                      className="rounded border border-hairline px-2.5 py-1 font-meta text-[0.65rem] tracking-[0.16em] text-bone uppercase hover:border-amber"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isPending || index === 0}
                      onClick={() => handleMoveCategory(cat.slug, -1)}
                      aria-label={`Move ${cat.title} up`}
                      className="rounded border border-hairline px-2 py-1 font-meta text-[0.65rem] text-smoke hover:text-bone disabled:opacity-40"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={isPending || index === initialCategories.length - 1}
                      onClick={() => handleMoveCategory(cat.slug, 1)}
                      aria-label={`Move ${cat.title} down`}
                      className="rounded border border-hairline px-2 py-1 font-meta text-[0.65rem] text-smoke hover:text-bone disabled:opacity-40"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      disabled={isPending || reelCount > 0}
                      title={
                        reelCount > 0 ? 'Move or delete Reels in this Category first' : undefined
                      }
                      onClick={() => handleDeleteCategory(cat)}
                      className="rounded border border-cat-01/40 px-2.5 py-1 font-meta text-[0.65rem] tracking-[0.14em] text-cat-01 uppercase hover:bg-cat-01 hover:text-ink disabled:opacity-35"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
}
