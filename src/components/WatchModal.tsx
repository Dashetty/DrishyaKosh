"use client";

import { useEffect, useRef } from "react";
import { youtubeUrl, type Video } from "@/types";
import { useLenisInstance } from "@/lib/smooth-scroll";

/**
 * The Watch lightbox — a projector hold: grain and flicker pause behind the
 * open dialog, scroll locks (Lenis when it exists, the document itself under
 * reduced motion), the iframe mounts only while open (paused until the viewer
 * presses play — no autoplaying audio).
 */
export function WatchModal({
  video,
  onClose,
  holdManaged = false,
}: {
  video: Video | null;
  onClose: () => void;
  /** true when a parent dialog already owns the projector hold + scroll lock */
  holdManaged?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const lenis = useLenisInstance();

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg || !video) return;

    returnFocus.current = document.activeElement as HTMLElement | null;
    dlg.showModal();
    const root = document.documentElement;
    // A parent ticket dialog can already hold the film and the scroll; in
    // that case this nested lightbox must not release either on close.
    if (!holdManaged) {
      root.classList.add("projector-hold");
      // Lenis owns the scroll lock in the normal path; under reduced motion
      // there is no instance to stop, so the document itself is locked.
      const nativeLock = !lenis;
      if (nativeLock) root.classList.add("projector-hold-native");
      lenis?.stop();
    }

    return () => {
      if (dlg.open) dlg.close();
      if (!holdManaged) {
        root.classList.remove("projector-hold");
        root.classList.remove("projector-hold-native");
        lenis?.start();
      }
      returnFocus.current?.focus?.();
    };
  }, [video, lenis, holdManaged]);

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-label={video ? `Watching ${video.title}` : undefined}
      className="w-[min(64rem,92vw)] overscroll-contain rounded-3xl border border-hairline bg-ink-2 p-4 text-bone shadow-dialog backdrop:bg-ink/85 backdrop:backdrop-blur-sm"
    >
      {video && (
        <div>
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <p className="font-meta text-[0.6rem] tracking-[0.35em] text-smoke">
              {video.catalogNumber} · {video.duration}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="relative inline-flex items-center font-meta text-[0.6rem] tracking-[0.35em] text-bone-dim transition-[color,scale] duration-[180ms] ease-[cubic-bezier(0.23,1,0.32,1)] before:absolute before:-inset-x-3 before:-inset-y-[15px] before:content-[''] hover:text-amber active:scale-[0.97]"
              aria-label="Close"
            >
              <span className="-me-[0.35em]">✕ CLOSE</span>
            </button>
          </div>

          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?rel=0`}
            title={video.title}
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            className="aspect-video w-full rounded-lg bg-black outline outline-1 -outline-offset-1 outline-white/10"
          />

          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h3 className="font-meta text-xl uppercase tracking-[0.02em] leading-tight [text-wrap:balance]">
                {video.title}
              </h3>
              <p className="mt-1 font-meta text-[0.55rem] tracking-[0.3em] text-smoke">
                {video.creator.toUpperCase()} · {video.year}
              </p>
            </div>
            <a
              href={youtubeUrl(video.youtubeId)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center font-meta text-[0.6rem] tracking-[0.3em] text-amber underline-offset-4 hover:underline"
            >
              OPEN ON YOUTUBE ↗
            </a>
          </div>
        </div>
      )}
    </dialog>
  );
}
