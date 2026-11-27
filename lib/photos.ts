/**
 * Gallery data helpers.
 *
 * The archive ships with 12 curated nature photographs (`lib/seed.ts`),
 * plus anything published from the hidden /admin route.
 * When Supabase credentials are configured (`NEXT_PUBLIC_SUPABASE_URL`
 * and `NEXT_PUBLIC_SUPABASE_ANON_KEY`), the store can load a live gallery
 * through `lib/supabase.ts::loadGallery()` instead.
 */

import type { Photo } from "./types";

export { CATEGORIES } from "./categories";

export function picsumFallback(photo: { slug: string; width: number; height: number }): string {
  return `https://picsum.photos/seed/${photo.slug}/${Math.round(photo.width / 2)}/${Math.round(photo.height / 2)}`;
}

export interface DownloadOption {
  id: string;
  label: string;
  note: string;
  width: number;
  quality?: "raw" | "high" | "medium" | "low";
}

export function downloadOptions(photo: Photo): DownloadOption[] {
  const isRaw = photo.cameraModel.includes("X2D") || photo.cameraModel.includes("CFV");
  return [
    { id: "original", label: "Original RAW", note: isRaw ? "RAW · 3FR · 100MP" : `${photo.width} × ${photo.height} · JPG`, width: photo.width, quality: isRaw ? "raw" : "high" },
    { id: "4k", label: "4K Display", note: "3840px wide · JPG", width: Math.min(3840, photo.width), quality: "high" },
    { id: "medium", label: "Medium", note: "1920px wide · JPG", width: Math.min(1920, photo.width), quality: "medium" },
    { id: "mobile", label: "Mobile", note: "1080px wide · JPG", width: Math.min(1080, photo.width), quality: "low" },
  ];
}

export function buildDownloadUrl(photo: Photo, opt: DownloadOption): string {
  const base = photo.src.split("?")[0];
  if (opt.quality === "raw") return `${base}?fm=download&dl=${photo.slug}-original.jpg`;
  return `${base}?w=${opt.width}&q=90&fm=jpg&dl=${photo.slug}-${opt.id}.jpg`;
}

/** One-tap direct download of the true original file — no registration gate. */
export function triggerOriginalDownload(photo: Photo): void {
  const a = document.createElement("a");
  a.href = photo.src;
  a.download = `${photo.slug}-original.jpg`;
  a.rel = "noopener";
  a.target = "_blank";
  a.click();
}
