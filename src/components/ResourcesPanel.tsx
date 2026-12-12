"use client";
// Recursos personales: imágenes y videos de una carpeta de la computadora.

import { useEffect, useRef, useState } from "react";
import {
  canPickFolder,
  forgetFolder,
  itemsFromFiles,
  listFolder,
  mediaId,
  pickFolder,
  requestAccess,
  savedFolder,
  setLiveMediaFile,
  type MediaItem,
} from "@/lib/media";
import type { LiveMedia } from "@/lib/store";

type Folder = Awaited<ReturnType<typeof pickFolder>>;

function Thumb({ item }: { item: MediaItem }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let u: string | null = null;
    let alive = true;
    item.file().then((f) => {
      if (!alive) return;
      u = URL.createObjectURL(f);
      setUrl(u);
    });
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [item]);
  if (!url)
    return <div className="aspect-video w-full animate-pulse bg-noche-800" />;
  return item.kind === "image" ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={item.name}
      className="aspect-video w-full bg-black object-cover"
      loading="lazy"
    />
  ) : (
    // Al pasar el mouse encima, el video se reproduce como vista previa.
    <video
      src={`${url}#t=0.5`}
      className="aspect-video w-full bg-black object-cover"
      muted
      loop
      playsInline
      preload="metadata"
      onMouseEnter={(e) => {
        e.currentTarget.currentTime = 0;
        e.currentTarget.play().catch(() => {});
      }}
      onMouseLeave={(e) => {
        e.currentTarget.pause();
        e.currentTarget.currentTime = 0.5;
      }}
    />
  );
}

export default function ResourcesPanel({
  liveMedia,
  onLive,
  compact = false,
}: {
  liveMedia: LiveMedia | null;
  onLive: (media: LiveMedia | null) => void;
  compact?: boolean; // versión en barra horizontal (barra de fondos de abajo)
}) {
  const [folder, setFolder] = useState<Folder>(null);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [fit, setFit] = useState<LiveMedia["fit"]>("cover");
  const [filter, setFilter] = useState<"all" | "image" | "video">("all");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const supported = canPickFolder();

  const load = async (h: NonNullable<Folder>) => {
    setBusy(true);
    try {
      setItems(await listFolder(h));
    } finally {
      setBusy(false);
    }
  };

  // Abrir la carpeta recordada (si el navegador aún tiene permiso).
  useEffect(() => {
    savedFolder().then((saved) => {
      if (!saved) return;
      setFolder(saved.handle);
      if (saved.granted) load(saved.handle);
      else setNeedsPermission(true);
    });
  }, []);

  const choose = async () => {
    if (!supported) {
      fileInput.current?.click();
      return;
    }
    const h = await pickFolder();
    if (!h) return;
    setFolder(h);
    setNeedsPermission(false);
    setSelected(null);
    load(h);
  };

  const reopen = async () => {
    if (folder && (await requestAccess(folder))) {
      setNeedsPermission(false);
      load(folder);
    }
  };

  const project = async (mode: LiveMedia["mode"], item = selected) => {
    if (!item) return;
    const file = await item.file();
    await setLiveMediaFile(file, item.handle);
    onLive({
      id: mediaId(file),
      name: item.name,
      kind: item.kind,
      mode,
      fit,
    });
  };

  const shown = (items ?? []).filter(
    (i) => filter === "all" || i.kind === filter,
  );

  return (
    <div
      className={
        compact
          ? "flex h-full min-w-0 gap-3"
          : "flex min-h-0 flex-col md:col-span-2"
      }
    >
      <div
        className={
          compact
            ? "flex w-44 shrink-0 flex-col gap-1.5 text-xs"
            : "flex flex-wrap items-center gap-2 border-b border-noche-800 p-3"
        }
      >
        <button
          onClick={choose}
          className={`rounded-md bg-vitral-500 font-semibold text-noche-950 hover:bg-vitral-400 ${compact ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-sm"}`}
        >
          📁 {folder || items ? "Cambiar carpeta" : "Elegir carpeta"}
        </button>
        <input
          ref={fileInput}
          type="file"
          multiple
          accept="image/*,video/*"
          className="hidden"
          webkitdirectory=""
          onChange={(e) =>
            e.target.files && setItems(itemsFromFiles(e.target.files))
          }
        />
        {folder && (
          <span
            className={`truncate text-noche-300 ${compact ? "" : "text-sm"}`}
          >
            {compact ? folder.name : `Carpeta: ${folder.name}`}
          </span>
        )}
        {needsPermission && (
          <button
            onClick={reopen}
            className={`rounded-md border border-vitral-500 text-vitral-300 ${compact ? "px-2 py-1" : "px-3 py-1.5 text-sm"}`}
          >
            Abrir «{folder?.name}» otra vez
          </button>
        )}
        <div
          className={`flex gap-1 rounded-md bg-noche-900 p-1 text-xs ${compact ? "w-full" : "ml-auto"}`}
        >
          {(
            [
              ["all", "Todo"],
              ["image", "Imágenes"],
              ["video", "Videos"],
            ] as const
          ).map(([f, label]) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded px-2 py-1 ${compact ? "flex-1" : ""} ${filter === f ? "bg-noche-700" : "text-noche-400"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {compact && (
          <select
            value={fit}
            onChange={(e) => setFit(e.target.value as LiveMedia["fit"])}
            className="rounded-md bg-noche-900 px-1 py-1 ring-1 ring-noche-700"
            title="Cómo se ajusta a la pantalla"
          >
            <option value="cover">Llenar la pantalla</option>
            <option value="contain">Mostrar completo</option>
          </select>
        )}
        {folder && !compact && (
          <button
            onClick={async () => {
              await forgetFolder();
              setFolder(null);
              setItems(null);
              setSelected(null);
            }}
            className="text-xs text-noche-500 hover:text-red-400"
          >
            Olvidar carpeta
          </button>
        )}
      </div>

      <div
        className={
          compact
            ? "min-w-0 flex-1 overflow-x-auto overflow-y-hidden"
            : "min-h-0 flex-1 overflow-y-auto p-3"
        }
      >
        {!items && !needsPermission && compact && (
          <p className="max-w-md pt-2 text-xs leading-snug text-noche-500">
            Elige una carpeta de tu computadora con imágenes o videos. No se
            suben a internet. Un clic: fondo de la letra · doble clic: pantalla
            completa.
          </p>
        )}
        {!items && !needsPermission && !compact && (
          <div className="mx-auto mt-10 max-w-md text-center text-sm text-noche-400">
            <p className="mb-2 text-base text-noche-200">
              Tus imágenes y videos, listos para proyectar
            </p>
            <p>
              Pulsa «Elegir carpeta» y escoge una carpeta de tu computadora (por
              ejemplo «Documentos/Lumen»). Lumen la recordará. Un clic en un
              archivo lo proyecta. Los archivos no se suben a internet: se leen
              directamente de tu computadora.
            </p>
            {!supported && (
              <p className="mt-3 text-vitral-300">
                En este navegador hay que elegir la carpeta cada vez. Con Chrome
                o Edge se recuerda.
              </p>
            )}
          </div>
        )}
        {needsPermission && !items && (
          <p
            className={
              compact
                ? "text-[11px] text-noche-500"
                : "mt-10 text-center text-sm text-noche-400"
            }
          >
            Por seguridad, el navegador pide permiso cada vez que abres Lumen.
            Pulsa «Abrir «{folder?.name}» otra vez».
          </p>
        )}
        {busy && <p className="text-sm text-noche-400">Leyendo la carpeta…</p>}
        {items && !busy && shown.length === 0 && (
          <p className="text-sm text-noche-400">
            No encontré imágenes ni videos aquí (se aceptan JPG, PNG, GIF, WEBP,
            MP4, WEBM y MOV).
          </p>
        )}
        <div
          className={
            compact
              ? "flex h-full gap-2 pb-1"
              : "grid grid-cols-2 gap-3 lg:grid-cols-4"
          }
        >
          {shown.map((it) => {
            const isSel = selected?.path === it.path;
            const isLive = liveMedia?.name === it.name;
            return (
              <button
                key={it.path}
                // Un clic proyecta de inmediato: en el panel «Fondo» como fondo de
                // la letra; en la vista grande, a pantalla completa.
                // (Doble clic en el panel «Fondo»: pantalla completa.)
                onClick={() => {
                  setSelected(it);
                  void project(compact ? "background" : "slide", it);
                }}
                onDoubleClick={() => compact && void project("slide", it)}
                title={
                  compact
                    ? "Clic: fondo de la letra · doble clic: pantalla completa"
                    : undefined
                }
                className={`overflow-hidden rounded-lg text-left ring-2 ${compact ? "w-40 shrink-0 self-start" : ""} ${
                  isLive
                    ? "ring-red-500"
                    : isSel
                      ? "ring-vitral-500"
                      : "ring-transparent hover:ring-noche-600"
                }`}
              >
                <Thumb item={it} />
                <div
                  className={`flex items-center gap-1 bg-noche-800 ${compact ? "px-1 py-0.5 text-[10px]" : "px-2 py-1 text-xs"}`}
                >
                  <span>{it.kind === "video" ? "🎬" : "🖼"}</span>
                  <span className="truncate">
                    {compact ? it.name : it.path}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {selected && !compact && (
        <div
          className={
            compact
              ? "flex flex-wrap items-center gap-1.5 text-xs"
              : "flex flex-wrap items-center gap-2 border-t border-noche-800 p-3 text-sm"
          }
        >
          <span
            className={`truncate font-medium ${compact ? "w-full" : "mr-auto"}`}
          >
            {selected.kind === "video" ? "🎬" : "🖼"} {selected.name}
          </span>
          <select
            value={fit}
            onChange={(e) => setFit(e.target.value as LiveMedia["fit"])}
            className={`rounded-md bg-noche-900 px-2 py-1.5 ring-1 ring-noche-700 ${compact ? "w-full" : ""}`}
          >
            <option value="cover">Llenar la pantalla</option>
            <option value="contain">Mostrar completo</option>
          </select>
          <button
            onClick={() => project("slide")}
            className={`rounded-md bg-vitral-500 py-1.5 font-semibold text-noche-950 hover:bg-vitral-400 ${compact ? "flex-1 px-1" : "px-3"}`}
          >
            ▶ {compact ? "Pantalla completa" : "Proyectar"}
          </button>
          <button
            onClick={() => project("background")}
            className={`rounded-md border border-noche-600 py-1.5 hover:bg-noche-800 ${compact ? "flex-1 px-1" : "px-3"}`}
          >
            {compact ? "Fondo de la letra" : "Usar como fondo de la letra"}
          </button>
        </div>
      )}
    </div>
  );
}
