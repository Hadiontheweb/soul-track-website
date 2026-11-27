"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { RotateCcw, SearchX } from "lucide-react";
import type { Photo } from "@/lib/types";
import { useFilteredPhotos, useStore } from "@/store/gallery";
import PhotoCard from "./PhotoCard";
import { cn } from "@/lib/utils";

function useColumnCount(): number {
  const [cols, setCols] = useState(3);
  useEffect(() => {
    const compute = () => {
      const w = window.innerWidth;
      setCols(w < 640 ? 1 : w < 1024 ? 2 : 3);
    };
    compute();
    window.addEventListener("resize", compute, { passive: true });
    return () => window.removeEventListener("resize", compute);
  }, []);
  return cols;
}

export default function MasonryGrid() {
  const photos = useFilteredPhotos();
  const cols = useColumnCount();
  const prefersReducedMotion = useReducedMotion();
  const setCategory = useStore((s) => s.setCategory);
  const setQuery = useStore((s) => s.setQuery);
  const setOrientation = useStore((s) => s.setOrientation);
  const clearColorFilters = useStore((s) => s.clearColorFilters);
  const galleryError = useStore((s) => s.galleryError);
  const hasFeatureRow = photos.length >= 3;
  const featuredPhotos = hasFeatureRow ? photos.slice(0, 3) : [];
  const gridPhotos = hasFeatureRow ? photos.slice(3) : photos;
  const gridColumnCount = Math.min(cols, gridPhotos.length) || 1;

  // Greedy shortest-column distribution keeps rows book-like
  const columns = useMemo(() => {
    const lists: Photo[][] = Array.from({ length: gridColumnCount }, () => []);
    const heights = new Array(gridColumnCount).fill(0);
    for (const p of gridPhotos) {
      const h = p.height / p.width;
      const target = heights.indexOf(Math.min(...heights));
      lists[target].push(p);
      heights[target] += h + 0.035; // include gap
    }
    return lists;
  }, [gridPhotos, gridColumnCount]);

  const resetAll = () => {
    setCategory("All");
    setQuery("");
    setOrientation("all");
    clearColorFilters();
  };

  if (photos.length === 0) {
    return (
      <div className="mx-auto flex max-w-[1600px] flex-col items-center gap-4 px-5 py-32 text-center sm:px-8">
        {galleryError && (
          <p role="alert" className="mb-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            {galleryError}
          </p>
        )}
        <span className="glass grid size-14 place-items-center rounded-full">
          <SearchX size={22} strokeWidth={1.5} className="text-ink-500" />
        </span>
        <h3 className="headline text-2xl font-bold text-ink-900">
          Nothing printed in this tone — yet.
        </h3>
        <p className="max-w-sm text-sm leading-relaxed text-ink-500">
          The archive holds no frames matching these filters. Soften a
          constraint, or clear everything and start again.
        </p>
        <motion.button
          whileTap={{ scale: 0.94 }}
          onClick={resetAll}
          className="mt-2 flex items-center gap-2 rounded-pill bg-ink-900 px-5 py-2.5 text-sm font-semibold text-canvas shadow-elevation-sm hover:-translate-y-0.5 transition-transform"
        >
          <RotateCcw size={14} strokeWidth={2.5} />
          Reset the plate
        </motion.button>
      </div>
    );
  }

  const cardTransition = prefersReducedMotion
    ? { duration: 0 }
    : {
        layout: {
          type: "tween" as const,
          duration: 0.36,
          ease: [0.22, 1, 0.36, 1],
        },
        opacity: { duration: 0.24, ease: "easeOut" },
        y: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
        scale: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
      };

  const renderPhoto = (photo: Photo, featured = false, aspectRatio?: number) => (
    <motion.div
      key={photo.id}
      layout="position"
      layoutId={`card-${photo.id}`}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 34, scale: 0.98 }}
      whileInView={prefersReducedMotion ? undefined : { opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.15 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={cardTransition}
    >
      <PhotoCard
        photo={photo}
        index={photo.curatedOrder}
        featured={featured}
        aspectRatio={aspectRatio}
      />
    </motion.div>
  );

  return (
    <motion.section
      className="w-full overflow-hidden bg-canvas py-6 text-ink-900 sm:py-8"
      initial={false}
    >
      <div className="mx-auto max-w-[1600px] px-5 sm:px-8">
        {galleryError && (
          <p role="alert" className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            {galleryError}
          </p>
        )}
        {featuredPhotos.length > 0 && (
          <div className="mb-4 grid gap-4 md:grid-cols-[2fr_1fr]">
            {renderPhoto(featuredPhotos[0], true, 1.5)}
            {featuredPhotos.length > 1 && (
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-1">
                {featuredPhotos.slice(1).map((photo) => renderPhoto(photo, false, 1.5))}
              </div>
            )}
          </div>

        )}

        <div className="flex gap-4 sm:gap-5">
          {columns.map((list, ci) => (
            <div key={ci} className={cn("flex min-w-0 flex-1 flex-col", "gap-4 sm:gap-5")}>
              {list.map((photo) => renderPhoto(photo))}
            </div>
          ))}
        </div>
      </div>
    </motion.section>
  );
}
