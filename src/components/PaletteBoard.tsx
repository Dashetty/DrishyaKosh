"use client";

import { useEffect } from "react";

/**
 * TEMPORARY — the red-whisper palette sheet.
 *
 * Shows the ground that was picked and every token that sits on it, with the
 * ratio each one measures against that ground. Not a picker any more: the
 * ground is `--color-landing` in globals.css.
 *
 * Every ratio below was measured from the declared values, never estimated.
 * All values are inside sRGB except `--color-signal`, which is out of gamut and
 * clips to `#ff0000` in the browser, as the experiment doc notes.
 *
 * Delete this file and its `<PaletteBoard />` line in Footer.tsx once the
 * palette is signed off.
 */

const GROUND = {
  name: "Red whisper",
  hex: "#3b0f16",
  oklch: "oklch(0.245 0.07 14)",
};

type Row = {
  role: string;
  token: string;
  value: string;
  hex: string;
  ratio?: string;
  note?: string;
};

type Group = { label: string; rows: Row[] };

const GROUPS: Group[] = [
  {
    label: "Ground · proposed steps",
    rows: [
      {
        role: "Deep",
        token: "--color-landing-deep",
        value: "oklch(0.185 0.048 14)",
        hex: "#24080c",
        note: "veils, scrims, shadow wells",
      },
      {
        role: "Ground",
        token: "--color-landing",
        value: "oklch(0.245 0.07 14)",
        hex: "#3b0f16",
        note: "the page ground — in use",
      },
      {
        role: "Raised",
        token: "--color-landing-raised",
        value: "oklch(0.30 0.078 14)",
        hex: "#4d1a22",
        note: "cards, pills, panels on the ground",
      },
    ],
  },
  {
    label: "Paper on the ground",
    rows: [
      {
        role: "Display + body",
        token: "--color-bone",
        value: "oklch(0.925 0.055 85)",
        hex: "#f7e4bd",
        ratio: "13.31",
        note: "AA and AAA at any size",
      },
      {
        role: "Secondary",
        token: "--color-bone-dim",
        value: "oklch(0.74 0.052 80)",
        hex: "#bca886",
        ratio: "7.18",
        note: "AA at any size",
      },
      {
        role: "Meta labels",
        token: "--color-smoke",
        value: "oklch(0.68 0.062 72)",
        hex: "#b1936e",
        ratio: "5.72",
        note: "AA at 0.55–0.75rem — the reason this ground wins",
      },
    ],
  },
  {
    label: "Accents",
    rows: [
      {
        role: "Hand-written",
        token: "--color-amber",
        value: "oklch(0.775 0.13 78)",
        hex: "#e3ab4a",
        ratio: "8.04",
        note: "gems, goldies, hover fill",
      },
      {
        role: "Label red",
        token: "--color-signal",
        value: "oklch(0.628 0.258 29.2)",
        hex: "#ff0001",
        ratio: "4.16",
        note: "large text only; clips to #ff0000",
      },
      {
        role: "Label red, lifted",
        token: "--color-signal-lift",
        value: "oklch(0.72 0.174 22)",
        hex: "#ff7072",
        ratio: "6.20",
        note: "small red labels on this ground",
      },
      {
        role: "CINEMA spine",
        token: "--color-teal",
        value: "oklch(0.66 0.099 195)",
        hex: "#33a5a5",
        ratio: "5.59",
      },
      {
        role: "SHORT FILMS spine",
        token: "--color-rust",
        value: "oklch(0.66 0.125 42)",
        hex: "#d17652",
        ratio: "5.10",
      },
    ],
  },
  {
    label: "Line",
    rows: [
      {
        role: "Hairline",
        token: "--color-hairline",
        value: "oklch(0.925 0.055 85 / 0.16)",
        hex: "#7d6a58",
        note: "renders as this over the ground",
      },
    ],
  },
];

export function PaletteBoard() {
  // the sheet is a proposal, not a picker — clear any ground the old board set
  useEffect(() => {
    return () => {
      document.documentElement.style.removeProperty("--color-landing");
    };
  }, []);

  return (
    <section
      aria-labelledby="palette-board-label"
      className="w-full max-w-3xl text-left"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2
          id="palette-board-label"
          className="font-meta text-[0.6rem] tracking-[0.5em] text-smoke uppercase"
        >
          Palette — {GROUND.name}
        </h2>
        <p className="font-meta text-[0.55rem] tracking-[0.3em] text-bone-dim uppercase">
          {GROUND.hex} · {GROUND.oklch}
        </p>
      </div>

      <p className="mt-3 max-w-lg font-body text-[0.75rem] leading-relaxed text-bone-dim">
        The full set that goes with this ground. Ratios are measured against{" "}
        {GROUND.hex}, not the page ink. The hand-written red is the one decision
        left.
      </p>

      {/* the ground, dressed in the page's own type */}
      <div
        className="mt-6 flex flex-col gap-6 p-6 sm:p-8"
        style={{ backgroundColor: GROUND.hex }}
      >
        <div className="flex items-start justify-between gap-4">
          <span className="font-display text-[0.62rem] leading-none font-medium tracking-[0.2em] text-bone uppercase">
            Drishyakosh
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-bone ps-3 pe-1 font-display text-[0.55rem] leading-none font-medium tracking-[0.16em] text-ink uppercase">
            Archive
            <span className="grid size-6 place-items-center rounded-full bg-ink text-bone">
              ↓
            </span>
          </span>
        </div>

        <p className="font-body text-[0.8rem] leading-relaxed text-bone">
          I spend an unreasonable amount of time watching YouTube, which often
          lands me on a lot of{" "}
          <span className="font-hand text-[1.25em] leading-none text-amber">
            gems.
          </span>
        </p>

        {/* the one open question: which red reads on a red ground */}
        <div className="grid grid-cols-1 gap-3 border-t border-bone/15 pt-4 sm:grid-cols-2">
          <p className="flex items-baseline gap-3">
            <span className="font-hand text-[1.35rem] leading-none text-signal">
              i am
            </span>
            <span className="font-meta text-[0.5rem] tracking-[0.24em] text-bone-dim uppercase">
              Signal · 4.16:1
            </span>
          </p>
          <p className="flex items-baseline gap-3">
            <span className="font-hand text-[1.35rem] leading-none text-signal-lift">
              i am
            </span>
            <span className="font-meta text-[0.5rem] tracking-[0.24em] text-bone-dim uppercase">
              Lift · 6.20:1
            </span>
          </p>
        </div>
      </div>

      {GROUPS.map((group) => (
        <div key={group.label} className="mt-8">
          <p className="font-meta text-[0.55rem] tracking-[0.4em] text-smoke uppercase">
            {group.label}
          </p>
          <ul className="mt-2 divide-y divide-hairline border-y border-hairline">
            {group.rows.map((row) => (
              <li
                key={row.token}
                className="flex items-center gap-3 py-2.5 text-left"
              >
                <span
                  aria-hidden
                  className="size-9 shrink-0 rounded-[2px] border border-bone/15"
                  style={{ backgroundColor: row.hex }}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-meta text-[0.6rem] tracking-[0.22em] text-bone uppercase">
                      {row.role}
                    </span>
                    {row.ratio && (
                      <span className="font-meta text-[0.55rem] tracking-[0.18em] text-amber uppercase tabular-nums">
                        {row.ratio}:1
                      </span>
                    )}
                  </span>
                  <span className="truncate font-meta text-[0.55rem] tracking-[0.12em] text-smoke">
                    {row.token} · {row.hex} · {row.value}
                  </span>
                  {row.note && (
                    <span className="font-body text-[0.68rem] leading-snug text-bone-dim">
                      {row.note}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <p className="mt-3 font-meta text-[0.55rem] tracking-[0.2em] text-smoke uppercase">
        Measured from declared values · sRGB · temporary sheet
      </p>
    </section>
  );
}
