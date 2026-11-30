"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { CloudUpload, LockKeyhole, LogOut, Trash2 } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import type { Photo } from "@/lib/types";
import { useStore } from "@/store/gallery";

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

function isHeifFile(file: File): boolean {
  return (
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    /\.(heic|heif)$/i.test(file.name)
  );
}

export default function AdminPanel({
  routeKey,
  initialAuthenticated,
}: {
  routeKey: string;
  initialAuthenticated: boolean;
}) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [password, setPassword] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[1] ?? "Forest & Mountains");
  const [location, setLocation] = useState("");
  const [tags, setTags] = useState("");
  const [cameraMake, setCameraMake] = useState("");
  const [cameraModel, setCameraModel] = useState("");
  const [focalLength, setFocalLength] = useState("");
  const [aperture, setAperture] = useState("");
  const [shutterSpeed, setShutterSpeed] = useState("");
  const [iso, setIso] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const addPhoto = useStore((state) => state.addPhoto);
  const removePhoto = useStore((state) => state.removePhoto);
  const apiBase = useMemo(() => `/api/admin/${encodeURIComponent(routeKey)}`, [routeKey]);

  function selectFile(nextFile: File | null) {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const nextPreviewUrl = nextFile && !isHeifFile(nextFile) ? URL.createObjectURL(nextFile) : null;
    previewUrlRef.current = nextPreviewUrl;
    setPreviewUrl(nextPreviewUrl);
    setFile(nextFile);
  }

  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    },
    [],
  );

  useEffect(() => {
    if (!authenticated) return;
    let active = true;

    async function loadPhotos() {
      const response = await fetch(`${apiBase}/photos`, { cache: "no-store" });
      if (response.status === 401) {
        if (active) setAuthenticated(false);
        return;
      }
      if (!response.ok) throw new Error("Could not load stored photographs.");
      const result = (await response.json()) as { photos: Photo[] };
      if (active) setPhotos(result.photos);
    }

    loadPhotos().catch((loadError: unknown) => {
      if (active) {
        setError(loadError instanceof Error ? loadError.message : "Could not load stored photographs.");
      }
    });

    return () => {
      active = false;
    };
  }, [apiBase, authenticated]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`${apiBase}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not sign in.");
      setPassword("");
      setAuthenticated(true);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (!file) {
      setError("Choose a photograph to upload.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("Photographs must be 4 MB or smaller.");
      return;
    }

    setBusy(true);
    try {
      const form = new FormData();
      form.set("image", file);
      form.set("title", title);
      form.set("description", description);
      form.set("category", category);
      form.set("location", location);
      form.set("tags", tags);
      form.set("cameraMake", cameraMake);
      form.set("cameraModel", cameraModel);
      form.set("focalLength", focalLength);
      form.set("aperture", aperture);
      form.set("shutterSpeed", shutterSpeed);
      form.set("iso", iso);

      const response = await fetch(`${apiBase}/photos`, {
        method: "POST",
        body: form,
      });
      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        throw new Error(("error" in result && result.error) || "Photograph could not be saved.");
      }
      const result = (await response.json()) as Photo;

      addPhoto(result);
      setPhotos((current) => [result, ...current]);
      setTitle("");
      setDescription("");
      setLocation("");
      setTags("");
      setCameraMake("");
      setCameraModel("");
      setFocalLength("");
      setAperture("");
      setShutterSpeed("");
      setIso("");
      selectFile(null);
      const hasCaptureDetails = Boolean(
        result.cameraMake ||
          result.cameraModel ||
          result.focalLength ||
          result.aperture ||
          result.shutterSpeed ||
          result.iso,
      );
      setMessage(
        hasCaptureDetails
          ? "Photograph saved. Camera details were read from the image."
          : "Photograph saved. This image has no embedded camera details; you can add them manually.",
      );
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Photograph could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function deletePhoto(photo: Photo) {
    if (!window.confirm(`Remove "${photo.title}" from the archive?`)) return;
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(`${apiBase}/photos`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: photo.id }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Photograph could not be removed.");
      setPhotos((current) => current.filter((item) => item.id !== photo.id));
      removePhoto(photo.id);
      setMessage("Photograph removed from the archive.");
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Photograph could not be removed.");
    }
  }

  async function logout() {
    setBusy(true);
    try {
      const response = await fetch(`${apiBase}/logout`, { method: "POST" });
      if (!response.ok) throw new Error("Could not end the admin session.");
      setAuthenticated(false);
      setPhotos([]);
      setMessage(null);
      setError(null);
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Could not end the admin session.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-canvas text-ink-900">
      <div className="mx-auto flex min-h-screen max-w-4xl flex-col px-5 py-10 sm:px-8 sm:py-14">
        <header className="mb-9 flex items-start justify-between gap-4">
          <div>
            <p className="eyebrow text-ink-400">Private archive</p>
            <h1 className="display mt-2 text-3xl font-extrabold">Administration</h1>
          </div>
          {authenticated && (
            <button
              type="button"
              onClick={logout}
              disabled={busy}
              className="flex items-center gap-2 rounded-pill border border-line px-4 py-2 text-sm font-semibold text-ink-500 transition-colors hover:text-ink-900 disabled:opacity-60"
            >
              <LogOut size={15} /> Sign out
            </button>
          )}
        </header>

        {error && (
          <p role="alert" className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
            {message}
          </p>
        )}

        {authenticated ? (
          <section className="flex flex-col gap-8">
            <form
              onSubmit={publish}
              className="grid gap-6 rounded-xl3 border border-line bg-canvas-raised p-5 shadow-elevation-sm sm:p-7"
            >
              <div>
                <h2 className="text-xl font-bold">Add a photograph</h2>
                <p className="mt-1 text-sm text-ink-500">
                  Uploads are stored in the archive and shared with every visitor.
                </p>
              </div>

              <label className="flex min-h-44 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl2 border border-dashed border-line bg-canvas px-5 py-6 text-center transition-colors hover:border-ink-300">
                {previewUrl ? (
                  <Image
                    src={previewUrl}
                    alt="Selected photograph preview"
                    width={300}
                    height={190}
                    unoptimized
                    className="max-h-48 w-auto rounded-lg object-contain"
                  />
                ) : (
                  <CloudUpload size={27} strokeWidth={1.6} className="text-ink-500" />
                )}
                <span className="text-sm font-semibold">
                  {file
                    ? `${file.name}${isHeifFile(file) ? " · preview available after upload" : ""}`
                    : "Choose a JPG, PNG, WebP, or HEIC/HEIF (up to 4 MB)"}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                  className="sr-only"
                  onChange={(event) => selectFile(event.currentTarget.files?.[0] ?? null)}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Title" value={title} onChange={setTitle} required maxLength={140} />
                <label className="grid gap-2 text-sm font-medium">
                  Category
                  <select
                    value={category}
                    onChange={(event) => setCategory(event.currentTarget.value)}
                    className="rounded-xl border border-line bg-canvas px-3 py-2.5 text-ink-900 outline-none focus:border-ink-400"
                  >
                    {CATEGORIES.filter((item) => item !== "All").map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <Field label="Location" value={location} onChange={setLocation} maxLength={120} />
                <Field label="Tags (comma separated)" value={tags} onChange={setTags} maxLength={400} />
                <label className="grid gap-2 text-sm font-medium sm:col-span-2">
                  Description
                  <textarea
                    value={description}
                    onChange={(event) => setDescription(event.currentTarget.value)}
                    maxLength={2000}
                    rows={3}
                    className="resize-y rounded-xl border border-line bg-canvas px-3 py-2.5 text-ink-900 outline-none focus:border-ink-400"
                  />
                </label>
              </div>

              <details className="rounded-xl border border-line px-4 py-3">
                <summary className="cursor-pointer text-sm font-semibold">Capture details (read from image when available)</summary>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Field label="Camera make" value={cameraMake} onChange={setCameraMake} maxLength={80} />
                  <Field label="Camera model" value={cameraModel} onChange={setCameraModel} maxLength={80} />
                  <Field label="Focal length" value={focalLength} onChange={setFocalLength} maxLength={40} />
                  <Field label="Aperture" value={aperture} onChange={setAperture} maxLength={40} />
                  <Field label="Shutter speed" value={shutterSpeed} onChange={setShutterSpeed} maxLength={40} />
                  <Field label="ISO" value={iso} onChange={setIso} inputMode="numeric" maxLength={8} />
                </div>
                <p className="mt-3 text-xs text-ink-500">
                  Many edited or social-media images have their camera metadata removed. GPS location is not read automatically.
                </p>
              </details>

              <button
                type="submit"
                disabled={busy}
                className="flex items-center justify-center gap-2 rounded-pill bg-ink-900 px-5 py-3 text-sm font-bold text-canvas transition-opacity hover:opacity-85 disabled:cursor-wait disabled:opacity-60"
              >
                <CloudUpload size={16} /> {busy ? "Saving…" : "Save photograph"}
              </button>
            </form>

            <section>
              <div className="mb-4 flex items-center gap-2">
                <LockKeyhole size={15} className="text-ink-400" />
                <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-ink-500">
                  Stored photographs ({photos.length})
                </h2>
              </div>
              {photos.length === 0 ? (
                <p className="rounded-xl border border-line px-4 py-5 text-sm text-ink-500">
                  No admin photographs have been stored yet.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {photos.map((photo) => (
                    <article key={photo.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-canvas-raised p-3">
                      <Image
                        src={photo.thumbnailSrc}
                        alt={photo.title}
                        width={72}
                        height={72}
                        unoptimized
                        className="size-16 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{photo.title}</p>
                        <p className="truncate text-xs text-ink-500">{photo.category} · {photo.photographer.location}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deletePhoto(photo)}
                        disabled={busy}
                        aria-label={`Remove ${photo.title}`}
                        className="grid size-9 shrink-0 place-items-center rounded-full text-ink-400 transition-colors hover:bg-red-500/10 hover:text-red-600 disabled:opacity-50"
                      >
                        <Trash2 size={16} />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </section>
        ) : (
          <form
            onSubmit={login}
            className="mx-auto mt-10 w-full max-w-sm rounded-xl3 border border-line bg-canvas-raised p-7 shadow-elevation"
          >
            <div className="grid size-11 place-items-center rounded-full bg-canvas text-ink-700">
              <LockKeyhole size={19} />
            </div>
            <h2 className="mt-5 text-lg font-bold">Private access</h2>
            <p className="mt-1 text-sm text-ink-500">Enter the archive password to continue.</p>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              className="mt-5 w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm outline-none focus:border-ink-400"
              placeholder="Password"
            />
            <button
              type="submit"
              disabled={busy}
              className="mt-4 w-full rounded-pill bg-ink-900 py-3 text-sm font-bold text-canvas transition-opacity hover:opacity-85 disabled:opacity-60"
            >
              {busy ? "Checking…" : "Sign in"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  required = false,
  maxLength,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  maxLength?: number;
  inputMode?: "numeric" | "text";
}) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        required={required}
        maxLength={maxLength}
        inputMode={inputMode}
        className="rounded-xl border border-line bg-canvas px-3 py-2.5 text-ink-900 outline-none focus:border-ink-400"
      />
    </label>
  );
}
