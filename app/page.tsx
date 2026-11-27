import Hero from "@/components/gallery/Hero";
import Toolbar from "@/components/gallery/Toolbar";
import MasonryGrid from "@/components/gallery/MasonryGrid";
import Lightbox from "@/components/gallery/Lightbox";
import GalleryClient from "@/components/gallery/GalleryClient";

export default function Page() {
  return (
    <main className="relative">
      <GalleryClient />
      <Hero />
      <Toolbar />
      <MasonryGrid />

      <footer className="border-t border-line/60 bg-canvas">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-5 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-8">
          <div>
            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-ink-900">
              Soul Tracks
            </p>
            <p className="mt-1 text-[0.7rem] text-ink-400">
              A field archive of quiet landscapes and fleeting light.
            </p>
          </div>
          <p className="text-[0.58rem] font-medium uppercase tracking-[0.18em] text-ink-400">
            Photography for quiet stories
          </p>
        </div>
      </footer>

      <Lightbox />
    </main>
  );
}
