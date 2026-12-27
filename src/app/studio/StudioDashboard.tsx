'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MAX_THUMBNAIL_BYTES } from '@/lib/backend/validation';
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

type StudioOpState =
  | { kind: 'idle' }
  | { kind: 'fetching-yt'; requestId: number }
  | { kind: 'saving-reel' }
  | { kind: 'mutating-reel'; reelId: string }
  | { kind: 'uploading-thumb'; reelId: string }
  | { kind: 'saving-category' }
  | { kind: 'mutating-category'; slug: string };

interface YouTubeMetadata {
  youtubeId: string;
  title: string;
  creator: string;
}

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

function computeNextCategoryNumber(categories: StudioCategory[], extraNumber?: string): string {
  let maxNum = 0;
  for (const cat of categories) {
    const parsed = Number.parseInt(cat.number, 10);
    if (Number.isFinite(parsed) && parsed > maxNum) {
      maxNum = parsed;
    }
  }
  if (extraNumber) {
    const parsedExtra = Number.parseInt(extraNumber, 10);
    if (Number.isFinite(parsedExtra) && parsedExtra > maxNum) {
      maxNum = parsedExtra;
    }
  }
  return String(maxNum + 1).padStart(2, '0');
}

const INPUT_CLASS =
  'mt-1.5 w-full rounded-md border border-hairline bg-ink px-3 py-2 text-base text-bone focus:border-amber focus-visible:ring-2 focus-visible:ring-amber focus-visible:outline-none sm:text-sm';
const FOCUS_RING_CLASS =
  'focus-visible:ring-2 focus-visible:ring-amber focus-visible:outline-none';

interface ReelFormPanelProps {
  initialForm: ReelFormState;
  categories: StudioCategory[];
  isFetchingYt: boolean;
  isSaving: boolean;
  onFetchYouTube: (youtubeInput: string) => Promise<YouTubeMetadata | null>;
  onSaveReel: (form: ReelFormState) => Promise<void>;
  onCancelEdit: () => void;
}

const ReelFormPanel = memo(function ReelFormPanel({
  initialForm,
  categories,
  isFetchingYt,
  isSaving,
  onFetchYouTube,
  onSaveReel,
  onCancelEdit,
}: ReelFormPanelProps) {
  const [form, setForm] = useState<ReelFormState>(() => initialForm);

  const handleFetchClick = async () => {
    const metadata = await onFetchYouTube(form.youtubeInput);
    if (!metadata) return;
    setForm((prev) => ({
      ...prev,
      youtubeInput: metadata.youtubeId,
      title: prev.title || metadata.title,
      creator: prev.creator || metadata.creator,
    }));
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onSaveReel(form);
  };

  return (
    <section
      aria-label={form.mode === 'create' ? 'Add Reel' : 'Edit Reel'}
      className="h-fit rounded-xl border border-hairline bg-ink-2 p-6"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg text-bone">
          {form.mode === 'create' ? 'Add Reel' : `Edit ${form.catalogNumber}`}
        </h2>
        {form.mode === 'edit' && (
          <button
            type="button"
            onClick={onCancelEdit}
            className={`rounded font-meta text-xs tracking-[0.18em] text-smoke uppercase hover:text-bone ${FOCUS_RING_CLASS}`}
          >
            Cancel
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="reel-yt"
            className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
          >
            YouTube URL or ID
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="reel-yt"
              type="text"
              required
              spellCheck={false}
              placeholder="https://youtu.be/… or 11-char ID"
              value={form.youtubeInput}
              onChange={(e) => setForm((prev) => ({ ...prev, youtubeInput: e.target.value }))}
              className={`min-w-0 flex-1 rounded-md border border-hairline bg-ink px-3 py-2 text-base text-bone focus:border-amber sm:text-sm ${FOCUS_RING_CLASS}`}
            />
            <button
              type="button"
              disabled={isFetchingYt || isSaving}
              onClick={() => void handleFetchClick()}
              className={`shrink-0 rounded-md border border-hairline px-3 py-2 font-meta text-xs tracking-[0.16em] text-amber uppercase transition-colors hover:border-amber disabled:opacity-50 ${FOCUS_RING_CLASS}`}
            >
              {isFetchingYt ? '…' : 'Fetch'}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="reel-title"
            className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
          >
            Title
          </label>
          <input
            id="reel-title"
            type="text"
            required
            maxLength={200}
            value={form.title}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="reel-creator"
              className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
            >
              Creator
            </label>
            <input
              id="reel-creator"
              type="text"
              required
              maxLength={120}
              value={form.creator}
              onChange={(e) => setForm((prev) => ({ ...prev, creator: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label
              htmlFor="reel-year"
              className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
            >
              Year
            </label>
            <input
              id="reel-year"
              type="number"
              required
              min={1888}
              max={2100}
              value={form.year}
              onChange={(e) => setForm((prev) => ({ ...prev, year: e.target.value }))}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="reel-category"
              className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
            >
              Category
            </label>
            <select
              id="reel-category"
              value={form.category}
              onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
              className={INPUT_CLASS}
            >
              {categories.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.number} · {cat.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="reel-duration"
              className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
            >
              Runtime
            </label>
            <input
              id="reel-duration"
              type="text"
              required
              placeholder="8:29 or 1:12:05"
              value={form.duration}
              onChange={(e) => setForm((prev) => ({ ...prev, duration: e.target.value }))}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="reel-genre"
              className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
            >
              Genre
            </label>
            <input
              id="reel-genre"
              type="text"
              required
              maxLength={60}
              placeholder="Video Essay"
              value={form.genre}
              onChange={(e) => setForm((prev) => ({ ...prev, genre: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label
              htmlFor="reel-subgenre"
              className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
            >
              Sub-genre
            </label>
            <input
              id="reel-subgenre"
              type="text"
              maxLength={60}
              placeholder="Optional"
              value={form.subgenre}
              onChange={(e) => setForm((prev) => ({ ...prev, subgenre: e.target.value }))}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="reel-curator-note"
            className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
          >
            Curator&apos;s Note (pull-quote)
          </label>
          <textarea
            id="reel-curator-note"
            rows={2}
            maxLength={400}
            placeholder="Required before publishing"
            value={form.curatorNote}
            onChange={(e) => setForm((prev) => ({ ...prev, curatorNote: e.target.value }))}
            className={`${INPUT_CLASS} font-quote italic`}
          />
        </div>

        <div>
          <label
            htmlFor="reel-note"
            className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
          >
            My Take (opened ticket, optional)
          </label>
          <textarea
            id="reel-note"
            rows={3}
            maxLength={2000}
            placeholder="2 to 6 lines for the opened paper panel"
            value={form.note}
            onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
            className={INPUT_CLASS}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="reel-status"
              className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
            >
              Status
            </label>
            <select
              id="reel-status"
              value={form.status}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, status: e.target.value as ReelStatus }))
              }
              className={INPUT_CLASS}
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          {form.mode === 'create' && (
            <div>
              <label
                htmlFor="reel-catalog"
                className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
              >
                Catalog # (optional)
              </label>
              <input
                id="reel-catalog"
                type="text"
                spellCheck={false}
                placeholder="Auto (DK-013)"
                value={form.catalogNumber}
                onChange={(e) => setForm((prev) => ({ ...prev, catalogNumber: e.target.value }))}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          )}
        </div>

        {form.mode === 'create' && (
          <label className="flex items-center gap-2.5 text-xs text-bone-dim">
            <input
              type="checkbox"
              checked={form.syncYoutubeThumbnail}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, syncYoutubeThumbnail: e.target.checked }))
              }
              className={`h-4 w-4 accent-amber ${FOCUS_RING_CLASS}`}
            />
            <span>Download and optimize YouTube still to WebP in Storage</span>
          </label>
        )}

        <button
          type="submit"
          disabled={isSaving}
          className={`w-full rounded-md bg-amber px-4 py-2.5 font-meta text-xs tracking-[0.24em] text-ink uppercase transition-opacity hover:opacity-90 disabled:opacity-50 ${FOCUS_RING_CLASS}`}
        >
          {isSaving ? 'Saving…' : form.mode === 'create' ? 'Save Reel' : 'Update Reel'}
        </button>
      </form>
    </section>
  );
});

interface ReelListItemProps {
  reel: StudioReel;
  category: StudioCategory | undefined;
  categoryIndex: number;
  isMutating: boolean;
  isUploadingAnyThumb: boolean;
  isBusyThisThumb: boolean;
  onEdit: (reel: StudioReel) => void;
  onStatusChange: (reel: StudioReel, nextStatus: ReelStatus) => void;
  onMove: (reel: StudioReel, direction: -1 | 1) => void;
  onDelete: (reel: StudioReel) => void;
  onThumbUpdate: (
    reelId: string,
    payload: { source: 'youtube' } | { source: 'upload'; file: File },
  ) => Promise<void>;
}

const ReelListItem = memo(function ReelListItem({
  reel,
  category,
  categoryIndex,
  isMutating,
  isUploadingAnyThumb,
  isBusyThisThumb,
  onEdit,
  onStatusChange,
  onMove,
  onDelete,
  onThumbUpdate,
}: ReelListItemProps) {
  const spine = resolveCategorySpine(reel.category, categoryIndex);
  const thumb = reel.thumbUrl ?? thumbnailUrl(reel.youtubeId, 'mq');

  return (
    <li className="flex flex-col gap-4 rounded-xl border border-hairline bg-ink-2 p-4 sm:flex-row sm:items-start">
      <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-md bg-ink sm:w-40">
        <span aria-hidden className={`absolute inset-y-0 left-0 z-10 w-1.5 ${spine.chip}`} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={thumb}
          alt=""
          width={320}
          height={180}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-meta text-xs tracking-[0.2em] tabular-nums text-amber">
            {reel.catalogNumber}
          </span>
          <span className="rounded bg-ink px-2 py-0.5 font-meta text-xs tracking-[0.18em] text-bone-dim uppercase">
            {reel.status}
          </span>
          {category && (
            <span className="font-meta text-xs tracking-[0.18em] text-smoke uppercase">
              {category.number} {category.title}
            </span>
          )}
          {reel.thumbPath && (
            <span className="font-meta text-xs tracking-[0.14em] text-cat-03 uppercase">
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
            onClick={() => onEdit(reel)}
            className={`rounded border border-hairline px-2.5 py-1 font-meta text-xs tracking-[0.16em] text-bone uppercase hover:border-amber ${FOCUS_RING_CLASS}`}
          >
            Edit
          </button>

          {reel.status !== 'published' && (
            <button
              type="button"
              disabled={isMutating}
              onClick={() => onStatusChange(reel, 'published')}
              className={`rounded border border-amber/50 px-2.5 py-1 font-meta text-xs tracking-[0.16em] text-amber uppercase hover:bg-amber hover:text-ink disabled:opacity-50 ${FOCUS_RING_CLASS}`}
            >
              Publish
            </button>
          )}

          {reel.status === 'published' && (
            <button
              type="button"
              disabled={isMutating}
              onClick={() => onStatusChange(reel, 'draft')}
              className={`rounded border border-hairline px-2.5 py-1 font-meta text-xs tracking-[0.16em] text-bone-dim uppercase hover:border-bone disabled:opacity-50 ${FOCUS_RING_CLASS}`}
            >
              Move to Draft
            </button>
          )}

          {reel.status !== 'archived' && (
            <button
              type="button"
              disabled={isMutating}
              onClick={() => onStatusChange(reel, 'archived')}
              className={`rounded border border-hairline px-2.5 py-1 font-meta text-xs tracking-[0.16em] text-smoke uppercase hover:border-bone hover:text-bone disabled:opacity-50 ${FOCUS_RING_CLASS}`}
            >
              Archive
            </button>
          )}

          <button
            type="button"
            disabled={isMutating}
            onClick={() => onMove(reel, -1)}
            aria-label={`Move ${reel.title} up in ${category?.title ?? reel.category}`}
            className={`rounded border border-hairline px-2 py-1 font-meta text-xs text-smoke hover:text-bone disabled:opacity-50 ${FOCUS_RING_CLASS}`}
          >
            ↑
          </button>
          <button
            type="button"
            disabled={isMutating}
            onClick={() => onMove(reel, 1)}
            aria-label={`Move ${reel.title} down in ${category?.title ?? reel.category}`}
            className={`rounded border border-hairline px-2 py-1 font-meta text-xs text-smoke hover:text-bone disabled:opacity-50 ${FOCUS_RING_CLASS}`}
          >
            ↓
          </button>

          <button
            type="button"
            disabled={isUploadingAnyThumb || isMutating}
            onClick={() => void onThumbUpdate(reel.id, { source: 'youtube' })}
            className={`rounded border border-hairline px-2.5 py-1 font-meta text-xs tracking-[0.14em] text-smoke uppercase hover:text-bone disabled:opacity-50 ${FOCUS_RING_CLASS}`}
          >
            {isBusyThisThumb ? 'Syncing…' : 'Sync YT Thumb'}
          </button>

          <label className="cursor-pointer rounded border border-hairline px-2.5 py-1 font-meta text-xs tracking-[0.14em] text-smoke uppercase focus-within:ring-2 focus-within:ring-amber hover:text-bone">
            <span>Upload Thumb</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="sr-only"
              disabled={isUploadingAnyThumb || isMutating}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void onThumbUpdate(reel.id, { source: 'upload', file });
                }
                e.target.value = '';
              }}
            />
          </label>

          {reel.status !== 'published' && (
            <button
              type="button"
              disabled={isMutating}
              onClick={() => onDelete(reel)}
              className={`rounded border border-cat-01/40 px-2.5 py-1 font-meta text-xs tracking-[0.14em] text-cat-01 uppercase hover:bg-cat-01 hover:text-ink disabled:opacity-50 ${FOCUS_RING_CLASS}`}
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </li>
  );
});

interface CategoryFormPanelProps {
  initialForm: CategoryFormState;
  isSaving: boolean;
  onSaveCategory: (form: CategoryFormState) => Promise<void>;
  onCancelEdit: () => void;
}

const CategoryFormPanel = memo(function CategoryFormPanel({
  initialForm,
  isSaving,
  onSaveCategory,
  onCancelEdit,
}: CategoryFormPanelProps) {
  const [form, setForm] = useState<CategoryFormState>(() => initialForm);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onSaveCategory(form);
  };

  return (
    <section
      aria-label={form.mode === 'create' ? 'Add Category' : 'Edit Category'}
      className="h-fit rounded-xl border border-hairline bg-ink-2 p-6"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg text-bone">
          {form.mode === 'create' ? 'Add Category' : `Edit ${form.slug}`}
        </h2>
        {form.mode === 'edit' && (
          <button
            type="button"
            onClick={onCancelEdit}
            className={`rounded font-meta text-xs tracking-[0.18em] text-smoke uppercase hover:text-bone ${FOCUS_RING_CLASS}`}
          >
            Cancel
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="cat-slug"
            className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
          >
            Slug
          </label>
          <input
            id="cat-slug"
            type="text"
            required
            spellCheck={false}
            disabled={form.mode === 'edit'}
            value={form.slug}
            onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value }))}
            className={`${INPUT_CLASS} disabled:opacity-60`}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="cat-number"
              className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
            >
              Number
            </label>
            <input
              id="cat-number"
              type="text"
              required
              placeholder="05"
              value={form.number}
              onChange={(e) => setForm((prev) => ({ ...prev, number: e.target.value }))}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
          <div>
            <label
              htmlFor="cat-credit"
              className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
            >
              Credit Label
            </label>
            <input
              id="cat-credit"
              type="text"
              required
              placeholder="CREATOR"
              value={form.creditLabel}
              onChange={(e) => setForm((prev) => ({ ...prev, creditLabel: e.target.value }))}
              className={`${INPUT_CLASS} uppercase`}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="cat-title"
            className="block font-meta text-xs tracking-[0.2em] text-bone-dim uppercase"
          >
            Title
          </label>
          <input
            id="cat-title"
            type="text"
            required
            placeholder="Architecture"
            value={form.title}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            className={INPUT_CLASS}
          />
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className={`w-full rounded-md bg-amber px-4 py-2.5 font-meta text-xs tracking-[0.24em] text-ink uppercase transition-opacity hover:opacity-90 disabled:opacity-50 ${FOCUS_RING_CLASS}`}
        >
          {isSaving ? 'Saving…' : form.mode === 'create' ? 'Add Category' : 'Update Category'}
        </button>
      </form>
    </section>
  );
});

export function StudioDashboard({
  initialCategories,
  initialReels,
}: {
  initialCategories: StudioCategory[];
  initialReels: StudioReel[];
}) {
  const router = useRouter();

  const [opState, setOpState] = useState<StudioOpState>({ kind: 'idle' });
  const [tab, setTab] = useState<StudioTab>('reels');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const defaultCatSlug = initialCategories[0]?.slug ?? 'category-01';
  const [reelFormSeed, setReelFormSeed] = useState<{ key: number; initial: ReelFormState }>(() => ({
    key: 0,
    initial: emptyReelForm(defaultCatSlug),
  }));

  const nextCategoryNum = useMemo(
    () => computeNextCategoryNumber(initialCategories),
    [initialCategories],
  );
  const [catFormSeed, setCatFormSeed] = useState<{ key: number; initial: CategoryFormState }>(
    () => ({
      key: 0,
      initial: emptyCategoryForm(nextCategoryNum),
    }),
  );

  const ytAbortRef = useRef<AbortController | null>(null);
  const fetchSeqRef = useRef(0);

  const abortYouTubeFetch = useCallback(() => {
    if (ytAbortRef.current) {
      ytAbortRef.current.abort();
      ytAbortRef.current = null;
    }
    fetchSeqRef.current += 1;
    setOpState((prev) => (prev.kind === 'fetching-yt' ? { kind: 'idle' } : prev));
  }, []);

  useEffect(() => {
    return () => {
      if (ytAbortRef.current) {
        ytAbortRef.current.abort();
        ytAbortRef.current = null;
      }
      fetchSeqRef.current += 1;
    };
  }, []);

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

  const showResult = useCallback(
    (res: { ok: boolean; message?: string; error?: string }) => {
      if (res.ok) {
        setNotice({ kind: 'ok', text: res.message ?? 'Saved' });
        router.refresh();
      } else {
        setNotice({ kind: 'error', text: res.error ?? 'Operation failed' });
      }
    },
    [router],
  );

  const handleFetchYouTube = useCallback(
    async (youtubeInput: string): Promise<YouTubeMetadata | null> => {
      if (!youtubeInput.trim()) {
        setNotice({ kind: 'error', text: 'Paste a YouTube URL or 11-character ID first' });
        return null;
      }

      if (ytAbortRef.current) {
        ytAbortRef.current.abort();
      }
      const controller = new AbortController();
      ytAbortRef.current = controller;
      const requestId = fetchSeqRef.current + 1;
      fetchSeqRef.current = requestId;

      setOpState({ kind: 'fetching-yt', requestId });
      setNotice(null);

      try {
        const response = await fetch('/api/studio/youtube', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ youtubeInput }),
          signal: controller.signal,
        });
        if (controller.signal.aborted || fetchSeqRef.current !== requestId) {
          return null;
        }
        const json = (await response.json()) as {
          ok: boolean;
          error?: string;
          metadata?: YouTubeMetadata;
        };
        if (controller.signal.aborted || fetchSeqRef.current !== requestId) {
          return null;
        }
        if (!response.ok || !json.ok || !json.metadata) {
          setNotice({ kind: 'error', text: json.error ?? 'Could not fetch YouTube details' });
          return null;
        }
        setNotice({ kind: 'ok', text: `Loaded metadata for ${json.metadata.youtubeId}` });
        return json.metadata;
      } catch (error) {
        if (
          (error instanceof DOMException && error.name === 'AbortError') ||
          controller.signal.aborted ||
          fetchSeqRef.current !== requestId
        ) {
          return null;
        }
        setNotice({ kind: 'error', text: 'Network error while contacting YouTube' });
        return null;
      } finally {
        if (ytAbortRef.current === controller) {
          ytAbortRef.current = null;
        }
        if (fetchSeqRef.current === requestId) {
          setOpState((prev) =>
            prev.kind === 'fetching-yt' && prev.requestId === requestId ? { kind: 'idle' } : prev,
          );
        }
      }
    },
    [],
  );

  const handleSaveReel = useCallback(
    async (form: ReelFormState) => {
      abortYouTubeFetch();
      setNotice(null);
      setOpState({ kind: 'saving-reel' });
      try {
        const fd = new FormData();
        fd.set('id', form.id);
        fd.set('catalogNumber', form.catalogNumber);
        fd.set('youtubeInput', form.youtubeInput);
        fd.set('title', form.title);
        fd.set('creator', form.creator);
        fd.set('year', form.year);
        fd.set('genre', form.genre);
        fd.set('subgenre', form.subgenre);
        fd.set('category', form.category);
        fd.set('duration', form.duration);
        fd.set('curatorNote', form.curatorNote);
        fd.set('note', form.note);
        fd.set('status', form.status);
        fd.set('syncYoutubeThumbnail', form.syncYoutubeThumbnail ? 'true' : 'false');

        const res = form.mode === 'create' ? await createReelAction(fd) : await updateReelAction(fd);
        showResult(res);
        if (res.ok) {
          setReelFormSeed((prev) => ({
            key: prev.key + 1,
            initial: emptyReelForm(form.category),
          }));
        }
      } catch {
        setNotice({ kind: 'error', text: 'Network error while saving Reel' });
      } finally {
        setOpState({ kind: 'idle' });
      }
    },
    [abortYouTubeFetch, showResult],
  );

  const handleEditReel = useCallback(
    (reel: StudioReel) => {
      abortYouTubeFetch();
      setReelFormSeed((prev) => ({
        key: prev.key + 1,
        initial: reelToForm(reel),
      }));
    },
    [abortYouTubeFetch],
  );

  const handleCancelEditReel = useCallback(() => {
    abortYouTubeFetch();
    setReelFormSeed((prev) => ({
      key: prev.key + 1,
      initial: emptyReelForm(defaultCatSlug),
    }));
  }, [abortYouTubeFetch, defaultCatSlug]);

  const handleStatusChange = useCallback(
    async (reel: StudioReel, nextStatus: ReelStatus) => {
      setNotice(null);
      setOpState({ kind: 'mutating-reel', reelId: reel.id });
      try {
        const res = await setReelStatusAction(reel.id, nextStatus);
        showResult(res);
      } catch {
        setNotice({ kind: 'error', text: 'Network error while updating Reel status' });
      } finally {
        setOpState({ kind: 'idle' });
      }
    },
    [showResult],
  );

  const handleDeleteReel = useCallback(
    async (reel: StudioReel) => {
      if (!window.confirm(`Permanently delete ${reel.catalogNumber} (${reel.title})?`)) {
        return;
      }
      setNotice(null);
      setOpState({ kind: 'mutating-reel', reelId: reel.id });
      try {
        const res = await deleteReelAction(reel.id);
        showResult(res);
        if (res.ok && reelFormSeed.initial.id === reel.id) {
          setReelFormSeed((prev) => ({
            key: prev.key + 1,
            initial: emptyReelForm(defaultCatSlug),
          }));
        }
      } catch {
        setNotice({ kind: 'error', text: 'Network error while deleting Reel' });
      } finally {
        setOpState({ kind: 'idle' });
      }
    },
    [defaultCatSlug, reelFormSeed.initial.id, showResult],
  );

  const handleMoveReel = useCallback(
    async (reel: StudioReel, direction: -1 | 1) => {
      const siblings = initialReels.filter((r) => r.category === reel.category);
      const currentIndex = siblings.findIndex((r) => r.id === reel.id);
      const targetIndex = currentIndex + direction;
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= siblings.length) return;

      const reordered = [...siblings];
      const [moved] = reordered.splice(currentIndex, 1);
      reordered.splice(targetIndex, 0, moved);

      setNotice(null);
      setOpState({ kind: 'mutating-reel', reelId: reel.id });
      try {
        const res = await reorderReelsAction(
          reel.category,
          reordered.map((r) => r.id),
        );
        showResult(res);
      } catch {
        setNotice({ kind: 'error', text: 'Network error while reordering Reels' });
      } finally {
        setOpState({ kind: 'idle' });
      }
    },
    [initialReels, showResult],
  );

  const handleThumbnailUpdate = useCallback(
    async (
      reelId: string,
      payload: { source: 'youtube' } | { source: 'upload'; file: File },
    ) => {
      setOpState({ kind: 'uploading-thumb', reelId });
      setNotice(null);
      try {
        const fd = new FormData();
        fd.set('reelId', reelId);
        fd.set('source', payload.source);
        if (payload.source === 'upload') {
          if (payload.file.size === 0 || payload.file.size > MAX_THUMBNAIL_BYTES) {
            setNotice({
              kind: 'error',
              text: 'Image must be non-empty and 4 MB or smaller (Vercel upload limit)',
            });
            return;
          }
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
        setOpState({ kind: 'idle' });
      }
    },
    [router],
  );

  const handleSaveCategory = useCallback(
    async (form: CategoryFormState) => {
      setNotice(null);
      setOpState({ kind: 'saving-category' });
      try {
        const fd = new FormData();
        fd.set('slug', form.slug);
        fd.set('number', form.number);
        fd.set('title', form.title);
        fd.set('creditLabel', form.creditLabel);

        const res =
          form.mode === 'create' ? await createCategoryAction(fd) : await updateCategoryAction(fd);
        showResult(res);
        if (res.ok) {
          const nextNum =
            form.mode === 'create'
              ? computeNextCategoryNumber(initialCategories, res.data?.number ?? form.number)
              : computeNextCategoryNumber(initialCategories);
          setCatFormSeed((prev) => ({
            key: prev.key + 1,
            initial: emptyCategoryForm(nextNum),
          }));
        }
      } catch {
        setNotice({ kind: 'error', text: 'Network error while saving Category' });
      } finally {
        setOpState({ kind: 'idle' });
      }
    },
    [initialCategories, showResult],
  );

  const handleCancelEditCategory = useCallback(() => {
    setCatFormSeed((prev) => ({
      key: prev.key + 1,
      initial: emptyCategoryForm(nextCategoryNum),
    }));
  }, [nextCategoryNum]);

  const handleMoveCategory = useCallback(
    async (slug: string, direction: -1 | 1) => {
      const idx = initialCategories.findIndex((c) => c.slug === slug);
      const target = idx + direction;
      if (idx < 0 || target < 0 || target >= initialCategories.length) return;
      const reordered = [...initialCategories];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(target, 0, moved);

      setNotice(null);
      setOpState({ kind: 'mutating-category', slug });
      try {
        const res = await reorderCategoriesAction(reordered.map((c) => c.slug));
        showResult(res);
      } catch {
        setNotice({ kind: 'error', text: 'Network error while reordering Categories' });
      } finally {
        setOpState({ kind: 'idle' });
      }
    },
    [initialCategories, showResult],
  );

  const handleDeleteCategory = useCallback(
    async (cat: StudioCategory) => {
      if (!window.confirm(`Delete Category ${cat.number} (${cat.title})?`)) return;
      setNotice(null);
      setOpState({ kind: 'mutating-category', slug: cat.slug });
      try {
        const res = await deleteCategoryAction(cat.slug);
        showResult(res);
      } catch {
        setNotice({ kind: 'error', text: 'Network error while deleting Category' });
      } finally {
        setOpState({ kind: 'idle' });
      }
    },
    [showResult],
  );

  const handleTabChange = (nextTab: StudioTab) => {
    if (nextTab === tab) return;
    abortYouTubeFetch();
    setTab(nextTab);
  };

  const isFetchingYt = opState.kind === 'fetching-yt';
  const isSavingReel = opState.kind === 'saving-reel';
  const isSavingCategory = opState.kind === 'saving-category';
  const isMutating =
    opState.kind === 'saving-reel' ||
    opState.kind === 'mutating-reel' ||
    opState.kind === 'saving-category' ||
    opState.kind === 'mutating-category';
  const isUploadingAnyThumb = opState.kind === 'uploading-thumb';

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
            className={`rounded-md border border-hairline px-3.5 py-2 font-meta text-xs tracking-[0.2em] text-bone uppercase transition-colors hover:border-amber hover:text-amber ${FOCUS_RING_CLASS}`}
          >
            View Live Archive ↗
          </Link>
          <form action={logoutStudioAction}>
            <button
              type="submit"
              className={`rounded-md border border-hairline px-3.5 py-2 font-meta text-xs tracking-[0.2em] text-smoke uppercase transition-colors hover:border-bone hover:text-bone ${FOCUS_RING_CLASS}`}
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
            <p className="font-meta text-xs tracking-[0.24em] text-smoke uppercase">{label}</p>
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
            className={`ml-4 rounded font-meta text-xs tracking-[0.15em] text-smoke uppercase hover:text-bone ${FOCUS_RING_CLASS}`}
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
              aria-pressed={active}
              aria-current={active ? 'page' : undefined}
              onClick={() => handleTabChange(key)}
              className={`border-b-2 px-4 py-2.5 font-meta text-xs tracking-[0.22em] uppercase transition-colors ${
                active
                  ? 'border-amber text-bone'
                  : 'border-transparent text-smoke hover:text-bone-dim'
              } ${FOCUS_RING_CLASS}`}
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
          <ReelFormPanel
            key={reelFormSeed.key}
            initialForm={reelFormSeed.initial}
            categories={initialCategories}
            isFetchingYt={isFetchingYt}
            isSaving={isSavingReel}
            onFetchYouTube={handleFetchYouTube}
            onSaveReel={handleSaveReel}
            onCancelEdit={handleCancelEditReel}
          />

          <section aria-label="Reel list" className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'published', 'draft', 'archived'] as const).map((status) => {
                  const pressed = statusFilter === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={pressed}
                      onClick={() => setStatusFilter(status)}
                      className={`rounded-md border px-3 py-1.5 font-meta text-xs tracking-[0.18em] uppercase transition-colors ${
                        pressed
                          ? 'border-amber bg-amber/15 text-bone'
                          : 'border-hairline text-smoke hover:text-bone'
                      } ${FOCUS_RING_CLASS}`}
                    >
                      {status}
                    </button>
                  );
                })}
              </div>

              <select
                aria-label="Filter by Category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className={`rounded-md border border-hairline bg-ink-2 px-3 py-1.5 text-base text-bone focus:border-amber sm:text-sm ${FOCUS_RING_CLASS}`}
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
                filteredReels.map((reel) => (
                  <ReelListItem
                    key={reel.id}
                    reel={reel}
                    category={categoryBySlug.get(reel.category)}
                    categoryIndex={categoryIndexBySlug.get(reel.category) ?? 0}
                    isMutating={isMutating}
                    isUploadingAnyThumb={isUploadingAnyThumb}
                    isBusyThisThumb={
                      opState.kind === 'uploading-thumb' && opState.reelId === reel.id
                    }
                    onEdit={handleEditReel}
                    onStatusChange={handleStatusChange}
                    onMove={handleMoveReel}
                    onDelete={handleDeleteReel}
                    onThumbUpdate={handleThumbnailUpdate}
                  />
                ))
              )}
            </ol>
          </section>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <CategoryFormPanel
            key={catFormSeed.key}
            initialForm={catFormSeed.initial}
            isSaving={isSavingCategory}
            onSaveCategory={handleSaveCategory}
            onCancelEdit={handleCancelEditCategory}
          />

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
                        setCatFormSeed((prev) => ({
                          key: prev.key + 1,
                          initial: {
                            mode: 'edit',
                            slug: cat.slug,
                            number: cat.number,
                            title: cat.title,
                            creditLabel: cat.creditLabel,
                          },
                        }))
                      }
                      className={`rounded border border-hairline px-2.5 py-1 font-meta text-xs tracking-[0.16em] text-bone uppercase hover:border-amber ${FOCUS_RING_CLASS}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isMutating || index === 0}
                      onClick={() => void handleMoveCategory(cat.slug, -1)}
                      aria-label={`Move ${cat.title} up`}
                      className={`rounded border border-hairline px-2 py-1 font-meta text-xs text-smoke hover:text-bone disabled:opacity-40 ${FOCUS_RING_CLASS}`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={isMutating || index === initialCategories.length - 1}
                      onClick={() => void handleMoveCategory(cat.slug, 1)}
                      aria-label={`Move ${cat.title} down`}
                      className={`rounded border border-hairline px-2 py-1 font-meta text-xs text-smoke hover:text-bone disabled:opacity-40 ${FOCUS_RING_CLASS}`}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      disabled={isMutating || reelCount > 0}
                      title={
                        reelCount > 0 ? 'Move or delete Reels in this Category first' : undefined
                      }
                      onClick={() => void handleDeleteCategory(cat)}
                      className={`rounded border border-cat-01/40 px-2.5 py-1 font-meta text-xs tracking-[0.14em] text-cat-01 uppercase hover:bg-cat-01 hover:text-ink disabled:opacity-35 ${FOCUS_RING_CLASS}`}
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
