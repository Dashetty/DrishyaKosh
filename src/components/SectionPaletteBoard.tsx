"use client";

/**
 * TEMPORARY — where the rest of the page's colour can go.
 *
 * The landing ground is settled (#3b0f16) and the hand marks are settled
 * (#e8b04a). This board asks the next question: how many accent hues the other
 * sections carry. Three directions, each drawn with the real tokens on the real
 * grounds.
 *
 * Delete this file and its block in Footer.tsx once a direction is chosen.
 */

const T = {
  ink: "#140c07",
  ink2: "#281b10",
  landing: "#3b0f16",
  bone: "#f7e4bd",
  boneDim: "#bca886",
  smoke: "#b1936e",
  amber: "#e3ab4a",
  hand: "#e8b04a",
  signal: "#ff0000",
  teal: "#33a5a5",
  rust: "#d17652",
  paper: "#ded7c7",
};

type Swatch = { color: string; label: string };

type Section = {
  name: string;
  ground: string;
  groundName: string;
  swatches: Swatch[];
};

type Option = {
  id: string;
  name: string;
  accents: string;
  verdict: string;
  note: string;
  sections: Section[];
};

const OPTIONS: Option[] = [
  {
    id: "as-built",
    name: "As built",
    accents: "5 accent hues",
    verdict: "Vivid, and busy",
    note: "Every Category owns a hue. The page carries five accents before any content arrives.",
    sections: [
      {
        name: "Landing",
        ground: T.landing,
        groundName: "landing",
        swatches: [
          { color: T.bone, label: "bone" },
          { color: T.smoke, label: "smoke" },
          { color: T.hand, label: "hand" },
        ],
      },
      {
        name: "Title card",
        ground: T.paper,
        groundName: "paper",
        swatches: [
          { color: T.ink, label: "ink" },
          { color: T.signal, label: "signal" },
        ],
      },
      {
        name: "Archive",
        ground: T.ink,
        groundName: "ink",
        swatches: [
          { color: T.bone, label: "bone" },
          { color: T.signal, label: "01" },
          { color: T.amber, label: "02" },
          { color: T.teal, label: "03" },
          { color: T.rust, label: "04" },
        ],
      },
      {
        name: "Ticket",
        ground: T.ink2,
        groundName: "ink-2",
        swatches: [
          { color: T.bone, label: "bone" },
          { color: T.signal, label: "signal" },
          { color: T.amber, label: "amber" },
        ],
      },
      {
        name: "Footer",
        ground: T.ink,
        groundName: "ink",
        swatches: [
          { color: T.bone, label: "bone" },
          { color: T.smoke, label: "smoke" },
          { color: T.amber, label: "amber" },
        ],
      },
    ],
  },
  {
    id: "two",
    name: "Two accents",
    accents: "amber + signal",
    verdict: "Clean, still colour-coded",
    note: "Teal and rust retire. Categories stay apart by number, order and title, not by hue.",
    sections: [
      {
        name: "Landing",
        ground: T.landing,
        groundName: "landing",
        swatches: [
          { color: T.bone, label: "bone" },
          { color: T.smoke, label: "smoke" },
          { color: T.hand, label: "hand" },
        ],
      },
      {
        name: "Title card",
        ground: T.paper,
        groundName: "paper",
        swatches: [
          { color: T.ink, label: "ink" },
          { color: T.signal, label: "signal" },
        ],
      },
      {
        name: "Archive",
        ground: T.ink,
        groundName: "ink",
        swatches: [
          { color: T.bone, label: "bone" },
          { color: T.signal, label: "01" },
          { color: T.amber, label: "02-04" },
        ],
      },
      {
        name: "Ticket",
        ground: T.ink2,
        groundName: "ink-2",
        swatches: [
          { color: T.bone, label: "bone" },
          { color: T.signal, label: "signal" },
          { color: T.amber, label: "amber" },
        ],
      },
      {
        name: "Footer",
        ground: T.ink,
        groundName: "ink",
        swatches: [
          { color: T.bone, label: "bone" },
          { color: T.smoke, label: "smoke" },
          { color: T.amber, label: "amber" },
        ],
      },
    ],
  },
  {
    id: "one",
    name: "One accent",
    accents: "amber only",
    verdict: "Quietest, most editorial",
    note: "Red leaves the chrome and stays on the plate and on destructive actions. Spines turn neutral, numbered.",
    sections: [
      {
        name: "Landing",
        ground: T.landing,
        groundName: "landing",
        swatches: [
          { color: T.bone, label: "bone" },
          { color: T.smoke, label: "smoke" },
          { color: T.hand, label: "hand" },
        ],
      },
      {
        name: "Title card",
        ground: T.paper,
        groundName: "paper",
        swatches: [
          { color: T.ink, label: "ink" },
          { color: T.signal, label: "plate" },
        ],
      },
      {
        name: "Archive",
        ground: T.ink,
        groundName: "ink",
        swatches: [
          { color: T.bone, label: "bone" },
          { color: T.boneDim, label: "01-04" },
          { color: T.amber, label: "active" },
        ],
      },
      {
        name: "Ticket",
        ground: T.ink2,
        groundName: "ink-2",
        swatches: [
          { color: T.bone, label: "bone" },
          { color: T.boneDim, label: "meta" },
        ],
      },
      {
        name: "Footer",
        ground: T.ink,
        groundName: "ink",
        swatches: [
          { color: T.bone, label: "bone" },
          { color: T.smoke, label: "smoke" },
          { color: T.amber, label: "amber" },
        ],
      },
    ],
  },
];

export function SectionPaletteBoard() {
  return (
    <section
      aria-labelledby="section-palette-label"
      className="w-full max-w-3xl text-left"
    >
      <h2
        id="section-palette-label"
        className="font-meta text-[0.6rem] tracking-[0.5em] text-smoke uppercase"
      >
        Section palettes
      </h2>

      <p className="mt-3 max-w-lg font-body text-[0.75rem] leading-relaxed text-bone-dim">
        The landing ground and the hand marks are settled. What is still open is
        how many accent hues the other sections carry. Each strip shows a
        section&apos;s ground, its text steps and its accents.
      </p>

      <ul className="mt-6 grid grid-cols-1 gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-3">
        {OPTIONS.map((option) => (
          <li key={option.id} className="bg-ink">
            <div className="flex flex-col gap-1 px-4 pt-4 pb-3">
              <span className="font-meta text-[0.62rem] tracking-[0.28em] text-bone uppercase">
                {option.name}
              </span>
              <span className="font-meta text-[0.52rem] tracking-[0.2em] text-amber uppercase">
                {option.accents}
              </span>
              <span className="font-body text-[0.7rem] leading-snug text-bone-dim">
                {option.verdict}
              </span>
            </div>

            <ul className="flex flex-col">
              {option.sections.map((section) => (
                <li
                  key={section.name}
                  className="flex items-center gap-2 border-t border-hairline px-3 py-2"
                >
                  <span
                    aria-hidden
                    className="size-6 shrink-0 rounded-[2px] border border-bone/15"
                    style={{ backgroundColor: section.ground }}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex items-baseline gap-1.5">
                      <span className="font-meta text-[0.55rem] tracking-[0.18em] text-bone uppercase">
                        {section.name}
                      </span>
                      <span className="font-meta text-[0.45rem] tracking-[0.14em] text-smoke uppercase">
                        {section.groundName}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center gap-1">
                      {section.swatches.map((swatch) => (
                        <span
                          key={swatch.label + swatch.color}
                          className="inline-flex items-center gap-1"
                        >
                          <span
                            aria-hidden
                            className="size-2 rounded-full"
                            style={{ backgroundColor: swatch.color }}
                          />
                          <span className="font-meta text-[0.45rem] tracking-[0.12em] text-bone-dim uppercase">
                            {swatch.label}
                          </span>
                        </span>
                      ))}
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            <p className="border-t border-hairline px-4 py-3 font-body text-[0.66rem] leading-snug text-smoke">
              {option.note}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-8 border-y border-hairline py-4">
        <p className="font-meta text-[0.55rem] tracking-[0.4em] text-smoke uppercase">
          What can go
        </p>
        <ul className="mt-2 flex flex-col gap-1.5">
          <li className="font-body text-[0.72rem] leading-snug text-bone-dim">
            Teal and rust as Category hues. Two tokens, four chip classes and a
            second meaning for colour.
          </li>
          <li className="font-body text-[0.72rem] leading-snug text-bone-dim">
            Signal red in chrome: the pill hover, the arrow disc and the star.
            One red, used as the plate, not as a button state.
          </li>
          <li className="font-body text-[0.72rem] leading-snug text-bone-dim">
            ink-2 as a second ground. The ticket can sit on ink with a paper
            face, which the paper image already gives it.
          </li>
        </ul>
      </div>

      <p className="mt-3 font-meta text-[0.55rem] tracking-[0.2em] text-smoke uppercase">
        Tokens as built · temporary board
      </p>
    </section>
  );
}
