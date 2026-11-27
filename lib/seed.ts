import type { Photo } from "./types";

/**
 * Dummy nature archive — 12 high-resolution Unsplash photographs.
 * Every URL below was health-checked (HTTP 200) and visually verified
 * to match its title, so no card lies about its subject.
 */

const U = (id: string) => `https://images.unsplash.com/photo-${id}`;

function photo(
  id: string,
  index: number,
  def: {
    title: string;
    description?: string;
    category: "Forest & Mountains" | "Rivers & Lakes" | "Wildlife";
    tags: string[];
    photographer: { username: string; fullName: string; location: string };
    unsplashId: string;
    width: number;
    height: number;
    dominantColors: string[];
    cameraMake: string;
    cameraModel: string;
    focalLength: string;
    aperture: string;
    shutterSpeed: string;
    iso: number;
    downloadsCount: number;
    createdAt: string;
  },
): Photo {
  const {
    unsplashId,
    width,
    height,
    ...rest
  } = def;
  return {
    ...rest,
    id,
    slug: def.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
    src: `${U(unsplashId)}?w=2000&q=82&auto=format&fit=crop`,
    thumbnailSrc: `${U(unsplashId)}?w={w}&h={h}&q=80&auto=format&fit=crop`,
    width,
    height,
    orientation: width === height ? "square" : width > height ? "landscape" : "portrait",
    blurHash: undefined,
    viewsCount: def.downloadsCount * 37 + 210,
    likesCount: 0,
    curatedOrder: index,
  };
}

export const SEED_NATURE_PHOTOS: Photo[] = [
  photo("photo-1", 0, {
    title: "Misty Mountain Pines",
    description: "Cold fog drifting through an old pine stand at first light.",
    category: "Forest & Mountains",
    tags: ["forest", "pines", "mist", "dawn"],
    photographer: { username: "elena-vance", fullName: "Elena Vance", location: "Cascade Range, USA" },
    unsplashId: "1448375240586-882707db888b",
    width: 2000, height: 1333,
    dominantColors: ["#22392e", "#3d5a45", "#8ba08a", "#1a2921"],
    cameraMake: "Canon", cameraModel: "EOS R5", focalLength: "35mm",
    aperture: "f/5.6", shutterSpeed: "1/250s", iso: 200,
    downloadsCount: 1420, createdAt: "2026-10-18T08:00:00Z",
  }),
  photo("photo-2", 1, {
    title: "Glacial Lake Dawn",
    description: "The first light over a glacial basin, ice still holding its breath.",
    category: "Rivers & Lakes",
    tags: ["lake", "glacier", "dawn", "water"],
    photographer: { username: "marcus-thorne", fullName: "Marcus Thorne", location: "Lofoten, Norway" },
    unsplashId: "1506744038136-46273834b3fb",
    width: 2000, height: 1333,
    dominantColors: ["#16323f", "#2d5a6e", "#a4c3cf", "#0e222b"],
    cameraMake: "Nikon", cameraModel: "Z8", focalLength: "24mm",
    aperture: "f/8.0", shutterSpeed: "1/60s", iso: 100,
    downloadsCount: 2890, createdAt: "2026-10-11T09:30:00Z",
  }),
  photo("photo-3", 2, {
    title: "The Long Green Road",
    description: "A track worn into the loam, going exactly nowhere you need to be.",
    category: "Forest & Mountains",
    tags: ["forest", "road", "green", "path"],
    photographer: { username: "otto-lindqvist", fullName: "Otto Lindqvist", location: "Gotska Sandön, Sweden" },
    unsplashId: "1441974231531-c6227db76b6e",
    width: 2000, height: 1125,
    dominantColors: ["#243d1f", "#4a6b3a", "#93a877", "#152611"],
    cameraMake: "Sony", cameraModel: "A7R V", focalLength: "50mm",
    aperture: "f/4.0", shutterSpeed: "1/500s", iso: 125,
    downloadsCount: 2100, createdAt: "2026-10-04T07:15:00Z",
  }),
  photo("photo-4", 3, {
    title: "Fogline",
    description: "Where the fog gave up and the treeline took over.",
    category: "Forest & Mountains",
    tags: ["fog", "treeline", "monochrome-ish", "valley"],
    photographer: { username: "mara-whitfield", fullName: "Mara Whitfield", location: "Harz, Germany" },
    unsplashId: "1470071459604-3b5ec3a7fe05",
    width: 2000, height: 1250,
    dominantColors: ["#1d2c1e", "#3f5c42", "#86a08a", "#101c11"],
    cameraMake: "Fujifilm", cameraModel: "GFX100S", focalLength: "55mm",
    aperture: "f/5.6", shutterSpeed: "1/320s", iso: 200,
    downloadsCount: 1760, createdAt: "2026-09-27T06:40:00Z",
  }),
  photo("photo-5", 4, {
    title: "Granite Waves",
    description: "Stone behaving like water, ten thousand years in the making.",
    category: "Forest & Mountains",
    tags: ["mountains", "granite", "ridge"],
    photographer: { username: "kenji-aoyama", fullName: "Kenji Aoyama", location: "Nagano, Japan" },
    unsplashId: "1464822759023-fed622ff2c3b",
    width: 2000, height: 1333,
    dominantColors: ["#26303c", "#455a6e", "#93a7bc", "#151c26"],
    cameraMake: "Canon", cameraModel: "EOS R6 MK II", focalLength: "70mm",
    aperture: "f/9.0", shutterSpeed: "1/640s", iso: 100,
    downloadsCount: 1340, createdAt: "2026-09-20T10:05:00Z",
  }),
  photo("photo-6", 5, {
    title: "Ridges Into Silence",
    description: "Blue ridges fading toward a pale sky, one behind another.",
    category: "Forest & Mountains",
    tags: ["mist", "ridges", "layers", "haze"],
    photographer: { username: "freya-nilsen", fullName: "Freya Nilsen", location: "Rondane, Norway" },
    unsplashId: "1444927714506-8492d94b4e3d",
    width: 2000, height: 1333,
    dominantColors: ["#2b4a5e", "#5a7d94", "#b8c9d4", "#1b2e3b"],
    cameraMake: "Sony", cameraModel: "A7 IV", focalLength: "85mm",
    aperture: "f/6.3", shutterSpeed: "1/400s", iso: 100,
    downloadsCount: 1980, createdAt: "2026-09-13T08:20:00Z",
  }),
  photo("photo-7", 6, {
    title: "The Two Falls",
    description: "One waterfall poured over an old stone bridge, twice.",
    category: "Rivers & Lakes",
    tags: ["waterfall", "bridge", "moss", "green"],
    photographer: { username: "tomas-herrera", fullName: "Tomás Herrera", location: "Oregon, USA" },
    unsplashId: "1433086966358-54859d0ed716",
    width: 1600, height: 2000,
    dominantColors: ["#1e3a2a", "#3f6d4c", "#9dc4a8", "#12241a"],
    cameraMake: "Canon", cameraModel: "EOS R5", focalLength: "35mm",
    aperture: "f/11.0", shutterSpeed: "1.3s", iso: 64,
    downloadsCount: 2540, createdAt: "2026-09-06T14:00:00Z",
  }),
  photo("photo-8", 7, {
    title: "Turquoise Hour",
    description: "Mineral water doing its best impossible act at sunset.",
    category: "Rivers & Lakes",
    tags: ["lake", "turquoise", "sunset", "reflection"],
    photographer: { username: "lena-hofmann", fullName: "Lena Hofmann", location: "Banff, Canada" },
    unsplashId: "1493246507139-91e8fad9978e",
    width: 2000, height: 1333,
    dominantColors: ["#175a6b", "#3f8ca0", "#c96d63", "#0e2f3a"],
    cameraMake: "Nikon", cameraModel: "Z8", focalLength: "35mm",
    aperture: "f/7.1", shutterSpeed: "1/500s", iso: 100,
    downloadsCount: 3120, createdAt: "2026-08-30T19:10:00Z",
  }),
  photo("photo-9", 8, {
    title: "The Red Dock",
    description: "Timber, tide and a great deal of cold.",
    category: "Rivers & Lakes",
    tags: ["harbor", "red", "timber", "water"],
    photographer: { username: "david-okafor", fullName: "David Okafor", location: "Strömstad, Sweden" },
    unsplashId: "1439066615861-d1af74d74000",
    width: 2000, height: 1500,
    dominantColors: ["#4d7a94", "#b0402c", "#22343e", "#9db8c4"],
    cameraMake: "Leica", cameraModel: "Q2", focalLength: "28mm",
    aperture: "f/7.1", shutterSpeed: "1/1600s", iso: 64,
    downloadsCount: 1680, createdAt: "2026-08-22T16:30:00Z",
  }),
  photo("photo-10", 9, {
    title: "Amboseli Giant",
    description: "An old elephant moving through dusk like the landscape remembering itself.",
    category: "Wildlife",
    tags: ["elephant", "dusk", "safari"],
    photographer: { username: "priya-raman", fullName: "Priya Raman", location: "Amboseli, Kenya" },
    unsplashId: "1549366021-9f761d450615",
    width: 2000, height: 1500,
    dominantColors: ["#7d5a17", "#3a2f16", "#c98f3d", "#241d0d"],
    cameraMake: "Sony", cameraModel: "A7R V", focalLength: "400mm",
    aperture: "f/4.0", shutterSpeed: "1/800s", iso: 800,
    downloadsCount: 2870, createdAt: "2026-08-15T17:45:00Z",
  }),
  photo("photo-11", 10, {
    title: "Leopard at Rest",
    description: "He owns the log, the moss, and the afternoon.",
    category: "Wildlife",
    tags: ["leopard", "big-cats", "rest"],
    photographer: { username: "sam-ratcliff", fullName: "Sam Ratcliff", location: "Gaborone, Botswana" },
    unsplashId: "1456926631375-92c8ce872def",
    width: 2000, height: 1333,
    dominantColors: ["#8a6a3f", "#3d3d33", "#c4ab7e", "#231f15"],
    cameraMake: "Canon", cameraModel: "EOS R6 MK II", focalLength: "300mm",
    aperture: "f/3.5", shutterSpeed: "1/1000s", iso: 1600,
    downloadsCount: 2410, createdAt: "2026-08-08T11:20:00Z",
  }),
  photo("photo-12", 11, {
    title: "The Kingfisher",
    description: "A blue thread of a bird, holding a branch with fierce precision.",
    category: "Wildlife",
    tags: ["bird", "kingfisher", "blue", "close-focus"],
    photographer: { username: "elena-vance", fullName: "Elena Vance", location: "Norfolk Broads, UK" },
    unsplashId: "1444464666168-49d633b86797",
    width: 2000, height: 1333,
    dominantColors: ["#1d6b7a", "#3fa0b0", "#d9873f", "#132830"],
    cameraMake: "Sony", cameraModel: "A7R V", focalLength: "600mm",
    aperture: "f/5.6", shutterSpeed: "1/2000s", iso: 320,
    downloadsCount: 2260, createdAt: "2026-08-01T09:00:00Z",
  }),
];
