"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { Search, X } from "lucide-react";
import { CATEGORIES } from "@/lib/photos";
import { useStore } from "@/store/gallery";
import { cn } from "@/lib/utils";

export default function Toolbar() {
  const { category, setCategory, query, setQuery } = useStore();
  const searchRef = useRef<HTMLInputElement>(null);
  const categoryRailRef = useRef<HTMLDivElement>(null);
  const categoryPillRef = useRef<HTMLSpanElement>(null);
  const categoryButtonRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing =
        target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "Escape" && document.activeElement === searchRef.current) {
        searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useLayoutEffect(() => {
    const rail = categoryRailRef.current;
    const pill = categoryPillRef.current;
    const activeButton = categoryButtonRefs.current.get(category);
    if (!rail || !pill || !activeButton) return;

    const updatePillPosition = () => {
      pill.style.width = `${activeButton.offsetWidth}px`;
      pill.style.transform = `translateX(${activeButton.offsetLeft}px)`;
    };

    updatePillPosition();
    const resizeObserver = new ResizeObserver(updatePillPosition);
    resizeObserver.observe(rail);
    resizeObserver.observe(activeButton);
    return () => resizeObserver.disconnect();
  }, [category]);

  return (
    <div
      id="the-grid"
      className="sticky top-0 z-40 scroll-mt-28 border-b border-line/60 bg-canvas"
    >
      <div className="relative mx-auto flex max-w-[1600px] flex-col gap-3 px-5 pb-4 pt-3 sm:px-8">
        <div className="flex items-center justify-center gap-2">
          {/* Category rail */}
          <div
            ref={categoryRailRef}
            className="no-scrollbar relative flex w-fit max-w-[calc(100vw-10rem)] flex-none items-center gap-1.5 overflow-x-auto py-1 sm:max-w-none"
          >
            <span
              ref={categoryPillRef}
              aria-hidden="true"
              className="pointer-events-none absolute bottom-1 left-0 top-1 z-0 rounded-pill bg-ink-900 shadow-elevation-sm transition-[width,transform] duration-200 ease-out motion-reduce:transition-none dark:bg-canvas-raised dark:ring-1 dark:ring-line"
            />
            {CATEGORIES.map((c) => (
              <button
                key={c}
                ref={(element) => {
                  if (element) categoryButtonRefs.current.set(c, element);
                  else categoryButtonRefs.current.delete(c);
                }}
                onClick={() => setCategory(c)}
                className={cn(
                  "relative z-10 whitespace-nowrap rounded-pill px-4 py-2 text-[0.83rem] font-semibold transition-colors duration-150 ease-out",
                  category === c
                    ? "text-canvas"
                    : "text-ink-700 hover:text-ink-900",
                )}
              >
                {c}
              </button>
            ))}
          </div>

          <label
            htmlFor="toolbar-search"
            className="flex w-[clamp(6.5rem,15vw,12rem)] shrink-0 items-center gap-2 rounded-pill border border-line bg-canvas-raised/70 px-3 py-2 text-ink-400 shadow-elevation-sm transition-colors focus-within:border-ink-400"
          >
            <Search size={14} strokeWidth={2} className="shrink-0" />
            <input
              id="toolbar-search"
              ref={searchRef}
              aria-label="Search photographs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="min-w-0 w-full bg-transparent text-xs text-ink-900 outline-none placeholder:text-ink-400"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="shrink-0 text-ink-400 transition-colors hover:text-ink-900"
              >
                <X size={13} />
              </button>
            )}
          </label>
        </div>
      </div>
    </div>
  );
}
