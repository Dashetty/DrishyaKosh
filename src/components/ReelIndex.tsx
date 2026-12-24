'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Category, Video } from '@/types';
import { thumbnailUrl } from '@/types';
import { categories as defaultCategories } from '@/data/videos';
import { resolveCategorySpine } from '@/lib/reelTokens';
import { useLenisInstance } from '@/lib/smooth-scroll';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { TicketFrame } from './TicketFrame';
import './reelIndex.css';

/**
 * ReelIndex — the Archive as an uncut sheet of ticket stubs.
 *
 * The section pins while the list scrubs upward inside a clipped viewport.
 * The header never moves during the pin. Blur, opacity and a small y offset
 * are written to each row's content from the pin's single onUpdate, and the
 * coloured spine stays outside that content so it never blurs.
 *
 * The Reel Mark lives in this header, one instance in flow.
 */

const FADE_ZONE = 0.26;
const MAX_BLUR = 2.4;
const MIN_OPACITY = 0.5;
const MAX_OFFSET_Y = 8;
const MAX_SCALE_DROP = 0.03;
const FADE_EXPONENT = 1.75;

type CachedRow = {
  el: HTMLElement;
  top: number;
  height: number;
  setBlur: (value: number) => void;
  setOpacity: (value: number) => void;
  setY: (value: number) => void;
  setScale: (value: number) => void;
  last: number;
  active: boolean;
};

function ReelRow({
  video,
  index,
  category,
  categoryIndex,
  onOpen,
  onFocus,
}: {
  video: Video;
  index: number;
  category: Category;
  categoryIndex: number;
  onOpen: (index: number) => void;
  onFocus: (index: number) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const spine = resolveCategorySpine(video.category, categoryIndex);

  // The preview is invisible until the row is hovered or focused, so loading
  // stills for every row on page load was pure waste. On hover/focus intent,
  // warm both the hover peek AND the full modal ticket still so clicking opens
  // the Ticket with zero image-decode stutter.
  const armPreview = () => {
    setPreview((current) => current ?? video.thumbUrl ?? thumbnailUrl(video.youtubeId, 'mq'));
    if (typeof window !== 'undefined') {
      const fullSrc = video.thumbUrl ?? thumbnailUrl(video.youtubeId, 'maxres');
      const preloader = new window.Image();
      preloader.decoding = 'async';
      preloader.src = fullSrc;
    }
  };

  return (
    <li>
      <button
        type="button"
        data-ri-row=""
        onClick={() => onOpen(index)}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') armPreview();
        }}
        onFocus={(e) => {
          armPreview();
          if (e.currentTarget.matches(':focus-visible')) onFocus(index);
        }}
        aria-label={`Open ticket for ${video.title}, ${video.creator}`}
        style={
          {
            '--ri-accent': spine.cssVar,
            '--ri-index': index,
          } as CSSProperties
        }
        className="ri-row group hover:bg-bone/[0.045] focus-visible:bg-bone/[0.045] active:bg-bone/[0.08]"
      >
        <span
          aria-hidden
          data-ri-bar=""
          className={`ri-bar w-[18px] shrink-0 transition-[width] duration-[240ms] ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:w-[24px] group-focus-visible:w-[24px] ${spine.chip}`}
        />

        <span data-ri-content="" className="ri-content">
          <span className="ri-num">{video.catalogNumber}</span>

          <span className="ri-title-group">
            <span
              className="ri-nudge font-display transition-transform duration-[240ms] ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-[3px] group-focus-visible:translate-x-[3px]"
              title={video.title}
            >
              {video.title}
            </span>
            <span className="ri-creator">{video.creator}</span>
          </span>

          <span className="ri-note" title={video.curatorNote}>
            {video.curatorNote}
          </span>

          <span className="ri-trail flex items-center justify-end gap-[clamp(0.6rem,1vw,1rem)]">
            <span className="ri-preview block aspect-video w-[clamp(6rem,8vw,9rem)] shrink-0 opacity-0 transition-opacity duration-[240ms] ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:opacity-100 group-focus-visible:opacity-100">
              {preview && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={preview}
                  alt=""
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              )}
            </span>
            <span className="ri-tag">
              {category.number} {category.title.toUpperCase()}
            </span>
            <span
              aria-hidden
              className="ri-arrow font-meta text-[1rem] leading-none text-smoke transition-[color,transform] duration-[240ms] ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:-translate-y-[2px] group-hover:translate-x-[2px] group-hover:text-bone"
            >
              ↗
            </span>
          </span>
        </span>
      </button>
    </li>
  );
}

function NavArrow({ dir }: { dir: 'prev' | 'next' }) {
  return (
    <svg className="ri-nav-arrow" viewBox="0 0 24 16" aria-hidden="true" focusable="false">
      <path
        d={dir === 'prev' ? 'M23 8H2M8 2 2 8l6 6' : 'M1 8h21M16 2l6 6-6 6'}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

type StepDir = 'init' | 'prev' | 'next';

interface RenderedTicket {
  video: Video;
  index: number;
  total: number;
  dir: StepDir;
}

function TicketDialog({
  videos,
  categoriesBySlug,
  categoryIndexBySlug,
  fallbackCategory,
  index,
  stepDir,
  closing,
  onIndex,
  onClose,
  onExitDone,
}: {
  videos: Video[];
  categoriesBySlug: Map<string, Category>;
  categoryIndexBySlug: Map<string, number>;
  fallbackCategory: Category;
  index: number;
  stepDir: StepDir;
  closing: RenderedTicket | null;
  onIndex: (index: number, dir: 'prev' | 'next') => void;
  onClose: () => void;
  onExitDone: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lenis = useLenisInstance();
  const video = index >= 0 ? videos[index] : null;
  const open = !!video;

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg || !open) return;
    const returnFocus = document.activeElement as HTMLElement | null;
    if (!dlg.open) dlg.showModal();
    const root = document.documentElement;
    root.classList.add('projector-hold');
    const nativeLock = !lenis;
    if (nativeLock) root.classList.add('projector-hold-native');
    lenis?.stop();

    return () => {
      if (dlg.open) dlg.close();
      root.classList.remove('projector-hold', 'projector-hold-native');
      lenis?.start();
      returnFocus?.focus?.();
    };
  }, [open, lenis]);

  // Safety cleanup when closing under reduced motion or if transitionend is skipped.
  useEffect(() => {
    if (open || !closing) return;
    const timer = window.setTimeout(onExitDone, 260);
    return () => window.clearTimeout(timer);
  }, [open, closing, onExitDone]);

  const step = useCallback(
    (delta: number) => {
      if (!videos.length) return;
      onIndex((index + delta + videos.length) % videos.length, delta > 0 ? 'next' : 'prev');
    },
    [index, onIndex, videos.length],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        step(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        step(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, step]);

  const shown: RenderedTicket | null = video
    ? { video, index, total: videos.length, dir: stepDir }
    : closing;

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      onTransitionEnd={(e) => {
        if (e.target === dialogRef.current && !open && closing) {
          onExitDone();
        }
      }}
      aria-label={shown ? `Ticket for ${shown.video.title}` : undefined}
      className="ri-dialog w-[min(88rem,94vw)] max-h-[92svh] overflow-y-auto overscroll-contain border-0 bg-transparent p-0 text-bone"
    >
      {shown && (
        <div className="flex flex-col items-center gap-4">
          <div key={shown.video.id} data-step-dir={shown.dir} className="ri-ticket-stage w-full">
            <TicketFrame
              video={shown.video}
              category={categoriesBySlug.get(shown.video.category) ?? fallbackCategory}
              categoryIndex={categoryIndexBySlug.get(shown.video.category) ?? 0}
            />
          </div>
          <nav className="ri-dialog-nav" aria-label="Move through the Reels">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous Reel"
              data-dir="prev"
              className="ri-nav-btn"
            >
              <NavArrow dir="prev" />
              <strong className="ri-nav-label">PREV</strong>
            </button>
            <span className="ri-nav-count">
              {String(shown.index + 1).padStart(2, '0')} / {String(shown.total).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next Reel"
              data-dir="next"
              className="ri-nav-btn"
            >
              <strong className="ri-nav-label">NEXT</strong>
              <NavArrow dir="next" />
            </button>
          </nav>
          <p className="ri-dialog-keys">Use ← → to step · Esc to close</p>
        </div>
      )}
    </dialog>
  );
}

export function ReelIndex({
  categories = defaultCategories,
  videos,
  category,
  onPickCategory,
}: {
  categories?: Category[];
  videos: Video[];
  category: Category | null;
  onPickCategory: (category: Category | null) => void;
}) {
  const categoryBySlug = useMemo(() => new Map(categories.map((c) => [c.slug, c])), [categories]);
  const categoryIndexBySlug = useMemo(
    () => new Map(categories.map((c, idx) => [c.slug, idx])),
    [categories],
  );
  const tabs = useMemo<Array<{ slug: Category['slug'] | null; label: string; accent: string }>>(
    () => [
      { slug: null, label: 'ALL', accent: 'bg-bone' },
      ...categories.map((c, idx) => ({
        slug: c.slug,
        label: `${c.number} ${c.title.toUpperCase()}`,
        accent: resolveCategorySpine(c.slug, idx).chip,
      })),
    ],
    [categories],
  );
  const fallbackCategory = categories[0] ?? defaultCategories[0];
  const sectionRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<ReturnType<typeof ScrollTrigger.create> | null>(null);
  const rowCacheRef = useRef<CachedRow[]>([]);
  const lenisRef = useRef<ReturnType<typeof useLenisInstance>>(null);
  const reducedRef = useRef(false);
  const filterKeyRef = useRef<string | null>(null);
  const firstFilterRunRef = useRef(true);
  const lastSurpriseRef = useRef(-1);

  const lenis = useLenisInstance();
  const reduced = useReducedMotion();

  const [ticket, setTicket] = useState<{
    slug: Category['slug'] | null;
    index: number;
    dir: StepDir;
  } | null>(null);
  const [closingTicket, setClosingTicket] = useState<RenderedTicket | null>(null);

  const activeSlug = category?.slug ?? null;
  const filterKey = activeSlug ?? 'all';
  const ticketIndex = ticket?.slug === activeSlug ? ticket.index : -1;
  const ticketDir: StepDir = ticket?.slug === activeSlug ? ticket.dir : 'init';

  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  // One pin, one scrub, one row cache. All blur writes happen in onUpdate.
  useEffect(() => {
    const section = sectionRef.current;
    const header = headerRef.current;
    const viewport = viewportRef.current;
    const list = listRef.current;
    if (!section || !header || !viewport || !list) return;

    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    ScrollTrigger.getById('archive-pin')?.kill();

    let alive = true;
    const cache: CachedRow[] = [];

    const distance = () => Math.max(0, list.offsetHeight - viewport.clientHeight);

    const measure = () => {
      cache.length = 0;
      rowCacheRef.current = cache;
      section.style.setProperty('--header-h', `${header.offsetHeight}px`);
      const rows = list.querySelectorAll<HTMLElement>('[data-ri-row]');
      rows.forEach((el) => {
        const content = el.querySelector<HTMLElement>('[data-ri-content]');
        if (!content) return;
        cache.push({
          el,
          top: el.offsetTop,
          height: el.offsetHeight,
          setBlur: gsap.quickSetter(content, '--ri-blur', 'px') as (v: number) => void,
          setOpacity: gsap.quickSetter(content, '--ri-opacity') as (v: number) => void,
          setY: gsap.quickSetter(content, '--ri-y', 'px') as (v: number) => void,
          setScale: gsap.quickSetter(content, '--ri-scale') as (v: number) => void,
          last: -1,
          active: false,
        });
      });
    };

    const setSharp = (row: CachedRow) => {
      if (row.last === 0 && !row.active) return;
      row.last = 0;
      row.setBlur(0);
      row.setOpacity(1);
      row.setY(0);
      row.setScale(1);
      if (row.active) {
        row.el.classList.remove('is-revealing');
        row.active = false;
      }
    };

    const updateRows = () => {
      if (reducedRef.current) return;
      const zone = viewport.clientHeight * FADE_ZONE;
      if (zone <= 0) return;
      const zoneStart = viewport.clientHeight - zone;
      const currentY = Number(gsap.getProperty(list, 'y')) || 0;

      for (const row of cache) {
        const rowTop = row.top + currentY;
        const rowBottom = rowTop + row.height;
        const centre = rowTop + row.height / 2;
        if (rowBottom <= 0 || rowTop >= viewport.clientHeight) {
          setSharp(row);
          continue;
        }

        const progress = Math.max(0, Math.min(1, (centre - zoneStart) / zone));
        if (progress === row.last) continue;
        if (progress === 0) {
          setSharp(row);
          continue;
        }
        row.last = progress;

        const eased = Math.pow(progress, FADE_EXPONENT);
        row.setBlur(MAX_BLUR * eased);
        row.setOpacity(1 - (1 - MIN_OPACITY) * Math.pow(progress, 1.5));
        row.setY(MAX_OFFSET_Y * eased);
        row.setScale(1 - MAX_SCALE_DROP * eased);

        if (!row.active) {
          row.el.classList.add('is-revealing');
          row.active = true;
        }
      }
    };

    const tween = gsap.to(list, {
      y: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        id: 'archive-pin',
        trigger: section,
        start: 'top top',
        end: () => `+=${Math.max(1, distance())}`,
        pin: true,
        scrub: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onRefresh: (self) => {
          section.dataset.archiveStart = String(self.start);
          section.dataset.archiveEnd = String(self.end);
          measure();
          updateRows();
        },
        onUpdate: updateRows,
      },
    });

    triggerRef.current = tween.scrollTrigger ?? null;

    document.fonts?.ready.then(() => {
      if (alive) ScrollTrigger.refresh();
    });

    return () => {
      alive = false;
      tween.scrollTrigger?.kill();
      tween.kill();
      gsap.set(list, { clearProps: 'transform' });
      cache.forEach((row) => row.el.classList.remove('is-revealing'));
      cache.length = 0;
      triggerRef.current = null;
    };
  }, [reduced]);

  // Filter swaps animate the outgoing rows, then the page filter changes the
  // list. This effect animates the new rows in and resets the pin to its top.
  useEffect(() => {
    if (firstFilterRunRef.current) {
      firstFilterRunRef.current = false;
      filterKeyRef.current = filterKey;
      return;
    }
    if (filterKeyRef.current === filterKey) return;
    filterKeyRef.current = filterKey;

    const contents = listRef.current?.querySelectorAll('[data-ri-content]');
    if (!reduced && contents?.length) {
      gsap.killTweensOf(contents);
      gsap.fromTo(
        contents,
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.18,
          stagger: 0.006,
          ease: 'power1.out',
          clearProps: 'opacity',
        },
      );
    }

    ScrollTrigger.refresh();
    const start = triggerRef.current?.start ?? 0;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(start, { immediate: true });
    } else {
      window.scrollTo(0, start);
    }
  }, [filterKey, reduced]);

  const openTicket = (index: number) => {
    setClosingTicket(null);
    setTicket({ slug: activeSlug, index, dir: 'init' });
  };
  const moveTicket = useCallback((index: number, dir: 'prev' | 'next') => {
    setTicket((prev) => (prev ? { ...prev, index, dir } : null));
  }, []);
  const closeTicket = useCallback(() => {
    if (ticketIndex >= 0) {
      const currentVideo = videos[ticketIndex];
      if (currentVideo) {
        setClosingTicket({
          video: currentVideo,
          index: ticketIndex,
          total: videos.length,
          dir: 'init',
        });
      }
    }
    setTicket(null);
  }, [ticketIndex, videos]);
  const finishCloseTicket = useCallback(() => setClosingTicket(null), []);

  useEffect(() => {
    const onSurprise = () => {
      if (!videos.length) return;
      let nextIndex = Math.floor(Math.random() * videos.length);
      if (videos.length > 1 && nextIndex === lastSurpriseRef.current) {
        nextIndex = (nextIndex + 1) % videos.length;
      }
      lastSurpriseRef.current = nextIndex;
      setClosingTicket(null);
      setTicket({ slug: activeSlug, index: nextIndex, dir: 'init' });
    };
    window.addEventListener('dk:surprise-ticket', onSurprise);
    return () => window.removeEventListener('dk:surprise-ticket', onSurprise);
  }, [activeSlug, videos.length]);

  const pick = (next: Category | null) => {
    const nextKey = next?.slug ?? 'all';
    if (nextKey === filterKeyRef.current) return;
    const contents = listRef.current?.querySelectorAll('[data-ri-content]');
    if (!reducedRef.current && contents?.length) {
      gsap.killTweensOf(contents);
      gsap.to(contents, {
        opacity: 0,
        duration: 0.12,
        stagger: 0.006,
        ease: 'power1.in',
        onComplete: () => onPickCategory(next),
      });
    } else {
      onPickCategory(next);
    }
  };

  const focusRow = (index: number) => {
    const trigger = triggerRef.current;
    const viewport = viewportRef.current;
    const list = listRef.current;
    const row = rowCacheRef.current[index];
    if (!trigger || !viewport || !list || !row) return;

    const currentY = Number(gsap.getProperty(list, 'y')) || 0;
    const top = row.top + currentY;
    const bottom = top + row.height;
    const limit = viewport.clientHeight;
    if (top >= 0 && bottom <= limit) return;

    const delta = top < 0 ? top - 24 : bottom - limit + 24;
    const target = Math.max(trigger.start, Math.min(trigger.end, trigger.scroll() + delta));

    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { duration: 0.45 });
    } else {
      window.scrollTo({ top: target, behavior: 'auto' });
    }
  };

  return (
    <section
      ref={sectionRef}
      id="section-carousel"
      aria-label={category ? `${category.title} — the Archive` : 'The Archive'}
      className="ri-root"
    >
      <header ref={headerRef} className="ri-header">
        <div className="ri-header-main">
          <h2 className="ri-title">The Archive</h2>
          <span className="reel-mark ri-mark" aria-hidden="true" />
          <nav className="ri-tabs" aria-label="Filter by Category">
            {tabs.map((tab) => {
              const isActive = activeSlug === tab.slug;
              return (
                <button
                  key={tab.slug ?? 'all'}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => pick(tab.slug ? (categoryBySlug.get(tab.slug) ?? null) : null)}
                  className="ri-tab"
                >
                  {tab.label}
                  <span
                    aria-hidden
                    className={`ri-tab-indicator ${isActive ? tab.accent : 'bg-transparent'}`}
                  />
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <div ref={viewportRef} className="ri-viewport">
        {videos.length ? (
          <div ref={listRef} className="ri-list">
            <ol className="ri-rows">
              {videos.map((video, index) => (
                <ReelRow
                  key={video.id}
                  video={video}
                  index={index}
                  category={categoryBySlug.get(video.category) ?? fallbackCategory}
                  categoryIndex={categoryIndexBySlug.get(video.category) ?? 0}
                  onOpen={openTicket}
                  onFocus={focusRow}
                />
              ))}
            </ol>
            <p className="ri-hint">
              End of archive · {videos.length} {videos.length === 1 ? 'reel' : 'reels'}
            </p>
          </div>
        ) : (
          <div ref={listRef} className="ri-list">
            <p className="ri-empty">No reels in this category.</p>
          </div>
        )}
      </div>

      <TicketDialog
        videos={videos}
        categoriesBySlug={categoryBySlug}
        categoryIndexBySlug={categoryIndexBySlug}
        fallbackCategory={fallbackCategory}
        index={ticketIndex}
        stepDir={ticketDir}
        closing={closingTicket}
        onIndex={moveTicket}
        onClose={closeTicket}
        onExitDone={finishCloseTicket}
      />
    </section>
  );
}
