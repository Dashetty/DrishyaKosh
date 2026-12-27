'use client';

import { useMemo } from 'react';

type Pt2 = [number, number];
type Sample = { u: number; v: number; nu: number; nv: number };

const SQRT2_INV = Math.SQRT1_2;
const K = 0.5; // 2:1 isometric elevation (Cam(45, 0.5, S))
const SCALE = 1.65;
const CX = 200;
const CY = 152;

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** 2:1 isometric projection matching @lucasmarkes/hairline Cam(45, 0.5, S). */
function project(x: number, y: number, z: number): Pt2 {
  const sx = CX + (x - y) * SQRT2_INV * SCALE;
  const sy = CY + ((x + y) * SQRT2_INV * K - z) * SCALE;
  return [r2(sx), r2(sy)];
}

/** Whether a ring normal faces the 45° isometric camera. */
function isFront(s: Sample): boolean {
  return s.nu + s.nv > 0;
}

/** Rounded rectangle ring of samples in the xy plane. */
function rrect(x0: number, y0: number, x1: number, y1: number, r: number, steps = 5): Sample[] {
  const rad = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
  const corners: Array<[number, number, number, number]> = [
    [x1 - rad, y1 - rad, 0, Math.PI / 2],
    [x0 + rad, y1 - rad, Math.PI / 2, Math.PI],
    [x0 + rad, y0 + rad, Math.PI, (3 * Math.PI) / 2],
    [x1 - rad, y0 + rad, (3 * Math.PI) / 2, Math.PI * 2],
  ];
  const out: Sample[] = [];
  for (const [cx, cy, a0, a1] of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      out.push({ u: cx + rad * ca, v: cy + rad * sa, nu: ca, nv: sa });
    }
  }
  return out;
}

/** Circular ring of samples centred at (cx, cy). */
function circ(cx: number, cy: number, radius: number, steps = 24): Sample[] {
  const out: Sample[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    out.push({ u: cx + radius * ca, v: cy + radius * sa, nu: ca, nv: sa });
  }
  return out;
}

function ringAt(ring: Sample[], z: number): Pt2[] {
  return ring.map((s) => project(s.u, s.v, z));
}

/** Monotone-chain 2D convex hull for clean rounded-prism silhouettes (Rule 09). */
function hull(points: Pt2[]): Pt2[] {
  const pts = points.toSorted((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
  if (pts.length <= 2) return pts;
  const cross = (o: Pt2, a: Pt2, b: Pt2) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Pt2[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: Pt2[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

function frontRun(ring: Sample[]): Sample[] {
  const n = ring.length;
  let start = -1;
  for (let i = 0; i < n; i++) {
    if (isFront(ring[i]) && !isFront(ring[(i - 1 + n) % n])) {
      start = i;
      break;
    }
  }
  if (start === -1) return ring.filter(isFront);
  const out: Sample[] = [];
  for (let i = 0; i < n; i++) {
    const s = ring[(start + i) % n];
    if (!isFront(s)) break;
    out.push(s);
  }
  return out;
}

function poly(pts: Pt2[]): string {
  if (!pts.length) return '';
  return `M${pts.map(([x, y]) => `${x} ${y}`).join('L')}Z`;
}

function openPath(pts: Pt2[]): string {
  if (!pts.length) return '';
  return `M${pts.map(([x, y]) => `${x} ${y}`).join('L')}`;
}

function seg(a: Pt2, b: Pt2): string {
  return `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
}

function prism(outer: Sample[], inner: Sample[], z0: number, z1: number) {
  const sil = poly(hull([...ringAt(outer, z0), ...ringAt(outer, z1)]));
  const crease = openPath(ringAt(frontRun(inner), z1));
  return { sil, crease };
}

/**
 * Centerpiece Hairline isometric figure ("Show, don't tell"):
 * A narrow phone slab rests on a drafting bed while a wide widescreen cinema
 * plate holding DrishyaKosh's film-reel emblem gently lowers and lifts above
 * it on animated alignment calipers — visually showing mobile layout work in
 * progress with zero labels inside the drawing (Rule 10).
 */
export function MobileWipHairline() {
  const geom = useMemo(() => {
    // 1. Narrow phone slab resting on ground (z = 0..8)
    const phoneOuter = rrect(-25, -48, 25, 48, 9, 5);
    const phoneInner = rrect(-22.8, -45.8, 22.8, 45.8, 6.8, 5);
    const phone = prism(phoneOuter, phoneInner, 0, 8);

    // Phone recessed screen + speaker bar on top (z = 8)
    const phoneScreen = poly(ringAt(rrect(-19.5, -39, 19.5, 39, 4.5, 4), 8));
    const phoneSpeaker = seg(project(-5.5, -43, 8), project(5.5, -43, 8));

    // Drafting bed tick marks & dashed widescreen shadow footprint on ground (z = 0)
    const wideFootprint = poly(ringAt(rrect(-56, -34, 56, 34, 6, 4), 0));
    const bedGuides = [
      seg(project(-66, -34, 0), project(-59, -34, 0)),
      seg(project(59, 34, 0), project(66, 34, 0)),
      seg(project(-25, -57, 0), project(-25, -51, 0)),
      seg(project(25, 51, 0), project(25, 57, 0)),
    ].join('');

    // Three sequential progress dots on the drafting bed (Rule 04 & 10)
    const dots = [
      { pt: project(-48, 44, 0), cls: 'mobile-wip-dot' },
      { pt: project(-41, 44, 0), cls: 'mobile-wip-dot mobile-wip-dot-2' },
      { pt: project(-34, 44, 0), cls: 'mobile-wip-dot mobile-wip-dot-3' },
    ];

    // 2. Wide cinema archive frame hovering above the phone (z = 34..40)
    const zBase = 34;
    const zTop = 40;
    const wideOuter = rrect(-56, -34, 56, 34, 7, 5);
    const wideInner = rrect(-53.8, -31.8, 53.8, 31.8, 5, 5);
    const wide = prism(wideOuter, wideInner, zBase, zTop);

    // 35mm sprocket perforations along left & right edges of the wide frame (z = zTop)
    const sprockets = [-22, -11, 0, 11, 22]
      .flatMap((y) => [
        poly(ringAt(rrect(-50, y - 2.6, -45.5, y + 2.6, 1, 2), zTop)),
        poly(ringAt(rrect(45.5, y - 2.6, 50, y + 2.6, 1, 2), zTop)),
      ])
      .join('');

    // DrishyaKosh film-reel emblem seated inside the wide cinema frame (z = zTop)
    const reelRim = poly(ringAt(circ(0, 0, 17, 28), zTop));
    const reelHub = poly(ringAt(circ(0, 0, 4.4, 16), zTop));
    const reelSpokes = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((ang) =>
      poly(ringAt(circ(Math.cos(ang) * 10, Math.sin(ang) * 10, 3.2, 12), zTop)),
    );

    // Dashed vertical alignment calipers from the 4 corners of the wide plate down to ground
    const caliperPts: Array<[number, number]> = [
      [-52, -30],
      [52, -30],
      [52, 30],
      [-52, 30],
    ];
    const calipers = caliperPts
      .map(([x, y]) => seg(project(x, y, 0), project(x, y, zBase)))
      .join('');

    return {
      phone,
      phoneScreen,
      phoneSpeaker,
      wideFootprint,
      bedGuides,
      dots,
      wide,
      sprockets,
      reelRim,
      reelHub,
      reelSpokes,
      calipers,
    };
  }, []);

  return (
    <div
      role="img"
      aria-label="Isometric illustration of a wide cinema archive frame being fitted onto a narrow phone screen"
      className="w-full max-w-[340px]"
    >
      <svg
        viewBox="0 0 400 264"
        className="block h-auto w-full select-none"
        aria-hidden="true"
        focusable="false"
      >
        {/* Dashed widescreen footprint + drafting corner ticks on the ground */}
        <path
          d={geom.wideFootprint}
          fill="none"
          stroke="var(--color-bone-dim)"
          strokeOpacity="0.22"
          strokeWidth="0.9"
          strokeDasharray="3 3"
        />
        <path
          d={geom.bedGuides}
          fill="none"
          stroke="var(--color-bone-dim)"
          strokeOpacity="0.38"
          strokeWidth="1"
          strokeDasharray="2.5 2.5"
          strokeLinecap="round"
        />

        {/* Sequential pulsing progress dots (Rule 04 & 10) */}
        {geom.dots.map((d, i) => (
          <ellipse
            key={i}
            cx={d.pt[0]}
            cy={d.pt[1]}
            rx="2.6"
            ry="1.3"
            fill="var(--color-amber)"
            className={d.cls}
          />
        ))}

        {/* Narrow phone slab (opaque ground fill hides lines behind it — Rule 06) */}
        <path
          d={geom.phone.sil}
          fill="var(--color-landing)"
          stroke="var(--color-bone)"
          strokeOpacity="0.78"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path
          d={geom.phone.crease}
          fill="none"
          stroke="var(--color-bone-dim)"
          strokeOpacity="0.32"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <path
          d={geom.phoneScreen}
          fill="none"
          stroke="var(--color-bone-dim)"
          strokeOpacity="0.26"
          strokeWidth="0.9"
        />
        <path
          d={geom.phoneSpeaker}
          fill="none"
          stroke="var(--color-bone-dim)"
          strokeOpacity="0.45"
          strokeWidth="1.1"
          strokeLinecap="round"
        />

        {/* Animated dashed vertical alignment calipers */}
        <path
          d={geom.calipers}
          fill="none"
          stroke="var(--color-bone-dim)"
          strokeOpacity="0.32"
          strokeWidth="0.9"
          strokeDasharray="3 3"
          className="mobile-wip-dash"
        />

        {/* Wide cinema archive plate + DrishyaKosh reel gently fitting toward phone */}
        <g className="mobile-wip-plate">
          <path
            d={geom.wide.sil}
            fill="var(--color-landing)"
            stroke="var(--color-amber)"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <path
            d={geom.wide.crease}
            fill="none"
            stroke="var(--color-amber)"
            strokeOpacity="0.38"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
          <path
            d={geom.sprockets}
            fill="none"
            stroke="var(--color-bone-dim)"
            strokeOpacity="0.38"
            strokeWidth="0.85"
          />
          <path
            d={geom.reelRim}
            fill="none"
            stroke="var(--color-amber)"
            strokeOpacity="0.88"
            strokeWidth="1.15"
          />
          <path
            d={geom.reelHub}
            fill="none"
            stroke="var(--color-amber)"
            strokeOpacity="0.72"
            strokeWidth="0.95"
          />
          {geom.reelSpokes.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke="var(--color-bone-dim)"
              strokeOpacity="0.54"
              strokeWidth="0.9"
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
