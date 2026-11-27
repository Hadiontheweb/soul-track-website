"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  X,
} from "lucide-react";
import { classifyColor, COLOR_BUCKETS, extractDominantColors } from "@/lib/colors";
import { buildDownloadUrl, downloadOptions, picsumFallback } from "@/lib/photos";
import type { Photo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useFilteredPhotos, useStore } from "@/store/gallery";

export default function Lightbox() {
  const lightboxIndex = useStore((s) => s.lightboxIndex);
  const photos = useFilteredPhotos();
  const stepLightbox = useStore((s) => s.stepLightbox);
  const closeLightbox = useStore((s) => s.closeLightbox);
  const openLightbox = useStore((s) => s.openLightbox);
  const viewerRef = useRef<HTMLDivElement>(null);

  const open = lightboxIndex !== null;
  const photo = open ? photos[lightboxIndex as number] : undefined;
  const relatedPhotos = useMemo(() => {
    if (!photo) return [];
    const tags = new Set(photo.tags);

    return photos
      .filter((candidate) => candidate.id !== photo.id)
      .map((candidate) => ({
        photo: candidate,
        score:
          (candidate.category === photo.category ? 3 : 0) +
          candidate.tags.filter((tag) => tags.has(tag)).length,
      }))
      .sort((a, b) => b.score - a.score || a.photo.curatedOrder - b.photo.curatedOrder)
      .slice(0, 6)
      .map(({ photo: candidate }) => candidate);
  }, [photo, photos]);

  const selectRelated = (photoId: string) => {
    openLightbox(photoId);
    viewerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowRight") stepLightbox(1);
      if (e.key === "ArrowLeft") stepLightbox(-1);
    };
    const root = document.documentElement;
    const bodyOverflow = document.body.style.overflow;
    const rootOverflow = root.style.overflow;
    const bodyOverscroll = document.body.style.overscrollBehavior;
    const rootOverscroll = root.style.overscrollBehavior;

    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    root.style.overscrollBehavior = "none";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = bodyOverflow;
      root.style.overflow = rootOverflow;
      document.body.style.overscrollBehavior = bodyOverscroll;
      root.style.overscrollBehavior = rootOverscroll;
    };
  }, [open, closeLightbox, stepLightbox]);

  return (
    <AnimatePresence>
      {open && photo && (
        <motion.div
          ref={viewerRef}
          key="lightbox"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="no-scrollbar fixed inset-0 z-[80] overflow-x-hidden overflow-y-auto overscroll-contain bg-canvas/95 text-ink-900 backdrop-blur-xl dark:bg-[#0d0d0c]/95 dark:text-white"
        >
          <div className="sticky top-0 z-50 h-0">
            <button
              onClick={closeLightbox}
              className="glass absolute left-4 top-4 grid size-10 place-items-center rounded-full text-ink-700 shadow-elevation-sm transition-transform hover:scale-105 dark:text-white/90"
              aria-label="Close"
            >
              <X size={18} strokeWidth={2} />
            </button>
          </div>

          <div className="flex h-screen flex-col lg:flex-row lg:pl-20 lg:pr-24">
            <Stage key={photo.id} photo={photo} canNavigate={photos.length > 1} />
            <InfoPanel photo={photo} />
          </div>
          <RelatedPhotos photos={relatedPhotos} onSelect={selectRelated} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Stage — the full-bleed print                                        */
/* ------------------------------------------------------------------ */

function Stage({ photo, canNavigate }: { photo: Photo; canNavigate: boolean }) {
  const [bad, setBad] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const stepLightbox = useStore((s) => s.stepLightbox);

  useLightboxPalette(photo);

  return (
    <div className="relative flex h-[54vh] min-h-0 flex-none flex-col items-center gap-3 bg-canvas p-4 sm:p-8 lg:h-auto lg:flex-1 lg:p-10">
      <motion.div
        key={photo.id}
        initial={{ opacity: 0, scale: 0.965, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ type: "spring", stiffness: 240, damping: 30 }}
        className="relative grid min-h-0 w-full flex-1 place-items-center"
      >
        {canNavigate && (
          <>
            <button
              type="button"
              onClick={() => stepLightbox(-1)}
              aria-label="Previous photo"
              className="glass-strong absolute left-2 top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full text-ink-900 shadow-elevation-sm transition-transform hover:scale-105 sm:left-4 sm:size-11 dark:text-white"
            >
              <ChevronLeft size={20} strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => stepLightbox(1)}
              aria-label="Next photo"
              className="glass-strong absolute right-2 top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full text-ink-900 shadow-elevation-sm transition-transform hover:scale-105 sm:right-4 sm:size-11 dark:text-white"
            >
              <ChevronRight size={20} strokeWidth={2} />
            </button>
          </>
        )}
        <div
          className="relative overflow-hidden rounded-xl bg-canvas shadow-elevation"
          style={{
            aspectRatio: `${photo.width} / ${photo.height}`,
            maxWidth: "min(100%, 1400px)",
            maxHeight: "100%",
            width: photo.width >= photo.height ? "100%" : "auto",
            height: photo.width >= photo.height ? "auto" : "100%",
          }}
        >
          {!loaded && <div className="shimmer absolute inset-0" />}
          <Image
            src={
              bad
                ? picsumFallback(photo)
                : photo.src
                    .replace("{w}", String(Math.min(photo.width, 2400)))
                    .replace(
                      "{h}",
                      String(Math.round(Math.min(photo.width, 2400) / (photo.width / photo.height))),
                    )
            }
            alt={photo.title}
            fill
            onLoad={() => setLoaded(true)}
            onError={() => !bad && setBad(true)}
            sizes="(max-width: 1024px) 100vw, 75vw"
            priority
            draggable={false}
            className={cn("object-contain transition-opacity duration-700", loaded ? "opacity-100" : "opacity-0")}
          />
        </div>
      </motion.div>
      <CaptureDetails photo={photo} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Info panel — the wall label                                         */
/* ------------------------------------------------------------------ */

function InfoPanel({ photo }: { photo: Photo }) {
  return (
    <div className="relative z-10 flex min-h-0 flex-1 flex-col border-t border-line bg-canvas-raised lg:w-[400px] lg:min-w-[380px] lg:flex-none lg:border-l lg:border-t-0">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 32 }}
        className="no-scrollbar flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto overscroll-auto px-5 py-5 text-ink-700 lg:px-6 lg:pt-14 dark:text-white/90"
      >
        {/* Title & description */}
        <div>
          <h2 className="headline text-[1.55rem] font-bold text-ink-900 dark:text-white">{photo.title}</h2>
          {photo.description && (
            <p className="mt-2.5 text-[0.9rem] leading-relaxed text-ink-500 dark:text-white/65">{photo.description}</p>
          )}
        </div>

        {/* Extracted palette */}
        <PaletteSection photo={photo} />

        <DownloadMenu photo={photo} />

        {/* Tags */}
        <div>
          <h4 className="eyebrow mb-3 text-ink-400 dark:text-white/40">In this frame</h4>
          <div className="flex flex-wrap gap-2">
            {photo.tags.map((t) => (
              <span
                key={t}
                className="rounded-pill border border-line px-3 py-1.5 text-[0.72rem] font-medium text-ink-500 dark:border-white/12 dark:text-white/70"
              >
                {t}
              </span>
            ))}
            <span className="rounded-pill border border-line px-3 py-1.5 text-[0.72rem] font-medium text-ink-500 dark:border-white/12 dark:text-white/70">
              {photo.category.toLowerCase()}
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function RelatedPhotos({
  photos,
  onSelect,
}: {
  photos: Photo[];
  onSelect: (photoId: string) => void;
}) {
  if (photos.length === 0) return null;

  return (
    <section
      aria-label="Related photographs"
      className="border-t border-line bg-canvas px-5 pb-12 pt-8 sm:px-8 lg:pl-20 lg:pr-24"
    >
      <div className="mx-auto max-w-[1600px]">
        <p className="eyebrow text-ink-400 dark:text-white/40">Explore the archive</p>
        <div className="mt-2 flex items-end justify-between gap-4">
          <h3 className="headline text-2xl font-bold text-ink-900 dark:text-white">
            Related photographs
          </h3>
          <p className="hidden text-sm text-ink-500 sm:block dark:text-white/55">
            More frames connected by subject and setting.
          </p>
        </div>
        <div className="mt-5 columns-2 gap-3 sm:columns-3 sm:gap-4 xl:columns-4">
          {photos.map((photo) => (
            <RelatedPhotoCard key={photo.id} photo={photo} onSelect={onSelect} />
          ))}
        </div>
      </div>
    </section>
  );
}

function RelatedPhotoCard({
  photo,
  onSelect,
}: {
  photo: Photo;
  onSelect: (photoId: string) => void;
}) {
  const [bad, setBad] = useState(false);
  const aspect = photo.width / photo.height;

  return (
    <button
      type="button"
      onClick={() => onSelect(photo.id)}
      aria-label={`View ${photo.title}`}
      className="group relative mb-3 block w-full break-inside-avoid overflow-hidden rounded-xl2 border border-line bg-canvas-raised text-left shadow-elevation-sm sm:mb-4"
      style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
    >
      <Image
        src={
          bad
            ? picsumFallback(photo)
            : photo.thumbnailSrc
                .replace("{w}", String(Math.min(photo.width, 900)))
                .replace("{h}", String(Math.round(Math.min(photo.width, 900) / aspect)))
        }
        alt={photo.title}
        fill
        onError={() => setBad(true)}
        sizes="(max-width: 640px) 50vw, (max-width: 1280px) 33vw, 25vw"
        draggable={false}
        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
      />
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100" />
      <span className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-1 p-3 text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 sm:p-4">
        <span className="line-clamp-2 text-sm font-semibold leading-snug sm:text-base">
          {photo.title}
        </span>
        <span className="truncate text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-white/75 sm:text-[0.68rem]">
          {photo.photographer.location}
        </span>
      </span>
    </button>
  );
}

function CaptureDetails({ photo }: { photo: Photo }) {
  const details = [
    { label: "Camera", value: `${photo.cameraMake} ${photo.cameraModel}`.trim() },
    { label: "Focal length", value: photo.focalLength },
    { label: "Aperture", value: photo.aperture },
    { label: "Shutter speed", value: photo.shutterSpeed },
    { label: "ISO", value: String(photo.iso) },
  ].filter((detail) => detail.value);

  return (
    <section aria-label="Capture details" className="grid w-full max-w-[900px] shrink-0 grid-cols-3 gap-2 sm:grid-cols-5">
      {details.map(({ label, value }) => (
        <div
          key={label}
          className="min-w-0 rounded-xl2 border border-line bg-canvas-raised/80 px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]"
        >
          <p className="text-[0.58rem] font-medium uppercase tracking-[0.12em] text-ink-400 dark:text-white/40">
            {label}
          </p>
          <p className="mt-1 truncate text-[0.72rem] font-semibold text-ink-900 dark:text-white/90">
            {value}
          </p>
        </div>
      ))}
    </section>
  );
}

/* ------------------------------------------------------------------ */

function useLightboxPalette(photo: Photo) {
  const registerExtracted = useStore((s) => s.registerExtracted);
  const [extracting, setExtracting] = useState(false);
  const fetchedRef = useRef<string | null>(null);

  useEffect(() => {
    if (photo.extractedColors?.length) return;
    if (fetchedRef.current === photo.id) return;
    fetchedRef.current = photo.id;
    setExtracting(true);
    const img = document.createElement("img");
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const colors = extractDominantColors(img);
      if (colors?.length) {
        registerExtracted(photo.id, colors.map((c) => c.hex));
      }
      setExtracting(false);
    };
    img.onerror = () => setExtracting(false);
    img.src = photo.thumbnailSrc
      .replace("{w}", "400")
      .replace("{h}", String(Math.round((400 / photo.width) * photo.height)));
  }, [photo, registerExtracted]);

  return extracting;
}

function PaletteSection({ photo }: { photo: Photo }) {
  const extracting = useLightboxPalette(photo);

  const colors = photo.extractedColors?.length ? photo.extractedColors : photo.dominantColors;

  const buckets = Array.from(new Set(colors.flatMap((c) => classifyColor(c))));

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h4 className="eyebrow text-ink-400 dark:text-white/40">Extracted palette</h4>
        {extracting && (
          <span className="shimmer rounded-pill bg-ink-900/5 px-2.5 py-0.5 text-[0.62rem] font-medium text-ink-500 dark:bg-white/10 dark:text-white/60">
            reading the negative…
          </span>
        )}
      </div>

      <div className="flex overflow-hidden rounded-xl2">
        {colors.slice(0, 6).map((hex, i) => (
          <div
            key={hex + i}
            aria-hidden="true"
            className="h-16 flex-1 border border-black/10"
            style={{ background: hex, minWidth: 0 }}
          />
        ))}
      </div>

      {/* Tone chips this photo belongs to */}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {buckets.map((b) => {
          const def = COLOR_BUCKETS.find((d) => d.id === b)!;
          return (
            <span
              key={b}
              className="flex items-center gap-1.5 rounded-pill border border-line px-2.5 py-1 text-[0.68rem] font-semibold text-ink-500 dark:border-white/15 dark:text-white/70"
            >
              <span className="flex -space-x-1">
                {def.swatch.slice(0, 2).map((s, i) => (
                  <span key={i} className="size-2.5 rounded-full ring-1 ring-black/20" style={{ background: s }} />
                ))}
              </span>
              {def.label}
            </span>
          );
        })}
      </div>
      <p className="mt-2 text-[0.66rem] leading-relaxed text-ink-400 dark:text-white/35">
        Color tones sampled from this photograph.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function DownloadMenu({ photo }: { photo: Photo }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const addToDownloads = useStore((s) => s.addToDownloads);
  const options = downloadOptions(photo);

  const grab = (optionId: string) => {
    const opt = options.find((o) => o.id === optionId);
    if (!opt) return;
    addToDownloads(photo);
    const a = document.createElement("a");
    a.href = buildDownloadUrl(photo, opt);
    a.download = `${photo.slug}-${opt.id}.jpg`;
    a.rel = "noopener";
    a.target = "_blank";
    a.click();
    setDone(optionId);
    setTimeout(() => setDone(null), 2400);
    setOpen(false);
  };

  return (
    <div>
      <div className="relative">
        <motion.button
          whileTap={{ scale: 0.97 }}
          transition={{ type: "spring", stiffness: 500, damping: 20 }}
          onClick={() => setOpen(!open)}
          className="flex w-full items-center justify-center gap-2 rounded-xl2 bg-ink-900 py-3.5 text-[0.88rem] font-bold text-canvas shadow-elevation-sm transition-colors hover:bg-ink-700 dark:bg-white/[0.92] dark:text-[#16161a] dark:hover:bg-white"
        >
          <Download size={16} strokeWidth={2.4} />
          Download free
          <ChevronDown size={14} strokeWidth={2.5} className={cn("transition-transform", open && "rotate-180")} />
        </motion.button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="absolute inset-x-0 bottom-full z-30 mb-2 rounded-xl2 border border-line bg-canvas-raised/95 p-1.5 shadow-elevation-lg backdrop-blur-xl dark:border-white/10 dark:bg-[#1c1c1a]/95"
            >
              {options.map((o) => (
                <button
                  key={o.id}
                  onClick={() => grab(o.id)}
                  className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-colors hover:bg-ink-900/5 dark:hover:bg-white/[0.06]"
                >
                  <div className="leading-tight">
                    <p className="text-[0.82rem] font-semibold text-ink-900 dark:text-white/90">{o.label}</p>
                    <p className="text-[0.66rem] text-ink-400 dark:text-white/45">{o.note}</p>
                  </div>
                  {done === o.id ? (
                    <span className="flex items-center gap-1 text-[0.68rem] font-semibold text-accent">
                      <Check size={12} strokeWidth={3} /> Saved
                    </span>
                  ) : (
                    <Download size={14} className="text-ink-400 dark:text-white/40" />
                  )}
                </button>
              ))}
              <div className="mt-1 border-t border-line px-3.5 py-2 text-[0.64rem] leading-relaxed text-ink-400 dark:border-white/10 dark:text-white/35">
                Free for commercial and personal use.
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
