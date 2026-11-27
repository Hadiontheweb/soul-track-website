"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

const slides = [
  {
    image: "/hero-night-mountains.jpg",
    heading: "Under open skies.",
    subtitle: "Where mountains meet the Milky Way.",
    overlay: "from-[#07111f]/20 via-[#07111f]/25 to-[#07111f]/65",
    headingColor: "text-[#f4efe5]",
    subtitleColor: "text-[#e2e8ed]",
  },
  {
    image: "/hero-misty-forest.jpg",
    heading: "Where the forest breathes.",
    subtitle: "A softer kind of morning.",
    overlay: "from-[#0d201b]/20 via-[#0d201b]/35 to-[#061811]/65",
    headingColor: "text-[#f5f4e8]",
    subtitleColor: "text-[#e0e8df]",
  },
  {
    image: "/hero-city-waterfront.jpg",
    heading: "A quieter horizon.",
    subtitle: "City light, carried by the water.",
    overlay: "from-[#07152e]/20 via-[#07152e]/35 to-[#07152e]/65",
    headingColor: "text-[#f2f7ff]",
    subtitleColor: "text-[#d9e8ff]",
  },
];

export default function Hero() {
  const [activeIndex, setActiveIndex] = useState(0);
  const heroRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const activeSlide = slides[activeIndex];
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const backgroundY = useTransform(scrollYProgress, [0, 1], prefersReducedMotion ? [0, 0] : [0, 52]);
  const contentY = useTransform(scrollYProgress, [0, 1], prefersReducedMotion ? [0, 0] : [0, -48]);
  const contentOpacity = useTransform(
    scrollYProgress,
    [0, 0.65, 1],
    prefersReducedMotion ? [1, 1, 1] : [1, 0.35, 0],
  );

  useEffect(() => {
    if (prefersReducedMotion) return;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, 7500);

    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  return (
    <section
      ref={heroRef}
      className="relative isolate flex w-screen min-h-[100svh] overflow-hidden bg-[#101923]"
    >
      {slides.map((slide, index) => {
        const isActive = index === activeIndex;

        return (
          <motion.div
            key={slide.image}
            aria-hidden="true"
            className="absolute inset-x-0 -inset-y-16"
            style={{ y: backgroundY }}
            initial={{ opacity: index === 0 ? 1 : 0, scale: 1.055 }}
            animate={{ opacity: isActive ? 1 : 0, scale: isActive ? 1 : 1.055 }}
            transition={{
              opacity: { duration: prefersReducedMotion ? 0 : 1.5, ease: "easeInOut" },
              scale: { duration: prefersReducedMotion ? 0 : 6, ease: "linear" },
            }}
          >
            <Image
              src={slide.image}
              alt=""
              fill
              priority={index === 0}
              loading={index === 0 ? "eager" : "lazy"}
              sizes="100vw"
              className="object-cover object-center"
            />
            <div className={`absolute inset-0 bg-gradient-to-b ${slide.overlay}`} />
          </motion.div>
        );
      })}

      <motion.div
        style={{ y: contentY, opacity: contentOpacity }}
        className="relative z-10 mx-auto grid min-h-[100svh] w-full max-w-[1600px] place-items-center px-5 pb-12 pt-24 text-center sm:px-8 sm:pb-16"
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={activeSlide.heading}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14, filter: "blur(5px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -10, filter: "blur(4px)" }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="col-start-1 row-start-1 max-w-5xl"
          >
            <h1
              className={`font-serif text-[clamp(2.75rem,8vw,7rem)] font-normal leading-[0.98] tracking-[-0.055em] drop-shadow-[0_2px_24px_rgba(0,0,0,0.28)] ${activeSlide.headingColor}`}
            >
              {activeSlide.heading}
            </h1>
            <p
              className={`mx-auto mt-5 max-w-md text-sm leading-relaxed tracking-[0.015em] drop-shadow-[0_1px_12px_rgba(0,0,0,0.4)] sm:mt-6 sm:text-base ${activeSlide.subtitleColor}`}
            >
              {activeSlide.subtitle}
            </p>
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </section>
  );
}
