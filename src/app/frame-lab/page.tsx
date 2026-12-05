"use client";

// TEMPORARY frame comparison lab. It mounts four routes for the viewfinder
// texture on the live portrait. Delete this route, frame-lab.css and
// public/frame-lab once Hardeep picks one.

import { useState, type ReactNode } from "react";
import "./frame-lab.css";

function Portrait({ className }: { className: string }) {
  return (
    <picture>
      <source type="image/avif" srcSet="/curator-portrait@2x.avif" />
      <source type="image/webp" srcSet="/curator-portrait@2x.webp" />
      <img
        src="/curator-portrait@2x.webp"
        alt="Hardeep Dilip Shetty, smiling in front of a massive tree"
        width={1400}
        height={1750}
        loading="eager"
        className={className}
      />
    </picture>
  );
}

function Panel({
  label,
  title,
  note,
  tape,
  children,
}: {
  label: string;
  title: string;
  note: string;
  tape: boolean;
  children: ReactNode;
}) {
  return (
    <section className="flex w-[min(19rem,66vw)] flex-col md:w-[21rem]">
      <p className="font-meta text-[0.66rem] leading-none tracking-[0.2em] text-smoke uppercase">
        {label}
      </p>
      <h2 className="mt-2 font-display text-[0.95rem] leading-[1.25] text-bone">
        {title}
      </h2>
      <div className="relative mt-6">
        {tape ? (
          <>
            <span
              aria-hidden
              className="absolute -top-3 left-8 z-20 block h-6 w-24 rotate-[-7deg] bg-bone/30"
            />
            <span
              aria-hidden
              className="absolute -right-6 -bottom-4 z-20 block h-6 w-20 rotate-[6deg] bg-bone/25"
            />
          </>
        ) : null}
        {children}
      </div>
      <p className="mt-5 text-[0.78rem] leading-[1.5] text-smoke">{note}</p>
    </section>
  );
}

export default function FrameLab() {
  const [tape, setTape] = useState(true);

  return (
    <main className="min-h-svh bg-landing px-5 py-10 text-bone md:px-10 md:py-14">
      <div className="mx-auto max-w-[45rem]">
        <header>
          <p className="font-meta text-[0.66rem] leading-none tracking-[0.22em] text-smoke uppercase">
            Temporary comparison
          </p>
          <h1 className="mt-3 font-display text-[1.35rem] leading-[1.2] md:text-[1.6rem]">
            Four ways to put the viewfinder on the portrait
          </h1>
          <p className="mt-4 max-w-[38rem] text-[0.86rem] leading-[1.6] text-smoke">
            Each card below is the live portrait block at its real size on this
            screen: about 255 by 320 pixels on a phone, 336 by 420 pixels from
            768 wide. The red ground, the portrait grade and the tape strips
            are the real ones.
          </p>
          <label className="mt-6 inline-flex cursor-pointer items-center gap-2.5 font-meta text-[0.7rem] tracking-[0.12em] text-bone uppercase">
            <input
              type="checkbox"
              checked={tape}
              onChange={(event) => setTape(event.target.checked)}
              className="size-4 accent-bone"
            />
            Show the tape strips
          </label>
        </header>

        <div className="mx-auto mt-10 grid grid-cols-1 justify-items-center gap-x-10 gap-y-14 md:grid-cols-2">
          <Panel
            label="Today"
            title="No frame"
            note="The current card. A 1.9rem radius, a hairline and the paper shadow."
            tape={tape}
          >
            <div className="overflow-hidden rounded-[1.9rem] border border-bone/25 shadow-paper">
              <Portrait className="portrait-grade block aspect-4/5 w-full object-cover" />
            </div>
          </Panel>

          <Panel
            label="Route 1"
            title="Matte the centre"
            note="The cream ring cut from the scan, with a soft inner edge. The ring is stretched about 25 percent taller because the scan is near square. The exposure scale is lost."
            tape={tape}
          >
            <div className="relative overflow-hidden rounded-[1.9rem] shadow-paper">
              <Portrait className="portrait-grade block aspect-4/5 w-full object-cover" />
              <img
                src="/frame-lab/route1-frame-3x.webp"
                alt=""
                aria-hidden
                width={1008}
                height={1260}
                className="pointer-events-none absolute inset-0 block h-full w-full select-none"
              />
            </div>
          </Panel>

          <Panel
            label="Route 2"
            title="Border image"
            note="Only the ring is drawn, so the window needs no alpha. The card loses its 1.9rem radius and the inner edge is a hard cut."
            tape={tape}
          >
            <div className="lab-r2 relative aspect-4/5 w-full shadow-paper">
              <Portrait className="portrait-grade block h-full w-full object-cover" />
            </div>
          </Panel>

          <Panel
            label="Route 3"
            title="Clean 4:5 export"
            note="The same look as route 1, drawn clean at 4:5. This preview is a stand-in built from the current scan, so judge the shape and not the grain. The real file needs one export from you."
            tape={tape}
          >
            <div className="relative overflow-hidden rounded-[1.9rem] shadow-paper">
              <Portrait className="portrait-grade block aspect-4/5 w-full object-cover" />
              <img
                src="/frame-lab/route3-frame-3x.webp"
                alt=""
                aria-hidden
                width={1008}
                height={1260}
                className="pointer-events-none absolute inset-0 block h-full w-full select-none"
              />
            </div>
          </Panel>

          <Panel
            label="Route 4"
            title="Photo inside the frame"
            note="The whole scan becomes the card and the portrait is printed inside it. No alpha and no distortion. The portrait becomes near square, and the black margin and the exposure scale come with it."
            tape={tape}
          >
            <div className="relative overflow-hidden rounded-[1.9rem] border border-bone/25 shadow-paper">
              <img
                src="/Retro%20Analog%20Viewfinder%20Overlay.png"
                alt=""
                aria-hidden
                width={1122}
                height={1402}
                className="block aspect-4/5 w-full object-cover"
              />
              {/* Portrait sits inside the cream card, 78 scan pixels in from
                  its edge. The scan is 1122 by 1402, the cream card is 980 by
                  950 at 66,200. */}
              <div
                className="absolute overflow-hidden"
                style={{
                  left: "12.834%",
                  top: "19.829%",
                  width: "73.44%",
                  height: "56.633%",
                }}
              >
                <Portrait className="portrait-grade block h-full w-full object-cover" />
                <span
                  aria-hidden
                  className="lab-inset pointer-events-none absolute inset-0"
                />
              </div>
            </div>
          </Panel>
        </div>

        <div className="mt-14 border-t border-bone/15 pt-6">
          <h2 className="font-meta text-[0.66rem] leading-none tracking-[0.2em] text-smoke uppercase">
            Spec for route 3
          </h2>
          <p className="mt-3 max-w-[38rem] text-[0.78rem] leading-[1.6] text-smoke">
            1008 by 1260 PNG, 24 bit with alpha. A transparent window of 840 by
            1092 pixels, centred. A ring of 84 pixels on all four sides. Outer
            corner radius 90 pixels. That is 3x for the 336 by 420 card.
          </p>
          <p className="mt-4 max-w-[38rem] text-[0.78rem] leading-[1.6] text-smoke">
            Open question: do the tape strips stay, or does the frame replace
            them? Nothing is deleted until you say.
          </p>
        </div>
      </div>
    </main>
  );
}
