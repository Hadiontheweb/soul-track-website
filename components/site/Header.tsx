"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import { cn } from "@/lib/utils";
import { useStore } from "@/store/gallery";

export default function Header() {
  const pathname = usePathname();
  const isGalleryHome = pathname === "/";
  const category = useStore((s) => s.category);
  const setCategory = useStore((s) => s.setCategory);

  const selectCategory = (value: string) => {
    setCategory(value);
    document.getElementById("the-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const focusSearch = () => {
    const searchInput = document.querySelector<HTMLInputElement>("#toolbar-search");
    if (!searchInput) return;
    document.getElementById("the-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
    searchInput.focus({ preventScroll: true });
  };

  return (
    <header
      data-site-header
      className={cn(
        "z-50 w-screen",
        isGalleryHome
          ? "absolute inset-x-0 top-0 bg-transparent"
          : "sticky top-0 border-b border-line/70 bg-canvas/90 backdrop-blur-xl",
      )}
    >
      <div
        className={cn(
          "relative flex w-full items-center justify-between px-5 sm:px-8",
          isGalleryHome ? "h-[76px] sm:h-[84px]" : "h-[76px]",
        )}
      >
        <Link
          href="/"
          aria-label="Soul Tracks home"
          className={cn(
            "z-10 flex shrink-0 items-center gap-2.5 transition-opacity hover:opacity-80",
            isGalleryHome ? "text-white" : "text-ink-900",
          )}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 48 48"
            className="size-7 sm:size-8"
            fill="none"
          >
            <circle cx="24" cy="12" r="4.5" fill="currentColor" opacity=".85" />
            <path
              d="M4 33 16.5 19l7 8 7.5-11L44 33M4 33h40M5 39c7-5 13-5 20 0s13 5 18 0"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.7"
            />
          </svg>
          <span className="font-serif text-xs font-medium uppercase tracking-[0.16em] sm:text-sm">
            Soul Tracks
          </span>
        </Link>

        <nav
          aria-label="Gallery categories"
          className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-5 lg:flex xl:gap-7"
        >
          {CATEGORIES.filter((item) => item !== "All").map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => selectCategory(item)}
              aria-current={category === item ? "true" : undefined}
              className={cn(
                "py-2 text-[0.65rem] font-semibold uppercase tracking-[0.13em] transition-colors",
                isGalleryHome
                  ? category === item
                    ? "text-white"
                    : "text-white/65 hover:text-white"
                  : category === item
                    ? "text-ink-900"
                    : "text-ink-400 hover:text-ink-900",
              )}
            >
              {item}
            </button>
          ))}
        </nav>

        <button
          type="button"
          aria-label="Search photographs"
          onClick={focusSearch}
          className={cn(
            "z-10 grid size-9 shrink-0 place-items-center rounded-full border transition-colors",
            isGalleryHome
              ? "border-white/30 bg-black/10 text-white backdrop-blur-md hover:bg-white/10"
              : "border-line bg-canvas-raised/60 text-ink-700 hover:text-ink-900",
          )}
        >
          <Search size={17} strokeWidth={1.75} />
        </button>
      </div>
    </header>
  );
}
