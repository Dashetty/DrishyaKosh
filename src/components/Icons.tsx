/**
 * Bespoke animated SVG icons tailored to DrishyaKosh's 1.6px film-archive stroke weight.
 * Zero external animation runtime — pure CSS/SVG micro-interactions that respect
 * prefers-reduced-motion automatically.
 */

export function ArchiveDownIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 18 18"
      fill="none"
      className={`dk-icon dk-icon-down ${className}`}
    >
      <path
        className="dk-icon-stem"
        d="M9 2.75V14.25"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        className="dk-icon-head"
        d="M4.25 10L9 14.75L13.75 10"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ReelNavArrowIcon({
  dir,
  className = 'ri-nav-arrow',
}: {
  dir: 'prev' | 'next';
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 16 16"
      fill="none"
      className={`dk-icon dk-icon-nav dk-icon-nav--${dir} ${className}`}
    >
      <path
        className="dk-icon-head"
        d={dir === 'prev' ? 'M10.5 3L5.5 8L10.5 13' : 'M5.5 3L10.5 8L5.5 13'}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PlayReelIcon({ className = 'ri-play-icon' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      className={`dk-icon dk-icon-play ${className}`}
    >
      <path
        className="dk-icon-glyph"
        d="M8 6L18 12L8 18V6Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ExternalLaunchIcon({ className = 'size-3.5' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 16 16"
      fill="none"
      className={`dk-icon dk-icon-launch ${className}`}
    >
      <path
        className="dk-icon-head"
        d="M4.5 11.5L11.5 4.5M6 4.5H11.5V10"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SurpriseTicketIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 18 18"
      fill="none"
      className={`dk-icon dk-icon-surprise ${className}`}
    >
      <path
        d="M2.5 5.5A1.5 1.5 0 0 1 4 4H14A1.5 1.5 0 0 1 15.5 5.5V7.25A1.75 1.75 0 0 0 15.5 10.75V12.5A1.5 1.5 0 0 1 14 14H4A1.5 1.5 0 0 1 2.5 12.5V10.75A1.75 1.75 0 0 0 2.5 7.25V5.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        className="dk-icon-spark"
        d="M9 6.75V11.25M6.75 9H11.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function RewindTopIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 18 18"
      fill="none"
      className={`dk-icon dk-icon-rewind ${className}`}
    >
      <path
        className="dk-icon-head"
        d="M4.5 12.25L9 7.75L13.5 12.25"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        className="dk-icon-head-top"
        d="M4.5 8L9 3.5L13.5 8"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ScrollRightCueIcon({ className = 'h-3.5 w-7' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 28 14"
      fill="none"
      className={`dk-icon dk-icon-scroll-right ${className}`}
    >
      <path
        className="dk-icon-scroll-shaft"
        d="M2 7H24"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        className="dk-icon-scroll-tip"
        d="M19 2.5L24.5 7L19 11.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CloseTicketIcon({ className = 'size-4' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 16 16"
      fill="none"
      className={`dk-icon dk-icon-close ${className}`}
    >
      <path
        d="M4 4L12 12M12 4L4 12"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
