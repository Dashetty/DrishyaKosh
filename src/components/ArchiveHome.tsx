'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { TitleCard } from '@/components/TitleCard';
import { Prelude } from '@/components/Prelude';
import { ReelIndex } from '@/components/ReelIndex';
import { Footer } from '@/components/Footer';
import type { Category, Video } from '@/types';

const CATEGORY_EVENT = 'dk:category-change';

function subscribeToCategoryParam(callback: () => void) {
  window.addEventListener('popstate', callback);
  window.addEventListener(CATEGORY_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(CATEGORY_EVENT, callback);
  };
}

function readCategoryParam(): string | null {
  return new URLSearchParams(window.location.search).get('category');
}

function readServerCategoryParam(): string | null {
  return null;
}

/**
 * The page composition: intro panel → opening card → the video list → footer.
 * Selection state lives here so the header tabs and ?category= deep links
 * drive the same filter, with no scroll gliding.
 */
export function ArchiveHome({ categories, videos }: { categories: Category[]; videos: Video[] }) {
  const activeSlug = useSyncExternalStore(
    subscribeToCategoryParam,
    readCategoryParam,
    readServerCategoryParam,
  );

  const active = useMemo(
    () => (activeSlug ? (categories.find((c) => c.slug === activeSlug) ?? null) : null),
    [activeSlug, categories],
  );

  const chooseCategory = useCallback((category: Category | null) => {
    history.replaceState(
      null,
      '',
      category ? `?category=${encodeURIComponent(category.slug)}` : window.location.pathname,
    );
    window.dispatchEvent(new Event(CATEGORY_EVENT));
  }, []);

  const shown = useMemo(
    () => (active ? videos.filter((v) => v.category === active.slug) : videos),
    [active, videos],
  );

  return (
    <>
      <Prelude />
      <TitleCard reelCount={videos.length} categoryCount={categories.length} />
      <main>
        <ReelIndex
          categories={categories}
          videos={shown}
          category={active}
          onPickCategory={chooseCategory}
        />
      </main>
      <Footer />
    </>
  );
}
