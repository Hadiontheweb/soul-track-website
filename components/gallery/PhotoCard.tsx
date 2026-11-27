"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Download } from "lucide-react";
import { extractDominantColors } from "@/lib/colors";
import { picsumFallback, triggerOriginalDownload } from "@/lib/photos";
import type { Photo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useStore } from "@/store/gallery";

interface Props {
  photo: Photo;
  index: number;
  featured?: boolean;
  aspectRatio?: number;
}

export default function PhotoCard({ photo, index, featured = false, aspectRatio }: Props) {
  const openLightbox = useStore((s) => s.openLightbox);
  const addToDownloads = useStore((s) => s.addToDownloads);
  const registerExtracted = useStore((s) => s.registerExtracted);

  const [loaded, setLoaded] = useState(false);
  const [badSrc, setBadSrc] = useState(false);
  const extractedRef = useRef(false);

  const aspect = photo.width / photo.height;
  const placeholder = "linear-gradient(135deg, #17211e, #29342f)";

  const onImgLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    setLoaded(true);
    // Live palette extraction — a 48px canvas read, effectively free
    if (!extractedRef.current) {
      extractedRef.current = true;
      const colors = extractDominantColors(e.currentTarget);
      if (colors?.length) registerExtracted(photo.id, colors.map((c) => c.hex));
    }
  };

  const download = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToDownloads(photo);
    triggerOriginalDownload(photo);
  };

  return (
    <motion.article
      whileHover="hover"
      onClick={() => openLightbox(photo.id)}
      className={cn(
        "group mx-auto w-full cursor-pointer select-none",
        !featured && "max-w-[560px]",
      )}
      data-index={index}
    >
      <div
        className="frame relative overflow-hidden rounded-xl2 border border-line/60 bg-canvas-raised shadow-elevation-sm"
        style={{ aspectRatio: aspectRatio ?? `${photo.width} / ${photo.height}` }}
      >
        {/* Palette placeholder while the plate develops */}
        {!loaded && (
          <div className="shimmer absolute inset-0" style={{ background: placeholder }} />
        )}

        <motion.div
          className="relative h-full w-full"
          variants={{ hover: { scale: 1.035 } }}
          transition={{ type: "spring", stiffness: 180, damping: 26, mass: 0.8 }}
        >
          <Image
            src={
              badSrc
                ? picsumFallback(photo)
                : photo.thumbnailSrc
                    .replace("{w}", String(Math.min(photo.width, 900)))
                    .replace("{h}", String(Math.round(Math.min(photo.width, 900) / aspect)))
            }
            alt={photo.title}
            fill
            onLoad={onImgLoad}
            onError={() => setBadSrc(true)}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            draggable={false}
            className={cn(
              "object-cover transition-opacity duration-700",
              loaded ? "opacity-100" : "opacity-0",
            )}
          />
        </motion.div>

        {/* Cinematic vignette + overlay */}
        <motion.div
          className="vignette absolute inset-0 opacity-0"
          variants={{ hover: { opacity: 1 } }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        />

        <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-black/65 via-transparent to-transparent" />
        <button
          type="button"
          onClick={download}
          aria-label="Download Original"
          className="pointer-events-none absolute right-4 top-4 z-20 grid size-10 place-items-center rounded-full border border-white/25 bg-black/25 text-white opacity-0 shadow-sm backdrop-blur-md transition-all duration-200 hover:bg-white/15 focus-visible:pointer-events-auto focus-visible:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100"
        >
          <Download size={16} strokeWidth={1.8} />
        </button>
        <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 p-4 text-white sm:p-6">
          <p className="min-w-0 truncate text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-white/85">
              {photo.category}
              <span className="px-1.5 text-white/55">·</span>
              {photo.photographer.location}
          </p>
        </div>
      </div>
    </motion.article>
  );
}
