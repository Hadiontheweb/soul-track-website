/**
 * Supabase integration — Postgres with RLS, Auth, and Storage buckets.
 *
 * The app degrades gracefully: when Supabase credentials are absent it runs
 * entirely on the curated seed archive, so the gallery is fully explorable
 * before any account or infrastructure is provisioned.
 *
 * To go live: run `sql/schema.sql` in your Supabase SQL editor and set the
 * public Supabase URL and anon key in the deployment environment.
 */

import type { Photo } from "./types";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Maps a public archive row to the UI shape without exposing uploader identity. */
export function rowToPhoto(row: Record<string, unknown>): Photo {
  const p = row;
  const width = Number(p.width ?? 3000);
  const height = Number(p.height ?? 2000);
  return {
    id: String(p.id),
    slug: slugify(String(p.title)),
    title: String(p.title),
    description: (p.description as string) ?? undefined,
    category: String(p.category ?? "All"),
    tags: (p.tags as string[]) ?? [],
    photographer: {
      username: "",
      fullName: "",
      location: String(p.location ?? ""),
    },
    src: String(p.image_url),
    thumbnailSrc: String(p.thumbnail_url),
    width,
    height,
    orientation: width === height ? "square" : width > height ? "landscape" : "portrait",
    blurHash: (p.blur_hash as string) ?? undefined,
    dominantColors: (p.dominant_colors as string[]) ?? [],
    cameraMake: String(p.published_camera_make ?? p.camera_make ?? ""),
    cameraModel: String(p.camera_model ?? ""),
    focalLength: String(p.focal_length ?? ""),
    aperture: String(p.aperture ?? ""),
    shutterSpeed: String(p.shutter_speed ?? ""),
    iso: Number(p.iso ?? 0),
    viewsCount: Number(p.views_count ?? 0),
    downloadsCount: Number(p.downloads_count ?? 0),
    likesCount: Number(p.likes_count ?? 0),
    curatedOrder: Number(p.curated_order ?? 0),
    createdAt: String(p.created_at ?? new Date().toISOString()),
  };
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/**
 * Fetches published archive photos through the public, read-only key.
 */
export async function loadGallery(): Promise<Photo[]> {
  if (!isSupabaseConfigured) return [];
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data, error } = await db
    .from("photos")
    .select("*")
    .eq("published", true)
    .order("created_at", { ascending: false })
    .limit(120);
  if (error) throw new Error("Could not load the published photo archive.", { cause: error });
  return (data ?? []).map(rowToPhoto);
}
