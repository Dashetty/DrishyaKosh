'use client';

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import dynamic from 'next/dynamic';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Category, Video } from '@/types';
import { thumbnailUrl } from '@/types';
import { categories as defaultCategories } from '@/data/videos';
import { resolveCategorySpine } from '@/lib/reelTokens';
import {
  INITIAL_TICKET_MODAL_STATE,
  reduceFilterTransition,
  reduceTicketModalState,
  type FilterTransitionState,
} from '@/lib/reelStateMachines';
import { useLenisInstance } from '@/lib/smooth-scroll';
import { useReducedMotion } from '@/lib/useReducedMotion';
import './reelIndex.css';

const TicketDialog = dynamic(
  () => import('./TicketDialog').then((mod) => mod.TicketDialog),
  { ssr: false },
);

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

const ReelRow = memo(function ReelRow({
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
  const armPreview = useCallback(() => {
    setPreview((current) => current ?? video.thumbUrl ?? thumbnailUrl(video.youtubeId, 'mq'));
    if (typeof window !== 'undefined') {
      const fullSrc = video.thumbUrl ?? thumbnailUrl(video.youtubeId, 'maxres');
      const preloader = new window.Image();
      preloader.decoding = 'async';
      preloader.src = fullSrc;
    }
  }, [video.thumbUrl, video.youtubeId]);

  return (
    <li data-ri-item="">
      <button
        type="button"
        data-ri-row=""
        onClick={() => onOpen(index)}
        onPointerDown={() => armPreview()}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') armPreview();
        }}
        onFocus={(e) => {
          armPreview();
          if (e.currentTarget.matches(':focus-visible')) onFocus(index);
        }}
        style={
          {
            '--ri-accent': spine.cssVar,
            '--ri-index': index,
          } as CSSProperties
        }
        className="ri-row group select-none transition-[background-color,scale] duration-[130ms] ease-[var(--ease-out)] hover:bg-bone/[0.045] focus-visible:bg-bone/[0.045] active:scale-[0.985] active:bg-bone/[0.08] motion-reduce:active:scale-100"
      >
        <span className="sr-only">Open ticket for </span>
        <span
          aria-hidden
          data-ri-bar=""
          className={`ri-bar w-[14px] shrink-0 origin-left transition-transform duration-[240ms] ease-[var(--ease-out)] group-hover:scale-x-[1.333] group-focus-visible:scale-x-[1.333] motion-reduce:transition-none motion-reduce:group-hover:scale-x-100 motion-reduce:group-focus-visible:scale-x-100 md:w-[18px] ${spine.chip}`}
        />

        <span data-ri-content="" className="ri-content">
          <span className="ri-num">{video.catalogNumber}</span>

          <span className="ri-title-group">
            <span
              className="ri-nudge font-display transition-transform duration-[240ms] ease-[var(--ease-out)] group-hover:translate-x-[3px] group-focus-visible:translate-x-[3px] motion-reduce:group-hover:translate-x-0 motion-reduce:group-focus-visible:translate-x-0"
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
            <span className="ri-preview block aspect-video w-[clamp(6rem,8vw,9rem)] shrink-0 opacity-0 transition-opacity duration-[240ms] ease-[var(--ease-out)] group-hover:opacity-100 group-focus-visible:opacity-100">
              {preview && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={preview}
                  width={320}
                  height={180}
                  alt=""
                  loading="eager"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              )}
            </span>
            <span className="ri-tag">
              <span className="hidden md:inline">{category.number} </span>
              {category.title.toUpperCase()}
            </span>
            <span
              aria-hidden
              className="ri-arrow font-meta text-[1rem] leading-none text-smoke transition-[color,transform] duration-[240ms] ease-[var(--ease-out)] group-hover:-translate-y-[2px] group-hover:translate-x-[2px] group-hover:text-bone motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0"
            >
              ↗
            </span>
          </span>
        </span>
      </button>
    </li>
  );
});


function publishMobileArchiveBounds(section: HTMLElement) {
  const start = Math.round(section.getBoundingClientRect().top + window.scrollY);
  section.dataset.archiveStart = String(start);
  section.dataset.archiveEnd = String(start + section.offsetHeight);
}

function setRowSharp(row: CachedRow) {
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
}

export function ReelIndex({
  categories = defaultCategories,
  videos,
  allVideos,
  category,
  onPickCategory,
}: {
  categories?: Category[];
  videos: Video[];
  allVideos?: Video[];
  category: Category | null;
  onPickCategory: (category: Category | null) => void;
}) {
  const sourceVideos = allVideos ?? videos;
  const categoryBySlug = useMemo(() => new Map(categories.map((c) => [c.slug, c])), [categories]);
  const categoryIndexBySlug = useMemo(
    () => new Map(categories.map((c, idx) => [c.slug, idx])),
    [categories],
  );
  const countBySlug = useMemo(() => {
    const counts = new Map<Category['slug'], number>();
    for (const v of sourceVideos) {
      counts.set(v.category, (counts.get(v.category) ?? 0) + 1);
    }
    return counts;
  }, [sourceVideos]);
  const categoryTabs = useMemo<
    Array<{ slug: Category['slug']; label: string; count: string; accent: string }>
  >(
    () =>
      categories.map((c, idx) => ({
        slug: c.slug,
        label: c.title.toUpperCase(),
        count: String(countBySlug.get(c.slug) ?? 0).padStart(2, '0'),
        accent: resolveCategorySpine(c.slug, idx).cssVar,
      })),
    [categories, countBySlug],
  );
  const totalCountLabel = String(sourceVideos.length).padStart(2, '0');
  const shownCountLabel = String(videos.length).padStart(2, '0');
  const fallbackCategory = categories[0] ?? defaultCategories[0];
  const sectionRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const railViewportRef = useRef<HTMLDivElement>(null);
  const railGroupRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<ReturnType<typeof ScrollTrigger.create> | null>(null);
  const rowCacheRef = useRef<CachedRow[]>([]);
  const lenisRef = useRef<ReturnType<typeof useLenisInstance>>(null);
  const reducedRef = useRef(false);
  const filterKeyRef = useRef<string | null>(null);
  const firstFilterRunRef = useRef(true);
  const filterPhaseRef = useRef<FilterTransitionState>('idle');
  const exitTweenRef = useRef<gsap.core.Tween | null>(null);
  const lastSurpriseRef = useRef(-1);
  const cachedDistanceRef = useRef(0);
  const cachedViewportHRef = useRef(0);

  const lenis = useLenisInstance();
  const reduced = useReducedMotion();

  const [modalState, dispatchModal] = useReducer(
    reduceTicketModalState<Video>,
    INITIAL_TICKET_MODAL_STATE,
  );
  const [railOverflows, setRailOverflows] = useState(false);

  const activeSlug = category?.slug ?? null;
  const filterKey = activeSlug ?? 'all';
  const activeOpen =
    modalState.status === 'open' && modalState.slug === activeSlug ? modalState : null;
  const ticketIndex = activeOpen ? activeOpen.index : -1;
  const ticketStepDelta = activeOpen ? activeOpen.stepDelta : 0;
  const ticketSeq = activeOpen ? activeOpen.seq : 0;
  const closingTicket = modalState.status === 'closing' ? modalState.ticket : null;

  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  useEffect(() => {
    const viewport = railViewportRef.current;
    const group = railGroupRef.current;
    if (!viewport || !group) return;

    const updateFadeEdges = () => {
      const canLeft = viewport.scrollLeft > 4;
      const canRight = viewport.scrollLeft + viewport.clientWidth < viewport.scrollWidth - 4;
      viewport.dataset.fadeLeft = canLeft ? 'true' : 'false';
      viewport.dataset.fadeRight = canRight ? 'true' : 'false';
    };

    const measure = () => {
      const next = group.scrollWidth > viewport.clientWidth + 2;
      setRailOverflows((prev) => (prev === next ? prev : next));
      updateFadeEdges();
    };

    measure();
    viewport.addEventListener('scroll', updateFadeEdges, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(group);
    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) measure();
    });

    return () => {
      alive = false;
      viewport.removeEventListener('scroll', updateFadeEdges);
      observer.disconnect();
    };
  }, [categoryTabs]);

  useEffect(() => {
    const onPopState = () => {
      const nextSlug = new URLSearchParams(window.location.search).get('category');
      dispatchModal({ type: 'SYNC_CATEGORY', activeSlug: nextSlug });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    return () => {
      exitTweenRef.current?.kill();
      exitTweenRef.current = null;
      filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'RESET');
    };
  }, []);

  // One pin, one scrub, one row cache. All blur writes happen in onUpdate.
  useEffect(() => {
    const section = sectionRef.current;
    const header = headerRef.current;
    const viewport = viewportRef.current;
    const list = listRef.current;
    if (!section || !header || !viewport || !list) return;

    let alive = true;
    const cache: CachedRow[] = [];
    let cachedDistance = 0;
    let cachedViewportH = 0;
    let measuredInInit = false;
    let mm: gsap.MatchMedia | null = null;
    const onMobileBoundsChange = () => publishMobileArchiveBounds(section);

    const updateRows = (progress: number) => {
      if (reducedRef.current) return;
      const zone = cachedViewportH * FADE_ZONE;
      if (zone <= 0) return;
      const zoneStart = cachedViewportH - zone;
      const clampedScroll = progress <= 0 ? 0 : progress >= 1 ? 1 : progress;
      const currentY = clampedScroll * -cachedDistance;

      for (const row of cache) {
        const rowTop = row.top + currentY;
        const rowBottom = rowTop + row.height;
        const centre = rowTop + row.height / 2;
        if (rowBottom <= 0 || rowTop >= cachedViewportH) {
          setRowSharp(row);
          continue;
        }

        const raw = (centre - zoneStart) / zone;
        const qp = raw <= 0 ? 0 : raw >= 1 ? 1 : Math.round(raw * 500) / 500;
        if (qp === row.last) continue;
        if (qp === 0) {
          setRowSharp(row);
          continue;
        }
        row.last = qp;

        const eased = Math.pow(qp, FADE_EXPONENT);
        row.setBlur(MAX_BLUR * eased);
        row.setOpacity(1 - (1 - MIN_OPACITY) * Math.pow(qp, 1.5));
        row.setY(MAX_OFFSET_Y * eased);
        row.setScale(1 - MAX_SCALE_DROP * eased);

        if (!row.active) {
          row.el.classList.add('is-revealing');
          row.active = true;
        }
      }
    };

    // Yield below-the-fold Archive pin setup off the initial hydration commit.
    const initTimer = window.setTimeout(() => {
      if (!alive) return;
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.config({ ignoreMobileResize: true });
      ScrollTrigger.getById('archive-pin')?.kill();

      mm = gsap.matchMedia();

      // Desktop & tablets (>= 768px): pinned viewport scrub + optical row blur.
      // Phones (< 768px): native document scroll with CSS sticky header.
      mm.add('(min-width: 768px)', () => {
        const measure = () => {
          // Batch all DOM reads before any DOM writes (P2(b), P3b)
          const headerH = header.offsetHeight;
          const listH = list.offsetHeight;
          const viewportH = viewport.clientHeight;
          const rowNodes = list.querySelectorAll<HTMLElement>('[data-ri-row]');
          const rowReads: Array<{
            el: HTMLElement;
            content: HTMLElement;
            top: number;
            height: number;
          }> = [];
          rowNodes.forEach((el) => {
            const content = el.querySelector<HTMLElement>('[data-ri-content]');
            if (!content) return;
            rowReads.push({
              el,
              content,
              top: el.offsetTop,
              height: el.offsetHeight,
            });
          });

          cachedViewportH = viewportH;
          cachedDistance = Math.max(0, listH - viewportH);
          cachedViewportHRef.current = viewportH;
          cachedDistanceRef.current = cachedDistance;

          cache.length = 0;
          rowCacheRef.current = cache;
          for (const r of rowReads) {
            cache.push({
              el: r.el,
              top: r.top,
              height: r.height,
              setBlur: gsap.quickSetter(r.content, '--ri-blur', 'px') as (v: number) => void,
              setOpacity: gsap.quickSetter(r.content, '--ri-opacity') as (v: number) => void,
              setY: gsap.quickSetter(r.content, '--ri-y', 'px') as (v: number) => void,
              setScale: gsap.quickSetter(r.content, '--ri-scale') as (v: number) => void,
              last: -1,
              active: false,
            });
          }

          section.style.setProperty('--header-h', `${headerH}px`);
        };

        measure();

        const tween = gsap.to(list, {
          y: () => -cachedDistance,
          ease: 'none',
          scrollTrigger: {
            id: 'archive-pin',
            trigger: section,
            start: 'top top',
            end: () => `+=${Math.max(1, cachedDistance)}`,
            pin: true,
            scrub: true,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            refreshPriority: 10,
            onRefreshInit: () => {
              measuredInInit = true;
              measure();
            },
            onRefresh: (self) => {
              if (!measuredInInit) {
                measure();
              }
              measuredInInit = false;
              section.dataset.archiveStart = String(self.start);
              section.dataset.archiveEnd = String(self.end);
              updateRows(self.progress);
            },
            onUpdate: (self) => updateRows(self.progress),
          },
        });

        triggerRef.current = tween.scrollTrigger ?? null;

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
          gsap.set(list, { clearProps: 'transform' });
          cache.forEach((row) => row.el.classList.remove('is-revealing'));
          cache.length = 0;
          triggerRef.current = null;
        };
      });

      mm.add('(max-width: 767px)', () => {
        gsap.set(list, { clearProps: 'transform' });
        triggerRef.current = null;
        onMobileBoundsChange();
        ScrollTrigger.addEventListener('refresh', onMobileBoundsChange);
        window.addEventListener('resize', onMobileBoundsChange, { passive: true });
        return () => {
          ScrollTrigger.removeEventListener('refresh', onMobileBoundsChange);
          window.removeEventListener('resize', onMobileBoundsChange);
        };
      });

      document.fonts?.ready.then(() => {
        if (alive) ScrollTrigger.refresh();
      });
    }, 50);

    return () => {
      alive = false;
      window.clearTimeout(initTimer);
      mm?.revert();
      mm = null;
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

    filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'START_ENTER');
    const onEnterComplete = () => {
      filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'ENTER_DONE');
    };
    const ctx = gsap.context(() => {
      if (!reduced) {
        gsap.fromTo(
          '[data-ri-item]',
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.28,
            stagger: 0.038,
            ease: 'power3.out',
            clearProps: 'opacity,transform',
            overwrite: 'auto',
            onComplete: onEnterComplete,
          },
        );
      } else {
        gsap.fromTo(
          '[data-ri-item]',
          { opacity: 0 },
          {
            opacity: 1,
            duration: 0.14,
            ease: 'power2.out',
            clearProps: 'opacity',
            overwrite: 'auto',
            onComplete: onEnterComplete,
          },
        );
      }
    }, listRef);

    if (triggerRef.current) {
      ScrollTrigger.refresh();
      const start = triggerRef.current.start;
      if (lenisRef.current) {
        lenisRef.current.scrollTo(start, { immediate: true });
      } else {
        window.scrollTo(0, start);
      }
    } else if (sectionRef.current) {
      ScrollTrigger.refresh();
      const sectionTop = Math.round(
        sectionRef.current.getBoundingClientRect().top + window.scrollY,
      );
      if (window.scrollY > sectionTop) {
        window.scrollTo({ top: sectionTop, behavior: 'auto' });
      }
    }

    return () => {
      exitTweenRef.current?.kill();
      exitTweenRef.current = null;
      filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'RESET');
      ctx.revert();
    };
  }, [filterKey, reduced]);

  const openTicket = useCallback(
    (index: number) => {
      dispatchModal({ type: 'OPEN', slug: activeSlug, index });
    },
    [activeSlug],
  );
  const stepTicket = useCallback(
    (nextIndex: number, delta: number) => {
      dispatchModal({ type: 'STEP', nextIndex, delta, total: videos.length });
    },
    [videos.length],
  );
  const closeTicket = useCallback(() => {
    dispatchModal({ type: 'REQUEST_CLOSE', videos, activeSlug });
  }, [videos, activeSlug]);
  const finishCloseTicket = useCallback(() => {
    dispatchModal({ type: 'CLOSE_COMPLETE' });
  }, []);

  useEffect(() => {
    const onSurprise = () => {
      if (!videos.length) return;
      let nextIndex = Math.floor(Math.random() * videos.length);
      if (videos.length > 1 && nextIndex === lastSurpriseRef.current) {
        nextIndex = (nextIndex + 1) % videos.length;
      }
      lastSurpriseRef.current = nextIndex;
      dispatchModal({ type: 'SURPRISE', slug: activeSlug, index: nextIndex });
    };
    window.addEventListener('dk:surprise-ticket', onSurprise);
    return () => window.removeEventListener('dk:surprise-ticket', onSurprise);
  }, [activeSlug, videos.length]);

  const pick = (next: Category | null) => {
    const nextKey = next?.slug ?? 'all';
    try {
      navigator.vibrate?.(8);
    } catch {
      /* ignore unsupported haptic API */
    }
    if (nextKey === filterKeyRef.current) {
      if (filterPhaseRef.current === 'exiting' || exitTweenRef.current) {
        exitTweenRef.current?.kill();
        exitTweenRef.current = null;
        filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'CANCEL_EXIT');
        const items = listRef.current?.querySelectorAll('[data-ri-item]');
        if (items?.length) {
          exitTweenRef.current = gsap.to(items, {
            opacity: 1,
            y: 0,
            duration: 0.16,
            ease: 'power3.out',
            clearProps: 'opacity,transform',
            overwrite: 'auto',
            onComplete: () => {
              exitTweenRef.current = null;
              filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'ENTER_DONE');
            },
          });
        } else {
          filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'ENTER_DONE');
        }
      }
      return;
    }
    exitTweenRef.current?.kill();
    exitTweenRef.current = null;
    const nextSlug = next?.slug ?? null;
    const items = listRef.current?.querySelectorAll('[data-ri-item]');
    if (!reducedRef.current && items?.length) {
      filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'START_EXIT');
      exitTweenRef.current = gsap.to(items, {
        opacity: 0,
        y: -12,
        duration: 0.16,
        stagger: { amount: 0.08, from: 'start' },
        ease: 'power3.out',
        overwrite: 'auto',
        onComplete: () => {
          exitTweenRef.current = null;
          filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'EXIT_DONE');
          dispatchModal({ type: 'SYNC_CATEGORY', activeSlug: nextSlug });
          onPickCategory(next);
        },
      });
    } else {
      filterPhaseRef.current = reduceFilterTransition(filterPhaseRef.current, 'RESET');
      dispatchModal({ type: 'SYNC_CATEGORY', activeSlug: nextSlug });
      onPickCategory(next);
    }
  };

  const focusRow = useCallback((index: number) => {
    const trigger = triggerRef.current;
    const viewport = viewportRef.current;
    const row = rowCacheRef.current[index];
    if (!trigger || !viewport || !row) return;

    const progress = trigger.progress || 0;
    const currentY = progress * -cachedDistanceRef.current;
    const top = row.top + currentY;
    const bottom = top + row.height;
    const limit = cachedViewportHRef.current || viewport.clientHeight;
    if (top >= 0 && bottom <= limit) return;

    const delta = top < 0 ? top - 24 : bottom - limit + 24;
    const target = Math.max(trigger.start, Math.min(trigger.end, trigger.scroll() + delta));

    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { duration: 0.45 });
    } else {
      window.scrollTo({ top: target, behavior: 'auto' });
    }
  }, []);

  return (
    <section
      ref={sectionRef}
      id="section-carousel"
      tabIndex={-1}
      aria-label={category ? `${category.title} — the Archive` : 'The Archive'}
      className="ri-root"
    >
      <header ref={headerRef} className="ri-header">
        <div className="ri-header-main">
          <h2 className="ri-title font-display">The Archive</h2>
          <span className="reel-mark ri-mark" aria-hidden="true" />
          <span className="ri-header-count">
            <span className="hidden md:inline">SHOWING </span>
            {shownCountLabel} {videos.length === 1 ? 'REEL' : 'REELS'}
          </span>
        </div>

        <nav className="ri-filter-rail" aria-label="Filter by Category">
          <button
            type="button"
            aria-pressed={activeSlug === null}
            onClick={() => pick(null)}
            className="ri-tab ri-tab--all"
            style={{ '--tab-accent': 'var(--color-bone)' } as CSSProperties}
          >
            <span>ALL</span>
            <span className="ri-tab-count">{totalCountLabel}</span>
            <span aria-hidden className="ri-tab-line" />
          </button>

          <span aria-hidden className="ri-rail-divider" />

          <div
            ref={railViewportRef}
            className="ri-rail-viewport"
            data-overflow={railOverflows ? 'true' : 'false'}
          >
            {railOverflows && (
              <>
                <span aria-hidden className="ri-rail-edge ri-rail-edge--left" />
                <span aria-hidden className="ri-rail-edge ri-rail-edge--right" />
              </>
            )}
            <div className="ri-rail-track">
              <div ref={railGroupRef} className="ri-rail-group">
                {categoryTabs.map((tab) => {
                  const isActive = activeSlug === tab.slug;
                  return (
                    <button
                      key={tab.slug}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => pick(categoryBySlug.get(tab.slug) ?? null)}
                      className="ri-tab"
                      style={{ '--tab-accent': tab.accent } as CSSProperties}
                    >
                      <span>{tab.label}</span>
                      <span className="ri-tab-count">{tab.count}</span>
                      <span aria-hidden className="ri-tab-line" />
                    </button>
                  );
                })}
              </div>
              {railOverflows && (
                <div className="ri-rail-group" aria-hidden="true">
                  {categoryTabs.map((tab) => {
                    const isActive = activeSlug === tab.slug;
                    return (
                      <button
                        key={`${tab.slug}-clone`}
                        type="button"
                        tabIndex={-1}
                        aria-pressed={isActive}
                        onClick={() => pick(categoryBySlug.get(tab.slug) ?? null)}
                        className="ri-tab"
                        style={{ '--tab-accent': tab.accent } as CSSProperties}
                      >
                        <span>{tab.label}</span>
                        <span className="ri-tab-count">{tab.count}</span>
                        <span aria-hidden className="ri-tab-line" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </nav>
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

      {(ticketIndex >= 0 || closingTicket !== null) && (
        <TicketDialog
          videos={videos}
          categoriesBySlug={categoryBySlug}
          categoryIndexBySlug={categoryIndexBySlug}
          fallbackCategory={fallbackCategory}
          index={ticketIndex}
          stepDelta={ticketStepDelta}
          seq={ticketSeq}
          closing={closingTicket}
          reduced={reduced}
          onStep={stepTicket}
          onClose={closeTicket}
          onExitDone={finishCloseTicket}
        />
      )}
    </section>
  );
}
