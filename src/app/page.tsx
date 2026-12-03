"use client";

import { useState, useEffect } from "react";
import { TitleCard } from "@/components/TitleCard";
import { Prelude } from "@/components/Prelude";
import { ReelIndex } from "@/components/ReelIndex";
import { Footer } from "@/components/Footer";
import { categories, videos } from "@/data/videos";
import type { Category } from "@/types";

/**
 * The page composition: intro panel → opening card → the video list → footer.
 * The carousel, linear strip (ReelStrip/Intertitle), taffy Hero, chooser and
 * fixed SiteNav are unwired; those files remain for history.
 * Selection state lives here so the header tabs, ?category= deep links and
 * the Footer's category rows all drive the same filter — no scroll gliding.
 */
export default function Home() {
  const [active, setActive] = useState<Category | null>(null);

  // Deep link the active Category (?category=slug) — read on mount only,
  // since this route is statically prerendered (no URL at HTML-build time).
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("category");
    if (!slug) return;
    setActive(categories.find((c) => c.slug === slug) ?? null);
  }, []);

  const chooseCategory = (category: Category | null) => {
    setActive(category);
    history.replaceState(
      null,
      "",
      category ? `?category=${category.slug}` : window.location.pathname,
    );
  };

  const shown = active ? videos.filter((v) => v.category === active.slug) : videos;

  return (
    <>
      <Prelude />
      <TitleCard />
      <main>
        <ReelIndex
          videos={shown}
          category={active}
          onPickCategory={chooseCategory}
        />
      </main>
      <Footer categories={categories} onPickCategory={chooseCategory} />
    </>
  );
}
