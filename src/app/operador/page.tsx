"use client";
// Vista de operador: biblioteca de canciones, editor y control en vivo.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import SlideView from "@/components/SlideView";
import ConnectionBadge from "@/components/ConnectionBadge";
import OutputsDialog from "@/components/OutputsDialog";
import BiblePanel from "@/components/BiblePanel";
import FormatPanel from "@/components/FormatPanel";
import { closeOutputs, openOutputs } from "@/lib/projector";
import { loadOutputs, type OutputConfig } from "@/lib/outputs";
import { ANIMATIONS, SPEEDS } from "@/lib/animations";
import { splitLyrics, type Slide } from "@/lib/slides";
import {
  DEFAULT_LIVE,
  loadSongs,
  newId,
  publishLive,
  useAnswerOutputs,
  saveSongs,
  type LiveState,
  type Song,
} from "@/lib/store";

const BACKGROUNDS = [
  { name: "Noche", css: "linear-gradient(135deg,#0f172a,#1e1b4b)" },
  { name: "Amanecer", css: "linear-gradient(135deg,#7c2d12,#db2777)" },
  { name: "Océano", css: "linear-gradient(135deg,#0c4a6e,#0f766e)" },
  { name: "Bosque", css: "linear-gradient(135deg,#14532d,#365314)" },
  { name: "Púrpura", css: "linear-gradient(135deg,#3b0764,#6d28d9)" },
  { name: "Negro", css: "#000" },
];

export default function Operador() {
  const [songs, setSongs] = useState<Song[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<"slides" | "edit">("slides");
  const [query, setQuery] = useState("");
  const [live, setLive] = useState<LiveState>(DEFAULT_LIVE);
  const liveRef = useRef(live);
  useEffect(() => {
    liveRef.current = live;
  }, [live]);
  const getLive = useCallback(() => liveRef.current, []);
  useAnswerOutputs(getLive);
  const [liveIndex, setLiveIndex] = useState<number | null>(null);

  // Cargar canciones guardadas en este navegador.
  useEffect(() => {
    const s = loadSongs();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSongs(s);
    setSelectedId(s[0]?.id ?? null);
  }, []);

  const song = songs.find((s) => s.id === selectedId) ?? null;
  const slides = useMemo(
    () =>
      song
        ? splitLyrics(song.lyrics, song.linesPerSlide).map((sl) => ({ ...sl, style: song.style }))
        : [],
    [song],
  );
  const lyricsRef = useRef<HTMLTextAreaElement>(null);

  // Envuelve el texto seleccionado con una marca (**, *, __).
  const wrapSelection = (mark: string) => {
    const ta = lyricsRef.current;
    if (!ta || !song) return;
    const { selectionStart: a, selectionEnd: b, value } = ta;
    if (a === b) return;
    const sel = value.slice(a, b);
    // Si ya tiene la marca, se la quita.
    const has = sel.startsWith(mark) && sel.endsWith(mark) && sel.length > mark.length * 2;
    const replaced = has
      ? sel.slice(mark.length, -mark.length)
      : sel
          .split("\n")
          .map((l) => (l.trim() ? mark + l + mark : l))
          .join("\n");
    editSong({ lyrics: value.slice(0, a) + replaced + value.slice(b) });
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(a, a + replaced.length);
    });
  };

  const update = (patch: Partial<LiveState>) => {
    setLive((prev) => {
      const next = { ...prev, ...patch };
      publishLive(next);
      return next;
    });
  };

  // Lo que está en vivo ahora: una canción o un capítulo de la Biblia.
  const [liveDeck, setLiveDeck] = useState<{
    slides: Slide[];
    title: string;
    key: string;
  } | null>(null);
  const [mode, setMode] = useState<"songs" | "bible">("songs");

  const goLiveDeck = useCallback(
    (deck: Slide[], index: number | null, title: string, key: string) => {
      const slide = index !== null ? (deck[index] ?? null) : null;
      setLiveIndex(slide ? index : null);
      setLiveDeck(slide ? { slides: deck, title, key } : null);
      setLive((prev) => {
        const next = {
          ...prev,
          slide,
          blank: false,
          next: slide && index !== null ? (deck[index + 1] ?? null) : null,
          songTitle: slide ? title : "",
        };
        publishLive(next);
        return next;
      });
    },
    [],
  );

  const goLive = useCallback(
    (slide: Slide | null, index: number | null) => {
      if (!slide || index === null) goLiveDeck([], null, "", "");
      else goLiveDeck(slides, index, song?.title ?? "", song?.id ?? "");
    },
    [goLiveDeck, slides, song],
  );

  const persist = (next: Song[]) => {
    setSongs(next);
    saveSongs(next);
  };

  const editSong = (patch: Partial<Song>) => {
    if (!song) return;
    persist(
      songs.map((s) =>
        s.id === song.id ? { ...s, ...patch, updatedAt: Date.now() } : s,
      ),
    );
  };

  const addSong = () => {
    const s: Song = {
      id: newId(),
      title: "Nueva canción",
      author: "",
      lyrics: "",
      linesPerSlide: 4,
      updatedAt: Date.now(),
    };
    persist([s, ...songs]);
    setSelectedId(s.id);
    setTab("edit");
  };

  const deleteSong = () => {
    if (!song) return;
    const next = songs.filter((s) => s.id !== song.id);
    persist(next);
    setSelectedId(next[0]?.id ?? null);
  };

  // Atajos de teclado: flechas / espacio = avanzar, B = pantalla negra.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") return;
      // Navega lo que está en vivo; si no hay nada, la canción abierta.
      const deck =
        liveDeck ??
        (mode === "songs" && song
          ? { slides, title: song.title, key: song.id }
          : null);
      const isNav = [
        "ArrowRight",
        "ArrowDown",
        " ",
        "PageDown",
        "ArrowLeft",
        "ArrowUp",
        "PageUp",
      ].includes(e.key);
      if (isNav && deck && deck.slides.length) {
        e.preventDefault();
        const fwd = ["ArrowRight", "ArrowDown", " ", "PageDown"].includes(
          e.key,
        );
        const i =
          liveIndex === null || !liveDeck
            ? 0
            : fwd
              ? Math.min(liveIndex + 1, deck.slides.length - 1)
              : Math.max(liveIndex - 1, 0);
        goLiveDeck(deck.slides, i, deck.title, deck.key);
      } else if (e.key.toLowerCase() === "b") {
        update({ blank: !live.blank });
      } else if (e.key === "Escape") {
        goLive(null, null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const [notice, setNotice] = useState<string | null>(null);
  const [outputs, setOutputs] = useState<OutputConfig[]>([]);
  const [showOutputs, setShowOutputs] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOutputs(loadOutputs());
  }, []);

  const openOutput = async () => {
    const r = await openOutputs(outputs.length ? outputs : loadOutputs());
    const parts: string[] = [];
    if (r.opened.length) parts.push(`Proyectando: ${r.opened.join(", ")}.`);
    if (r.missing.length)
      parts.push(
        `No encontré la pantalla de ${r.missing.join(", ")}; se abrió como ventana flotante.`,
      );
    if (r.blocked.length)
      parts.push(
        `El navegador bloqueó ${r.blocked.join(", ")}. Permite las ventanas emergentes para este sitio y vuelve a pulsar «Proyectar».`,
      );
    if (r.detect && !r.detect.ok)
      parts.push(
        r.detect.reason === "denied"
          ? "Para proyectar directo en el proyector, haz clic en el candado junto a la dirección y activa «Administración de ventanas»."
          : "Para proyectar directo en el proyector usa Chrome o Edge.",
      );
    else if (r.detect?.ok && r.detect.screens.length === 1)
      parts.push(
        "Solo veo una pantalla: conecta el proyector en modo «Extender».",
      );
    setNotice(parts.join(" ") || null);
  };

  const filtered = songs.filter((s) =>
    (s.title + " " + s.author).toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-slate-100">
      <header className="flex items-center justify-between border-b border-slate-800 px-4 py-2">
        <Link href="/" className="font-bold tracking-tight">
          <span className="text-amber-400">✦</span> Lumen Studio
        </Link>
        <nav className="ml-6 mr-auto flex gap-1 rounded-lg bg-slate-900 p-1 text-sm">
          {(
            [
              ["songs", "♪ Canciones"],
              ["bible", "📖 Biblia"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`rounded-md px-3 py-1 ${mode === m ? "bg-slate-700 font-semibold" : "text-slate-400 hover:text-white"}`}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-2 text-sm">
          <ConnectionBadge />
          <span className="hidden text-slate-400 md:inline">
            ← → avanzar · B pantalla negra · Esc limpiar
          </span>
          <button
            onClick={() => setShowOutputs(true)}
            className="rounded-md border border-slate-700 px-3 py-1.5 hover:bg-slate-800"
          >
            ⚙ Configurar salidas
          </button>
          <button
            onClick={() => {
              closeOutputs();
              setNotice(null);
            }}
            className="rounded-md border border-slate-700 px-3 py-1.5 hover:bg-slate-800"
          >
            Detener
          </button>
          <button
            onClick={openOutput}
            className="rounded-md bg-amber-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-amber-400"
          >
            ▶ Proyectar
          </button>
        </div>
      </header>

      {showOutputs && (
        <OutputsDialog
          outputs={outputs}
          onChange={setOutputs}
          onClose={() => setShowOutputs(false)}
        />
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-200">
          <span>{notice}</span>
          <button
            onClick={() => setNotice(null)}
            className="text-amber-300 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[240px_1fr_340px]">
        {mode === "bible" ? (
          <BiblePanel
            onGoLive={goLiveDeck}
            liveKey={liveDeck?.key ?? null}
            liveIndex={liveIndex}
          />
        ) : (
          <>
            {/* Biblioteca */}
            <aside className="flex min-h-0 flex-col border-r border-slate-800">
              <div className="space-y-2 p-3">
                <button
                  onClick={addSong}
                  className="w-full rounded-md border border-slate-700 py-1.5 text-sm hover:bg-slate-800"
                >
                  + Nueva canción
                </button>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar…"
                  className="w-full rounded-md bg-slate-900 px-2 py-1.5 text-sm outline-none ring-1 ring-slate-800 focus:ring-amber-500"
                />
              </div>
              <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                {filtered.map((s) => (
                  <li key={s.id}>
                    <button
                      onClick={() => setSelectedId(s.id)}
                      className={`w-full rounded-md px-2 py-2 text-left text-sm ${
                        s.id === selectedId
                          ? "bg-slate-800"
                          : "hover:bg-slate-900"
                      }`}
                    >
                      <div className="truncate font-medium">
                        {s.title || "Sin título"}
                      </div>
                      <div className="truncate text-xs text-slate-400">
                        {s.author}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </aside>

            {/* Centro: diapositivas o editor */}
            <main className="flex min-h-0 flex-col">
              {song ? (
                <>
                  <div className="flex items-center gap-1 border-b border-slate-800 px-3 pt-2">
                    {(["slides", "edit"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setTab(t)}
                        className={`rounded-t-md px-3 py-1.5 text-sm ${
                          tab === t
                            ? "bg-slate-800"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {t === "slides"
                          ? `Diapositivas (${slides.length})`
                          : "Editar letra"}
                      </button>
                    ))}
                  </div>

                  {tab === "slides" ? (
                    <div className="min-h-0 flex-1 overflow-y-auto p-3">
                      <h2 className="mb-3 text-lg font-semibold">
                        {song.title}
                      </h2>
                      {slides.length === 0 && (
                        <p className="text-slate-400">
                          Esta canción no tiene letra. Ve a «Editar letra» y
                          pégala.
                        </p>
                      )}
                      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                        {slides.map((sl, i) => (
                          <button
                            key={i}
                            onClick={() => goLive(sl, i)}
                            className={`overflow-hidden rounded-lg text-left ring-2 transition ${
                              liveIndex === i &&
                              live.slide &&
                              liveDeck?.key === song.id
                                ? "ring-red-500"
                                : "ring-transparent hover:ring-slate-600"
                            }`}
                          >
                            <div className="flex justify-between bg-slate-800 px-2 py-1 text-xs">
                              <span>{sl.label || `Diapositiva ${i + 1}`}</span>
                              <span className="text-slate-400">{i + 1}</span>
                            </div>
                            <SlideView
                              state={{
                                ...live,
                                slide: sl,
                                blank: false,
                                hideText: false,
                              }}
                              className="aspect-video w-full"
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-sm">
                          Título
                          <input
                            value={song.title}
                            onChange={(e) =>
                              editSong({ title: e.target.value })
                            }
                            className="mt-1 w-full rounded-md bg-slate-900 px-2 py-1.5 outline-none ring-1 ring-slate-800 focus:ring-amber-500"
                          />
                        </label>
                        <label className="text-sm">
                          Autor
                          <input
                            value={song.author}
                            onChange={(e) =>
                              editSong({ author: e.target.value })
                            }
                            className="mt-1 w-full rounded-md bg-slate-900 px-2 py-1.5 outline-none ring-1 ring-slate-800 focus:ring-amber-500"
                          />
                        </label>
                      </div>
                      <label className="flex items-center gap-2 text-sm">
                        Líneas por diapositiva:
                        <select
                          value={song.linesPerSlide}
                          onChange={(e) =>
                            editSong({ linesPerSlide: Number(e.target.value) })
                          }
                          className="rounded-md bg-slate-900 px-2 py-1 ring-1 ring-slate-800"
                        >
                          {[1, 2, 3, 4, 5, 6].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                      <div className="grid flex-1 gap-3 lg:grid-cols-[1fr_260px]">
                      <label className="flex min-h-[300px] flex-1 flex-col text-sm">
                        Letra (pega aquí; deja una línea en blanco entre
                        estrofas; puedes escribir «Coro», «Verso 1», etc. como
                        encabezado)
                        <textarea
                          ref={lyricsRef}
                          value={song.lyrics}
                          onChange={(e) => editSong({ lyrics: e.target.value })}
                          placeholder={
                            "Verso 1\nPrimera línea\nSegunda línea\n\nCoro\n..."
                          }
                          className="mt-1 flex-1 resize-none rounded-md bg-slate-900 p-3 font-mono text-sm outline-none ring-1 ring-slate-800 focus:ring-amber-500"
                        />
                      </label>
                        <div className="space-y-3">
                          <div>
                            <div className="mb-1 text-xs text-slate-400">Vista previa</div>
                            <SlideView
                              state={{ ...live, slide: slides[0] ?? null, blank: false, hideText: false }}
                              className="aspect-video w-full rounded-md ring-1 ring-slate-700"
                            />
                          </div>
                          <FormatPanel
                            style={song.style}
                            onChange={(st) => editSong({ style: st })}
                            onWrap={wrapSelection}
                          />
                        </div>
                      </div>
                      <div className="flex justify-between">
                        <button
                          onClick={() => setTab("slides")}
                          className="rounded-md bg-amber-500 px-3 py-1.5 text-sm font-semibold text-slate-950"
                        >
                          Ver diapositivas
                        </button>
                        <button
                          onClick={deleteSong}
                          className="rounded-md px-3 py-1.5 text-sm text-red-400 hover:bg-red-950"
                        >
                          Eliminar canción
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="m-auto text-slate-400">
                  Crea una canción para empezar.
                </div>
              )}
            </main>
          </>
        )}

        {/* En vivo */}
        <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-l border-slate-800 p-3">
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-red-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />{" "}
              En vivo
            </div>
            <SlideView
              state={live}
              className="aspect-video w-full rounded-lg ring-1 ring-slate-700"
              animate
            />
          </div>
          <div className="grid grid-cols-3 gap-2 text-sm">
            <button
              onClick={() => update({ blank: !live.blank })}
              className={`rounded-md py-2 ${live.blank ? "bg-red-600" : "bg-slate-800 hover:bg-slate-700"}`}
            >
              Negro
            </button>
            <button
              onClick={() => update({ hideText: !live.hideText })}
              className={`rounded-md py-2 ${live.hideText ? "bg-amber-600" : "bg-slate-800 hover:bg-slate-700"}`}
            >
              Sin texto
            </button>
            <button
              onClick={() => goLive(null, null)}
              className="rounded-md bg-slate-800 py-2 hover:bg-slate-700"
            >
              Limpiar
            </button>
          </div>
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Fondo
            </div>
            <div className="grid grid-cols-3 gap-2">
              {BACKGROUNDS.map((b) => (
                <button
                  key={b.name}
                  onClick={() => update({ background: b.css, blank: false })}
                  title={b.name}
                  className={`aspect-video rounded-md text-[10px] ring-2 ${
                    live.background === b.css
                      ? "ring-amber-400"
                      : "ring-transparent"
                  }`}
                  style={{ background: b.css }}
                >
                  {b.name}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Animación
              </span>
              <select
                value={live.animSpeed}
                onChange={(e) => update({ animSpeed: Number(e.target.value) })}
                className="rounded-md bg-slate-900 px-2 py-0.5 text-xs ring-1 ring-slate-700"
                title="Velocidad"
              >
                {SPEEDS.map((sp) => (
                  <option key={sp.value} value={sp.value}>
                    {sp.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {ANIMATIONS.map((a) => (
                <button
                  key={a.id}
                  onClick={() => update({ animation: a.id })}
                  className={`rounded-md px-2 py-1.5 text-xs ${
                    live.animation === a.id
                      ? "bg-amber-500 font-semibold text-slate-950"
                      : "bg-slate-800 hover:bg-slate-700"
                  }`}
                >
                  {a.name}
                </button>
              ))}
            </div>
          </div>
          <label className="text-sm">
            Tamaño del texto: {Math.round(live.fontScale * 100)}%
            <input
              type="range"
              min={0.6}
              max={1.4}
              step={0.05}
              value={live.fontScale}
              onChange={(e) => update({ fontScale: Number(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </label>
          <p className="text-xs leading-relaxed text-slate-500">
            Consejo: conecta el proyector en modo «Extender» y pulsa
            «Proyectar». La primera vez, Chrome o Edge te pedirán permiso para
            usar tus pantallas: acéptalo y la letra saldrá directo en el
            proyector.
          </p>
        </aside>
      </div>
    </div>
  );
}
