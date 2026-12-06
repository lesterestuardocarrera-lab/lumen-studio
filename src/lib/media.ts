"use client";
// Recursos personales: una carpeta de la computadora con imágenes y videos.
// Usa la "File System Access API" (Chrome/Edge). En otros navegadores se
// eligen los archivos cada vez.

import { useEffect, useState } from "react";
import { idbGet, idbSet } from "./idb";

export type MediaKind = "image" | "video";
export type MediaItem = {
  name: string;
  kind: MediaKind;
  path: string;
  file: () => Promise<File>;
  handle?: FileSystemFileHandle;
};

const IMAGE = /\.(jpe?g|png|gif|webp|avif|bmp|svg)$/i;
const VIDEO = /\.(mp4|webm|mov|m4v|ogv)$/i;

export function kindOf(name: string): MediaKind | null {
  if (IMAGE.test(name)) return "image";
  if (VIDEO.test(name)) return "video";
  return null;
}

type DirHandle = FileSystemDirectoryHandle & {
  values: () => AsyncIterable<FileSystemHandle>;
  queryPermission: (o: { mode: "read" }) => Promise<PermissionState>;
  requestPermission: (o: { mode: "read" }) => Promise<PermissionState>;
};
declare global {
  interface Window {
    showDirectoryPicker?: (o?: { id?: string; mode?: "read" }) => Promise<FileSystemDirectoryHandle>;
  }
}

export const canPickFolder = () => typeof window !== "undefined" && "showDirectoryPicker" in window;

const FOLDER_KEY = "media-folder";

export async function pickFolder(): Promise<DirHandle | null> {
  if (!window.showDirectoryPicker) return null;
  try {
    const h = (await window.showDirectoryPicker({ id: "lumen-recursos", mode: "read" })) as DirHandle;
    await idbSet(FOLDER_KEY, h);
    return h;
  } catch {
    return null; // el usuario canceló
  }
}

/** Carpeta recordada y si ya tenemos permiso para leerla. */
export async function savedFolder(): Promise<{ handle: DirHandle; granted: boolean } | null> {
  try {
    const h = await idbGet<DirHandle>(FOLDER_KEY);
    if (!h) return null;
    return { handle: h, granted: (await h.queryPermission({ mode: "read" })) === "granted" };
  } catch {
    return null;
  }
}

export async function requestAccess(h: DirHandle) {
  return (await h.requestPermission({ mode: "read" })) === "granted";
}

export async function forgetFolder() {
  await idbSet(FOLDER_KEY, null);
}

/** Lista imágenes y videos de la carpeta (y de sus subcarpetas, 2 niveles). */
export async function listFolder(h: DirHandle, prefix = "", depth = 0): Promise<MediaItem[]> {
  const items: MediaItem[] = [];
  for await (const entry of h.values()) {
    if (entry.kind === "file") {
      const kind = kindOf(entry.name);
      if (kind) {
        const fh = entry as FileSystemFileHandle;
        items.push({ name: entry.name, kind, path: prefix + entry.name, file: () => fh.getFile(), handle: fh });
      }
    } else if (entry.kind === "directory" && depth < 2 && !entry.name.startsWith(".")) {
      items.push(...(await listFolder(entry as DirHandle, `${prefix}${entry.name}/`, depth + 1)));
    }
  }
  return items.sort((a, b) => a.path.localeCompare(b.path, "es", { numeric: true }));
}

export function itemsFromFiles(files: FileList): MediaItem[] {
  return [...files]
    .filter((f) => kindOf(f.name))
    .map((f) => ({
      name: f.name,
      kind: kindOf(f.name)!,
      path: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
      file: async () => f,
    }))
    .sort((a, b) => a.path.localeCompare(b.path, "es", { numeric: true }));
}

// --- Archivo en vivo: se avisa a las salidas y se guarda en IndexedDB ---
// Se envía el archivo de inmediato por el canal; en IndexedDB se guarda el
// "acceso" al archivo (no una copia), para las ventanas que se abran después.

const LIVE_MEDIA_KEY = "live-media";
const CHANNEL = "lumen-media";

type Stored = File | FileSystemFileHandle;
let lastFile: File | null = null; // último archivo recibido en esta ventana
const listeners = new Set<(f: File | null) => void>();

if (typeof window !== "undefined") {
  const ch = new BroadcastChannel(CHANNEL);
  ch.onmessage = (e) => {
    if (e.data?.type !== "media") return;
    lastFile = (e.data.file as File | null) ?? null;
    listeners.forEach((fn) => fn(lastFile));
  };
}

export async function setLiveMediaFile(file: File | null, handle?: FileSystemFileHandle) {
  lastFile = file;
  listeners.forEach((fn) => fn(file));
  const ch = new BroadcastChannel(CHANNEL);
  ch.postMessage({ type: "media", file });
  ch.close();
  // Sin esperar: un video grande no debe retrasar la proyección.
  idbSet(LIVE_MEDIA_KEY, handle ?? file).catch(() => {});
}

async function storedFile(): Promise<File | null> {
  const v = await idbGet<Stored>(LIVE_MEDIA_KEY);
  if (!v) return null;
  if ("getFile" in v) return v.getFile();
  return v;
}

const later = (u: string) => setTimeout(() => URL.revokeObjectURL(u), 8000);

/** URL del archivo en vivo (para la ventana de salida y la vista previa). */
export function useLiveMediaUrl(id: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    let current: string | null = null;
    let shownId: string | null = null;
    const show = (file: File | null | undefined) => {
      if (!alive) return;
      const fid = file ? mediaId(file) : null;
      if (fid === shownId) return;
      // Se libera un poco después: el fondo anterior sigue visible durante el efecto.
      if (current) later(current);
      current = file ? URL.createObjectURL(file) : null;
      shownId = fid;
      setUrl(current);
    };
    const accept = (f: File | null) => {
      if (f && id && mediaId(f) === id) show(f);
    };
    if (!id) show(null);
    else if (lastFile && mediaId(lastFile) === id) show(lastFile);
    else storedFile().then((f) => accept(f)).catch(() => {});
    listeners.add(accept);
    return () => {
      alive = false;
      listeners.delete(accept);
      if (current) later(current);
    };
  }, [id]);
  return url;
}

export const mediaId = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;
