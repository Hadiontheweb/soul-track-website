import { randomUUID } from "node:crypto";
import exifr from "exifr";
import heicConvert from "heic-convert";
import sharp, { type Metadata } from "sharp";
import { NextRequest, NextResponse } from "next/server";
import { CATEGORIES } from "@/lib/categories";
import {
  hasSameOrigin,
  isAdminConfigurationReady,
  isAdminRequest,
  isValidAdminRouteKey,
} from "@/lib/admin-auth";
import { rowToPhoto } from "@/lib/supabase";
import { createSupabaseAdminClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 80_000_000;
const MIME_EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const HEIF_MIME_TYPES = new Set(["image/heic", "image/heif"]);
const HEIF_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "mif1"]);

interface CaptureMetadata {
  cameraMake: string;
  cameraModel: string;
  focalLength: string;
  aperture: string;
  shutterSpeed: string;
  iso: number;
}

function field(form: FormData, name: string, maxLength: number): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function getUploadMimeType(file: File): string {
  const declaredType = file.type.toLowerCase();
  if (declaredType && declaredType !== "application/octet-stream") return declaredType;
  if (/\.heic$/i.test(file.name)) return "image/heic";
  if (/\.heif$/i.test(file.name)) return "image/heif";
  return declaredType;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getExifNumber(value: unknown): number | undefined {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "number" && Number.isFinite(candidate) ? candidate : undefined;
}

function formatExposureTime(seconds: number | undefined): string {
  if (seconds === undefined || seconds <= 0) return "";
  if (seconds < 1) return `1/${Math.round(1 / seconds)}s`;
  return `${Number(seconds.toFixed(2))}s`;
}

async function readCaptureMetadata(buffer: Buffer): Promise<CaptureMetadata> {
  const empty: CaptureMetadata = {
    cameraMake: "",
    cameraModel: "",
    focalLength: "",
    aperture: "",
    shutterSpeed: "",
    iso: 0,
  };

  try {
    const metadata: unknown = await exifr.parse(buffer, {
      pick: [
        "Make",
        "Model",
        "FocalLength",
        "FocalLengthIn35mmFormat",
        "FNumber",
        "ExposureTime",
        "ISO",
      ],
      gps: false,
      iptc: false,
      xmp: false,
      icc: false,
      jfif: false,
      ihdr: false,
    });
    if (!isRecord(metadata)) return empty;

    const focalLength =
      getExifNumber(metadata.FocalLengthIn35mmFormat) ?? getExifNumber(metadata.FocalLength);
    const aperture = getExifNumber(metadata.FNumber);
    return {
      cameraMake: typeof metadata.Make === "string" ? metadata.Make.trim() : "",
      cameraModel: typeof metadata.Model === "string" ? metadata.Model.trim() : "",
      focalLength: focalLength ? `${focalLength}mm` : "",
      aperture: aperture ? `f/${aperture}` : "",
      shutterSpeed: formatExposureTime(getExifNumber(metadata.ExposureTime)),
      iso: Math.min(Math.max(Math.round(getExifNumber(metadata.ISO) ?? 0), 0), 200_000),
    };
  } catch (error) {
    console.warn("Could not read camera metadata from uploaded photograph.", error);
    return empty;
  }
}

function hasExpectedSignature(buffer: Buffer, mimeType: string): boolean {
  if (HEIF_MIME_TYPES.has(mimeType)) {
    return (
      buffer.length >= 12 &&
      buffer.toString("ascii", 4, 8) === "ftyp" &&
      HEIF_BRANDS.has(buffer.toString("ascii", 8, 12))
    );
  }
  if (mimeType === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (mimeType === "image/webp") {
    return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  }
  return false;
}

async function removeStoredFiles(paths: string[]) {
  const { error } = await createSupabaseAdminClient().storage.from("photos").remove(paths);
  if (error) console.error("Failed to clean up incomplete photo upload.", error);
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!isAdminConfigurationReady() || !isValidAdminRouteKey(key)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { data, error } = await createSupabaseAdminClient()
    .from("photos")
    .select("*")
    .eq("published", true)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Failed to load stored photographs for admin.", error);
    return NextResponse.json({ error: "Stored photographs could not be loaded." }, { status: 500 });
  }

  return NextResponse.json(
    { photos: (data ?? []).map(rowToPhoto) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!isAdminConfigurationReady() || !isValidAdminRouteKey(key)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload form." }, { status: 400 });
  }

  const file = form.get("image");
  const title = field(form, "title", 140);
  const description = field(form, "description", 2000);
  const category = field(form, "category", 80);
  const location = field(form, "location", 120);
  if (
    !(file instanceof File) ||
    !title ||
    !CATEGORIES.some((candidate) => candidate === category) ||
    category === "All"
  ) {
    return NextResponse.json({ error: "A valid image, title, and category are required." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "Images must be no larger than 4 MB." }, { status: 413 });
  }
  const inputMimeType = getUploadMimeType(file);
  const isHeif = HEIF_MIME_TYPES.has(inputMimeType);
  if (!Object.hasOwn(MIME_EXTENSION, inputMimeType) && !isHeif) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, WebP, and HEIC/HEIF images are supported." },
      { status: 415 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasExpectedSignature(buffer, inputMimeType)) {
    return NextResponse.json({ error: "The image contents do not match the selected file type." }, { status: 415 });
  }

  const captureMetadata = await readCaptureMetadata(buffer);
  let sourceBuffer = buffer;
  if (isHeif) {
    try {
      sourceBuffer = Buffer.from(
        await heicConvert({ buffer, format: "JPEG", quality: 1 }),
      );
    } catch (error) {
      console.error("Could not decode the uploaded HEIC photograph.", error);
      return NextResponse.json(
        { error: "This HEIC/HEIF image could not be decoded. Try exporting it as a standard still image." },
        { status: 400 },
      );
    }
  }

  let metadata: Metadata;
  let thumbnail: Buffer;
  let storedImage: Buffer;
  try {
    const image = sharp(sourceBuffer, { limitInputPixels: MAX_IMAGE_PIXELS });
    metadata = await image.metadata();
    thumbnail = await sharp(sourceBuffer, { limitInputPixels: MAX_IMAGE_PIXELS })
      .rotate()
      .resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer();
    storedImage = buffer;
    if (isHeif) {
      for (const quality of [85, 78, 70, 62]) {
        storedImage = await sharp(sourceBuffer, { limitInputPixels: MAX_IMAGE_PIXELS })
          .rotate()
          .webp({ quality, effort: 4 })
          .toBuffer();
        if (storedImage.length <= MAX_UPLOAD_BYTES) break;
      }
    }
  } catch {
    return NextResponse.json({ error: "The uploaded file is not a valid image." }, { status: 400 });
  }

  if (isHeif && storedImage.length > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "The converted HEIC image exceeds the 4 MB storage limit. Use a smaller image." },
      { status: 413 },
    );
  }
  if (!metadata.width || !metadata.height || metadata.width > 20_000 || metadata.height > 20_000) {
    return NextResponse.json({ error: "The image dimensions are not supported." }, { status: 400 });
  }

  const rotated = metadata.orientation !== undefined && metadata.orientation >= 5 && metadata.orientation <= 8;
  const width = rotated ? metadata.height : metadata.width;
  const height = rotated ? metadata.width : metadata.height;
  const id = randomUUID();
  const storageMimeType = isHeif ? "image/webp" : inputMimeType;
  const extension = MIME_EXTENSION[storageMimeType];
  const originalPath = `${id}/original.${extension}`;
  const thumbnailPath = `${id}/thumbnail.webp`;
  const supabase = createSupabaseAdminClient();
  const storage = supabase.storage.from("photos");

  const originalUpload = await storage.upload(originalPath, storedImage, {
    contentType: storageMimeType,
    cacheControl: "31536000",
    upsert: false,
  });
  if (originalUpload.error) {
    console.error("Failed to store original photograph.", originalUpload.error);
    return NextResponse.json({ error: "The image could not be stored." }, { status: 502 });
  }

  const thumbnailUpload = await storage.upload(thumbnailPath, thumbnail, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: false,
  });
  if (thumbnailUpload.error) {
    console.error("Failed to store photograph thumbnail.", thumbnailUpload.error);
    await removeStoredFiles([originalPath]);
    return NextResponse.json({ error: "The image thumbnail could not be stored." }, { status: 502 });
  }

  const imageUrl = storage.getPublicUrl(originalPath).data.publicUrl;
  const thumbnailUrl = storage.getPublicUrl(thumbnailPath).data.publicUrl;
  const tags = Array.from(
    new Set(
      field(form, "tags", 400)
        .split(",")
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean)
        .map((tag) => tag.slice(0, 40)),
    ),
  ).slice(0, 12);
  const dominantColors: string[] = [];

  const { data, error } = await supabase
    .from("photos")
    .insert({
      id,
      title,
      description: description || null,
      category,
      location: location || null,
      tags,
      published: true,
      image_url: imageUrl,
      thumbnail_url: thumbnailUrl,
      storage_path: originalPath,
      thumbnail_path: thumbnailPath,
      width,
      height,
      camera_make: field(form, "cameraMake", 80) || captureMetadata.cameraMake,
      camera_model: field(form, "cameraModel", 80) || captureMetadata.cameraModel,
      focal_length: field(form, "focalLength", 40) || captureMetadata.focalLength,
      aperture: field(form, "aperture", 40) || captureMetadata.aperture,
      shutter_speed: field(form, "shutterSpeed", 40) || captureMetadata.shutterSpeed,
      iso: Math.min(
        Math.max(
          Number.parseInt(field(form, "iso", 8), 10) || captureMetadata.iso,
          0,
        ),
        200_000,
      ),
      dominant_colors: dominantColors,
    })
    .select("*")
    .single();

  if (error || !data) {
    if (error) console.error("Failed to save photo metadata.", error);
    await removeStoredFiles([originalPath, thumbnailPath]);
    return NextResponse.json({ error: "The photograph could not be added to the archive." }, { status: 500 });
  }

  return NextResponse.json(rowToPhoto(data), {
    status: 201,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!isAdminConfigurationReady() || !isValidAdminRouteKey(key)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || !("id" in body) || typeof body.id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.id)) {
    return NextResponse.json({ error: "Invalid photograph id." }, { status: 400 });
  }

  const supabase = createSupabaseAdminClient();
  const { data: photo, error: lookupError } = await supabase
    .from("photos")
    .select("storage_path, thumbnail_path")
    .eq("id", body.id)
    .maybeSingle();
  if (lookupError) {
    console.error("Failed to locate photograph for removal.", lookupError);
    return NextResponse.json({ error: "Photograph could not be loaded." }, { status: 500 });
  }
  if (!photo) return NextResponse.json({ error: "Photograph not found." }, { status: 404 });
  if (
    typeof photo.storage_path !== "string" ||
    typeof photo.thumbnail_path !== "string" ||
    !photo.storage_path.startsWith(`${body.id}/`) ||
    !photo.thumbnail_path.startsWith(`${body.id}/`)
  ) {
    console.error("Refusing to delete photo with unexpected storage paths.", body.id);
    return NextResponse.json({ error: "Photograph storage paths are invalid." }, { status: 409 });
  }

  const { error: deleteError } = await supabase.from("photos").delete().eq("id", body.id);
  if (deleteError) {
    console.error("Failed to remove photo metadata.", deleteError);
    return NextResponse.json({ error: "Photograph could not be removed." }, { status: 500 });
  }

  const { error: storageError } = await supabase.storage
    .from("photos")
    .remove([photo.storage_path, photo.thumbnail_path]);
  if (storageError) {
    console.error("Photo metadata was removed but storage cleanup failed.", storageError);
    return NextResponse.json({ error: "Photograph was removed, but its stored files need cleanup." }, { status: 500 });
  }

  return NextResponse.json({ removed: true }, { headers: { "Cache-Control": "no-store" } });
}
