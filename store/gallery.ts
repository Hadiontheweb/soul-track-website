"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { colorBucketsOf } from "@/lib/colors";
import { isSupabaseConfigured, loadGallery } from "@/lib/supabase";
import { SEED_NATURE_PHOTOS } from "@/lib/seed";
import type { ColorBucket, Photo, SortMode } from "@/lib/types";

/* ---------------------------------------------------------------- */

export interface GalleryState {
  photos: Photo[];
  galleryError: string | null;
  query: string;
  category: string;
  colorFilters: ColorBucket[];
  orientation: "all" | "landscape" | "portrait" | "square";
  sort: SortMode;
  lightboxIndex: number | null;

  init: () => Promise<void>;
  addPhoto: (p: Photo) => void;
  removePhoto: (photoId: string) => void;
  setQuery: (q: string) => void;
  setCategory: (c: string) => void;
  toggleColor: (b: ColorBucket) => void;
  clearColorFilters: () => void;
  setOrientation: (o: GalleryState["orientation"]) => void;
  setSort: (s: SortMode) => void;
  addToDownloads: (photo: Photo) => void;
  registerExtracted: (photoId: string, colors: string[]) => void;
  openLightbox: (photoId: string) => void;
  closeLightbox: () => void;
  stepLightbox: (dir: 1 | -1) => void;
}

/** Instant navigators used for keyboard arrows inside the lightbox */
export function visiblePhotos(state: GalleryState): Photo[] {
  return selectFiltered(state);
}

function selectFiltered(state: Pick<GalleryState, "photos" | "query" | "category" | "colorFilters" | "orientation" | "sort">): Photo[] {
  const { query, category, colorFilters, orientation, sort, photos } = state;
  const q = query.trim().toLowerCase();

  let list = photos.filter((p) => {
    if (category !== "All" && p.category !== category) return false;
    if (orientation !== "all" && p.orientation !== orientation) return false;
    if (colorFilters.length > 0) {
      const buckets = colorBucketsOf(p);
      if (!colorFilters.every((c) => buckets.includes(c))) return false;
    }
    if (q) {
      const hay = [
        p.title,
        p.description ?? "",
        p.photographer.fullName,
        p.photographer.username,
        p.cameraModel,
        ...p.tags,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  switch (sort) {
    case "curated":
      list = [...list].sort((a, b) => a.curatedOrder - b.curatedOrder);
      break;
    case "trending":
      list = [...list].sort((a, b) => b.viewsCount - a.viewsCount);
      break;
    case "latest":
      list = [...list].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      break;
    case "downloads":
      list = [...list].sort((a, b) => b.downloadsCount - a.downloadsCount);
      break;
  }
  return list;
}

export function useFilteredPhotos(): Photo[] {
  const photos = useStore((s) => s.photos);
  const query = useStore((s) => s.query);
  const category = useStore((s) => s.category);
  const colorFilters = useStore((s) => s.colorFilters);
  const orientation = useStore((s) => s.orientation);
  const sort = useStore((s) => s.sort);

  return useMemo(
    () =>
      selectFiltered({
        photos,
        query,
        category,
        colorFilters,
        orientation,
        sort,
      }),
    [photos, query, category, colorFilters, orientation, sort],
  );
}

/* ---------------------------------------------------------------- */

export const useStore = create<GalleryState>()((set, get) => ({
  photos: [],
  galleryError: null,
  query: "",
  category: "All",
  colorFilters: [],
  orientation: "all",
  sort: "curated",
  lightboxIndex: null,

  init: async () => {
    if (!isSupabaseConfigured) {
      set({ photos: [...SEED_NATURE_PHOTOS], galleryError: null });
      return;
    }

    set({ photos: [], galleryError: null });

    try {
      const savedPhotos = await loadGallery();
      set({ photos: savedPhotos, galleryError: null });
    } catch (error) {
      console.error("Could not load stored archive photographs.", error);
      set({ galleryError: "Some stored photographs could not be loaded from the server." });
    }
  },

  addPhoto: (p) => set((s) => ({ photos: [p, ...s.photos.filter((photo) => photo.id !== p.id)] })),
  removePhoto: (photoId) =>
    set((s) => ({ photos: s.photos.filter((photo) => photo.id !== photoId) })),

  setQuery: (q) => set({ query: q }),
  setCategory: (c) => set({ category: c }),
  toggleColor: (b) =>
    set((s) => ({
      colorFilters: s.colorFilters.includes(b)
        ? s.colorFilters.filter((c) => c !== b)
        : [...s.colorFilters, b],
    })),
  clearColorFilters: () => set({ colorFilters: [] }),
  setOrientation: (o) => set({ orientation: o }),
  setSort: (s) => set({ sort: s }),

  addToDownloads: (photo) =>
    set((s) => ({
      photos: s.photos.map((p) =>
        p.id === photo.id ? { ...p, downloadsCount: p.downloadsCount + 1 } : p,
      ),
    })),

  registerExtracted: (photoId, colors) =>
    set((s) => ({
      photos: s.photos.map((p) =>
        p.id === photoId && !p.extractedColors?.length
          ? { ...p, extractedColors: colors }
          : p,
      ),
    })),

  openLightbox: (photoId) => {
    const list = selectFiltered(get());
    const idx = list.findIndex((p) => p.id === photoId);
    set({ lightboxIndex: idx >= 0 ? idx : null });
  },
  closeLightbox: () => set({ lightboxIndex: null }),
  stepLightbox: (dir) => {
    const list = selectFiltered(get());
    const cur = get().lightboxIndex;
    if (cur === null || list.length === 0) return;
    const next = (cur + dir + list.length) % list.length;
    set({ lightboxIndex: next });
  },
}));

/* Hydrate on boot */
if (typeof window !== "undefined") {
  useStore.getState().init();
}
