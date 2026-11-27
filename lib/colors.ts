/**
 * Color engine — canvas-based dominant color extraction and tone classification.
 * All client-side; images are CORS-readable (Unsplash / picsum send `*`).
 */

import type { ColorBucket, ColorBucketDef } from "./types";

export const COLOR_BUCKETS: ColorBucketDef[] = [
  { id: "red", label: "Red", swatch: ["#c93a2e", "#e8e4de"] },
  { id: "emerald", label: "Emerald", swatch: ["#1f6a4d", "#e8e4de"] },
  { id: "amber", label: "Amber", swatch: ["#d9930d", "#e8e4de"] },
  { id: "cobalt", label: "Cobalt", swatch: ["#2646a3", "#e8e4de"] },
  { id: "monochrome", label: "Monochrome", swatch: ["#2c2c2a", "#8b8b85", "#e8e4de"] },
  { id: "warm", label: "Warm", swatch: ["#c07a3e", "#e8e4de"] },
  { id: "cool", label: "Cool", swatch: ["#5a7d8c", "#e8e4de"] },
];

export interface ExtractedColor {
  hex: string;
  weight: number; // 0..1 share of the image
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
    .join("")}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return [h, s, l];
}

export function readableOn(hex: string): "#16161a" | "#ffffff" {
  const [r, g, b] = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? "#16161a" : "#ffffff";
}

/* -------------------------------------------------------------------- */
/* Dominant color extraction — CPU-cheap quantization via bucketing      */
/* -------------------------------------------------------------------- */

let sharedCanvas: HTMLCanvasElement | null = null;

export function extractDominantColors(
  img: HTMLImageElement,
  maxColors = 6,
): ExtractedColor[] | null {
  try {
    const w = 48;
    const h = Math.max(1, Math.round((48 * img.naturalHeight) / img.naturalWidth));
    if (!sharedCanvas) sharedCanvas = document.createElement("canvas");
    const ctx = sharedCanvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    sharedCanvas.width = w;
    sharedCanvas.height = h;
    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);

    // Quantize into 4-bit-per-channel buckets, merge near-duplicates
    type Bucket = { r: number; g: number; b: number; n: number };
    const buckets = new Map<number, Bucket>();
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const cur = buckets.get(key);
      if (cur) {
        cur.r += r; cur.g += g; cur.b += b; cur.n++;
      } else {
        buckets.set(key, { r, g, b, n: 1 });
      }
    }
    const total = [...buckets.values()].reduce((s, v) => s + v.n, 0);
    if (!total) return null;

    const sorted = [...buckets.values()]
      .map((v) => ({
        hex: rgbToHex(v.r / v.n, v.g / v.n, v.b / v.n),
        weight: v.n / total,
      }))
      .sort((a, b) => b.weight - a.weight);

    // Merge buckets that are perceptually close
    const merged: ExtractedColor[] = [];
    for (const c of sorted) {
      const [hr, hg, hb] = hexToRgb(c.hex);
      const near = merged.find((m) => {
        const [mr, mg, mb] = hexToRgb(m.hex);
        return Math.abs(mr - hr) + Math.abs(mg - hg) + Math.abs(mb - hb) < 60;
      });
      if (near) near.weight += c.weight;
      else merged.push(c);
      if (merged.length >= maxColors) break;
    }
    const weightSum = merged.reduce((s, m) => s + m.weight, 0) || 1;
    return merged.map((m) => ({ ...m, weight: m.weight / weightSum }));
  } catch {
    return null; // tainted canvas or decode failure
  }
}

/* -------------------------------------------------------------------- */
/* Tone-bucket classification                                           */
/* -------------------------------------------------------------------- */

export function classifyColor(hex: string): ColorBucket[] {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const out = new Set<ColorBucket>();

  if (s < 0.14) {
    out.add("monochrome");
  }
  // Warm / cool temperature axes
  if (s >= 0.14) {
    if (h >= 20 && h <= 75) out.add("warm");
    if (h >= 180 && h <= 280) out.add("cool");
  }
  // Specific hues, stronger saturation gate
  if (s >= 0.3) {
    if (h >= 345 || h <= 15) out.add("red");
    if (h >= 35 && h <= 62 && l >= 0.3) out.add("amber");
    if (h >= 140 && h < 175) out.add("emerald");
    if (h >= 210 && h <= 255) out.add("cobalt");
  }
  // Saturated warm tones also read warm even if hue is 75-174 red-gold edge
  if (!out.has("warm") && !out.has("cool") && s >= 0.25 && h > 75 && h < 140) {
    out.add("warm"); // greens lean neutral; fall through
  }
  return [...out];
}

export function photoBuckets(colors: string[]): ColorBucket[] {
  const set = new Set<ColorBucket>();
  for (const c of colors) classifyColor(c).forEach((b) => set.add(b));
  return [...set];
}

export function colorBucketsOf(photo: {
  extractedColors?: string[];
  dominantColors: string[];
}): ColorBucket[] {
  const source =
    photo.extractedColors && photo.extractedColors.length > 0
      ? photo.extractedColors
      : photo.dominantColors;
  return photoBuckets(source);
}
