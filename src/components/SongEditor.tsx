"use client";
// Vista «Editar letra»: todas las diapositivas; al elegir una se puede
// editar su texto y darle formato propio (o a toda la canción).

import { useRef, useState } from "react";
import SlideView from "@/components/SlideView";
import FormatPanel from "@/components/FormatPanel";
import { replaceSlideText, slideKey, type Slide } from "@/lib/slides";
import type { LiveState, Song } from "@/lib/store";
import type { TextStyle } from "@/lib/format";

export default function SongEditor({
  song,
  slides,
  live,
  editSong,
}: {
  song: Song;
  slides: Slide[];
  live: LiveState;
  editSong: (patch: Partial<Song>) => void;
}) {
  const [selected, setSelected] = useState(0);
  const [scope, setScope] = useState<"slide" | "song">("slide");
  const taRef = useRef<HTMLTextAreaElement>(null);

  const idx = Math.min(selected, Math.max(slides.length - 1, 0));
  const slide = slides[idx];
  const key = slide ? slideKey(slide.lines) : "";
  const slideStyle = song.slideStyles?.[key];

  if (!slide) {
    return (
      <div className="p-6 text-slate-400">
        Esta canción todavía no tiene letra. Pégala en la pestaña «Letra rápida».
      </div>
    );
  }

  // Cambiar el texto de la diapositiva (y conservar su formato propio).
  const setSlideText = (text: string) => {
    const lyrics = replaceSlideText(song.lyrics, slide, text);
    const newKey = slideKey(text.split("\n").filter((l) => l.trim()));
    let slideStyles = song.slideStyles;
    if (slideStyle && newKey !== key) {
      slideStyles = { ...song.slideStyles };
      delete slideStyles[key];
      slideStyles[newKey] = slideStyle;
    }
    editSong({ lyrics, slideStyles });
  };

  const setSlideStyle = (st: Partial<TextStyle>) => {
    const slideStyles = { ...song.slideStyles };
    if (Object.keys(st).length) slideStyles[key] = st;
    else delete slideStyles[key];
    editSong({ slideStyles });
  };

  // Negrita / cursiva / subrayado sobre lo seleccionado en el texto de la diapositiva.
  const wrap = (mark: string) => {
    const ta = taRef.current;
    if (!ta) return;
    const { selectionStart: a, selectionEnd: b, value } = ta;
    if (a === b) return;
    const sel = value.slice(a, b);
    const has = sel.startsWith(mark) && sel.endsWith(mark) && sel.length > mark.length * 2;
    const replaced = has
      ? sel.slice(mark.length, -mark.length)
      : sel
          .split("\n")
          .map((l) => (l.trim() ? mark + l + mark : l))
          .join("\n");
    setSlideText(value.slice(0, a) + replaced + value.slice(b));
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(a, a + replaced.length);
    });
  };

  const customCount = Object.keys(song.slideStyles ?? {}).length;

  return (
    <div className="grid min-h-0 flex-1 gap-3 overflow-y-auto p-3 lg:grid-cols-[1fr_260px]">
      <div className="min-w-0 space-y-3">
        {/* Diapositiva elegida */}
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold">
            {slide.label || "Diapositiva"} · {idx + 1} de {slides.length}
            {slideStyle && <span className="ml-2 text-xs text-amber-400">✎ formato propio</span>}
          </span>
          <span className="flex gap-1">
            <button
              onClick={() => setSelected(Math.max(idx - 1, 0))}
              className="rounded bg-slate-800 px-2 py-0.5 hover:bg-slate-700"
            >
              ←
            </button>
            <button
              onClick={() => setSelected(Math.min(idx + 1, slides.length - 1))}
              className="rounded bg-slate-800 px-2 py-0.5 hover:bg-slate-700"
            >
              →
            </button>
          </span>
        </div>
        <SlideView
          state={{ ...live, slide, blank: false, hideText: false }}
          className="aspect-video w-full rounded-lg ring-2 ring-amber-500"
        />
        <label className="block text-xs text-slate-400">
          Texto de esta diapositiva (selecciona palabras para darles formato)
          <textarea
            ref={taRef}
            value={slide.lines.join("\n")}
            onChange={(e) => setSlideText(e.target.value)}
            rows={Math.max(2, slide.lines.length)}
            className="mt-1 w-full resize-none rounded-md bg-slate-900 p-2 font-mono text-sm text-slate-100 outline-none ring-1 ring-slate-700 focus:ring-amber-500"
          />
        </label>

        {/* Todas las diapositivas */}
        <div className="grid grid-cols-3 gap-2 xl:grid-cols-4">
          {slides.map((sl, i) => {
            const custom = !!song.slideStyles?.[slideKey(sl.lines)];
            return (
              <button
                key={i}
                onClick={() => setSelected(i)}
                className={`overflow-hidden rounded-md text-left ring-2 ${
                  i === idx ? "ring-amber-500" : "ring-transparent hover:ring-slate-600"
                }`}
              >
                <div className="flex justify-between bg-slate-800 px-1.5 py-0.5 text-[10px]">
                  <span className="truncate">{sl.label || `Diapositiva ${i + 1}`}</span>
                  <span className="text-amber-400">{custom ? "✎" : ""}</span>
                </div>
                <SlideView
                  state={{ ...live, slide: sl, blank: false, hideText: false }}
                  className="aspect-video w-full"
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Panel de edición */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-900 p-1 text-xs">
          {(
            [
              ["slide", "Esta diapositiva"],
              ["song", "Toda la canción"],
            ] as const
          ).map(([sc, label]) => (
            <button
              key={sc}
              onClick={() => setScope(sc)}
              className={`rounded-md py-1.5 ${scope === sc ? "bg-amber-500 font-semibold text-slate-950" : "text-slate-400 hover:text-white"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {scope === "slide" ? (
          <FormatPanel style={slideStyle} base={song.style} onChange={setSlideStyle} onWrap={wrap} />
        ) : (
          <FormatPanel style={song.style} onChange={(st) => editSong({ style: st })} onWrap={wrap} />
        )}
        <p className="text-[11px] leading-snug text-slate-500">
          {scope === "slide"
            ? "Los cambios aplican solo a la diapositiva elegida, encima del formato de la canción."
            : "Los cambios aplican a todas las diapositivas (las que tienen formato propio lo conservan)."}
          {customCount > 0 && ` Diapositivas con formato propio: ${customCount}.`}
        </p>
      </div>
    </div>
  );
}
