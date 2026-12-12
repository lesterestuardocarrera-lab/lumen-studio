"use client";
// Pegar un enlace de YouTube y proyectarlo.
import { useEffect, useState } from "react";
import { parseStart, parseYouTubeId, thumbUrl } from "@/lib/youtube";
import type { LiveMedia } from "@/lib/store";

type Recent = { id: string; start: number; link: string };
const KEY = "lumen.youtube.recent";

function loadRecent(): Recent[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export default function YouTubePanel({
  liveMedia,
  onLive,
}: {
  liveMedia: LiveMedia | null;
  onLive: (m: LiveMedia) => void;
}) {
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecent(loadRecent());
  }, []);

  const project = (r: Recent) => {
    onLive({
      id: `yt|${r.id}|${r.start}`,
      name: "Video de YouTube",
      kind: "youtube",
      mode: "slide",
      fit: "contain",
      ytId: r.id,
      start: r.start,
    });
    const next = [r, ...recent.filter((x) => x.id !== r.id)].slice(0, 12);
    setRecent(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = parseYouTubeId(link);
    if (!id) {
      setError(
        "No reconozco ese enlace. Copia el enlace del video desde YouTube (botón «Compartir»).",
      );
      return;
    }
    setError(null);
    project({ id, start: parseStart(link), link });
    setLink("");
  };

  return (
    <div className="flex h-full min-w-0 gap-3">
      <form
        onSubmit={submit}
        className="flex w-72 shrink-0 flex-col gap-1.5 text-xs"
      >
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            const id = parseYouTubeId(text);
            if (id) {
              e.preventDefault();
              setError(null);
              project({ id, start: parseStart(text), link: text });
            }
          }}
          placeholder="Pega aquí el enlace de YouTube"
          className="rounded-md bg-noche-900 px-2 py-1.5 text-sm outline-none ring-1 ring-noche-700 focus:ring-red-500"
        />
        <button className="rounded-md bg-red-600 py-1.5 font-semibold text-white hover:bg-red-500">
          ▶ Proyectar
        </button>
        {error ? (
          <p className="text-vitral-300">{error}</p>
        ) : (
          <p className="leading-snug text-noche-500">
            Al pegar el enlace se proyecta solo. Necesita internet; algunos
            videos no permiten reproducirse fuera de YouTube y pueden salir
            anuncios.
          </p>
        )}
      </form>
      <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
        {recent.length === 0 && (
          <p className="pt-2 text-xs text-noche-500">
            Aquí aparecerán los videos que proyectes.
          </p>
        )}
        {recent.map((r) => (
          <button
            key={r.id}
            onClick={() => project(r)}
            title="Proyectar otra vez"
            className={`w-40 shrink-0 self-start overflow-hidden rounded-lg ring-2 ${
              liveMedia?.ytId === r.id
                ? "ring-red-500"
                : "ring-transparent hover:ring-noche-600"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={thumbUrl(r.id)}
              alt=""
              className="aspect-video w-full bg-black object-cover"
              loading="lazy"
            />
          </button>
        ))}
      </div>
    </div>
  );
}
