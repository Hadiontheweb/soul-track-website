export type Orientation = "landscape" | "portrait" | "square";

export interface Photographer {
  username: string;
  fullName: string;
  location: string;
  bio?: string;
}

export interface Photo {
  id: string;
  slug: string;
  title: string;
  description?: string;
  category: string;
  tags: string[];
  photographer: Photographer;
  /** Full-resolution source (pattern tokens: {w} {h}) */
  src: string;
  thumbnailSrc: string;
  width: number;
  height: number;
  orientation: Orientation;
  blurHash?: string;
  /** Dominant hex colors — seeded estimate, refined live on the client */
  dominantColors: string[];
  cameraMake: string;
  cameraModel: string;
  focalLength: string;
  aperture: string;
  shutterSpeed: string;
  iso: number;
  viewsCount: number;
  downloadsCount: number;
  likesCount: number;
  curatedOrder: number;
  createdAt: string; // ISO
  /** Populated client-side after live canvas extraction; not from the server */
  extractedColors?: string[];
}

export type ColorBucket =
  | "red"
  | "emerald"
  | "amber"
  | "cobalt"
  | "monochrome"
  | "warm"
  | "cool";

export interface ColorBucketDef {
  id: ColorBucket;
  label: string;
  swatch: string[];
}

export type SortMode = "curated" | "trending" | "latest" | "downloads";

export interface Collection {
  id: string;
  title: string;
  photoIds: string[];
}
