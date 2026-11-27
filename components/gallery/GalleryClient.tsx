"use client";

/**
 * Client boundary for the gallery page: importing anything from the
 * Zustand store hydrates the archive (12 curated seeds + admin uploads)
 * on the client. Renders nothing so page.tsx can stay a server component.
 */
export default function GalleryClient() {
  return null;
}
