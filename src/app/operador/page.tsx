"use client";
// Vista de operador: biblioteca de canciones, editor y control en vivo.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import SlideView from "@/components/SlideView";
import ConnectionBadge from "@/components/ConnectionBadge";
import OutputsDialog from "@/components/OutputsDialog";
import BiblePanel from "@/components/BiblePanel";
import SongEditor from "@/components/SongEditor";
import ResourcesPanel from "@/components/ResourcesPanel";
import YouTubePanel from "@/components/YouTubePanel";
import { fmtTime, useMediaStatus } from "@/lib/mediaStatus";
import { BG_SPEEDS, BG_TRANSITIONS, type BgTransition } from "@/lib/bgTransitions";
import { setLiveMediaFile, useLiveMediaUrl } from "@/lib/media";
import { closeOutputs, openOutputs } from "@/lib/projector";
import { loadOutputs, type OutputConfig } from "@/lib/outputs";
import { ANIMATIONS, SPEEDS } from "@/lib/animations";
import type { Slide } from "@/lib/slides";
import { BACKGROUNDS, SOLIDS, songSlides } from "@/lib/backgrounds";
import AccountButton from "@/components/AccountButton";
import { cloudConfigured, hasStoredSession, useOffline, useSession } from "@/lib/supabase";
import LoginRequired from "@/components/LoginRequired";
import { useCloudSync } from "@/lib/sync";
import { useRemoteHost, type RemoteCommand } from "@/lib/remote";
import {
  DEFAULT_LIVE,
  loadSongs,
  newId,
  publishLive,
  useAnswerOutputs,
  saveSongs,
  SONGS_EVENT,
  type LiveState,
  type Song,
} from "@/lib/store";

export default function Operador() {
  const session = useSession();
  const offline = useOffline();
  // ¿Hay una sesión guardada en este equipo? (se lee al abrir, no en el servidor)
  const [stored, setStored] = useState<boolean | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStored(hasStoredSession());
  }, []);
  // Con cuentas activadas, el operador pide iniciar sesión. Si ya hay una
  // sesión guardada, abre de inmediato (sin esperar a la nube), así funciona
  // aunque se caiga el internet del templo.
  if (cloudConfigured()) {
    if (session === null && !(offline && stored)) return <LoginRequired next="/operador" />;
    if (session === undefined && !stored) return <div className="h-screen bg-noche-950" />;
  }
  return <OperadorApp />;
}

function OperadorApp() {
  const session = useSession();
  const userId = session?.user.id ?? null;
  useCloudSync(userId);
  const [songs, setSongs] = useState<Song[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<"slides" | "quick" | "edit">("slides");
  const [query, setQuery] = useState("");
  const [live, setLive] = useState<LiveState>(DEFAULT_LIVE);
  const liveRef = useRef(live);
  useEffect(() => {
    liveRef.current = live;
  }, [live]);
  const getLive = useCallback(() => liveRef.current, []);
  const liveMediaUrl = useLiveMediaUrl(live.media?.id);
  const mediaStatus = useMediaStatus(
    !!live.media && live.media.kind !== "image",
  );
  const [seekDrag, setSeekDrag] = useState<number | null>(null);
  const commitSeek = () => {
    if (seekDrag == null) return;
    update({ videoSeek: { t: seekDrag, n: (live.videoSeek?.n ?? 0) + 1 } });
    setSeekDrag(null);
  };
  const [bgTab, setBgTab] = useState<
    "gradient" | "solid" | "personal" | "youtube"
  >("gradient");
  const [trayOpen, setTrayOpen] = useState(true);
  // Elegir un fondo de color quita un recurso personal usado como fondo.
  const setBackground = (css: string) =>
    update({
      background: css,
      blank: false,
      ...(live.media?.mode === "background" ? { media: null } : {}),
    });
  useAnswerOutputs(getLive);
  const [liveIndex, setLiveIndex] = useState<number | null>(null);

  // Cargar canciones guardadas en este navegador.
  useEffect(() => {
    const s = loadSongs();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSongs(s);
    setSelectedId(s[0]?.id ?? null);
    // Cuando llegan cambios de la nube (otro aparato editó), recargar.
    const onSync = () => {
      const fresh = loadSongs();
      setSongs(fresh);
      setSelectedId((id) => (fresh.some((x) => x.id === id) ? id : (fresh[0]?.id ?? null)));
    };
    window.addEventListener(SONGS_EVENT, onSync);
    return () => window.removeEventListener(SONGS_EVENT, onSync);
  }, []);

  const song = songs.find((s) => s.id === selectedId) ?? null;
  const slides = useMemo(() => (song ? songSlides(song) : []), [song]);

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
  const [mode, setMode] = useState<"songs" | "bible" | "resources">("songs");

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
          // Al proyectar letra, un recurso a pantalla completa se quita (el fondo se queda).
          media: slide && prev.media?.mode === "slide" ? null : prev.media,
          next: slide && index !== null ? (deck[index + 1] ?? null) : null,
          songTitle: slide ? title : "",
        };
        publishLive(next);
        return next;
      });
    },
    [setLiveIndex, setLiveDeck, setLive],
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
    setTab("quick");
  };

  const deleteSong = () => {
    if (!song) return;
    const next = songs.filter((s) => s.id !== song.id);
    persist(next);
    setSelectedId(next[0]?.id ?? null);
  };

  // Avanzar o retroceder: lo que está en vivo; si no hay nada, la canción abierta.
  const step = (fwd: boolean) => {
    const deck =
      liveDeck ??
      (mode === "songs" && song
        ? { slides, title: song.title, key: song.id }
        : null);
    if (!deck || !deck.slides.length) return;
    const i =
      liveIndex === null || !liveDeck
        ? 0
        : fwd
          ? Math.min(liveIndex + 1, deck.slides.length - 1)
          : Math.max(liveIndex - 1, 0);
    goLiveDeck(deck.slides, i, deck.title, deck.key);
  };

  // Órdenes que llegan del iPad o celular (control remoto).
  const onRemote = (c: RemoteCommand) => {
    switch (c.t) {
      case "next":
        return step(true);
      case "prev":
        return step(false);
      case "goto":
        if (liveDeck && liveDeck.slides[c.i])
          goLiveDeck(liveDeck.slides, c.i, liveDeck.title, liveDeck.key);
        return;
      case "song": {
        const s = loadSongs().find((x) => x.id === c.id);
        if (!s) return;
        const deck = songSlides(s);
        if (deck[c.i]) goLiveDeck(deck, c.i, s.title, s.id);
        if (mode === "songs") setSelectedId(s.id);
        return;
      }
      case "blank":
        return update({ blank: !liveRef.current.blank });
      case "hideText":
        return update({ hideText: !liveRef.current.hideText });
      case "clear":
        return goLive(null, null);
      case "bg":
        return setBackground(c.css);
      case "mediaOff":
        return update({ media: null });
      case "video":
        return update({ videoPaused: c.paused });
      case "fontScale":
        return update({ fontScale: Math.min(1.4, Math.max(0.6, c.v)) });
    }
  };
  const { remotes } = useRemoteHost(
    userId,
    {
      live,
      deck: liveDeck,
      index: liveIndex,
    },
    onRemote,
  );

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
        step(["ArrowRight", "ArrowDown", " ", "PageDown"].includes(e.key));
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
    <div className="flex h-screen flex-col bg-noche-950 text-noche-100">
      <header className="flex items-center justify-between border-b border-noche-800 px-4 py-2">
        <Link href="/" aria-label="Lumen Studio, ir al inicio">
          <Logo size={24} />
        </Link>
        <nav className="ml-6 mr-auto flex gap-1 rounded-lg bg-noche-900 p-1 text-sm">
          {(
            [
              // Cada sección tiene su color del vitral.
              ["songs", "Canciones", "bg-vitral-500"],
              ["bible", "Biblia", "bg-oro"],
              ["resources", "Recursos", "bg-magenta"],
            ] as const
          ).map(([m, label, dot]) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex items-center gap-2 rounded-md px-3 py-1 ${mode === m ? "bg-noche-700 font-semibold text-white" : "text-noche-400 hover:text-white"}`}
            >
              <span className={`h-2 w-2 rotate-45 rounded-[1px] ${dot}`} aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
        <div className="flex items-center gap-2 text-sm">
          <ConnectionBadge />
          <AccountButton remotes={remotes} />
          <span className="hidden text-noche-400 md:inline">
            ← → avanzar · B pantalla negra · Esc limpiar
          </span>
          <button
            onClick={() => setShowOutputs(true)}
            className="rounded-md border border-noche-700 px-3 py-1.5 hover:bg-noche-800"
          >
            ⚙ Configurar salidas
          </button>
          <button
            onClick={() => {
              closeOutputs();
              setNotice(null);
            }}
            className="rounded-md border border-noche-700 px-3 py-1.5 hover:bg-noche-800"
          >
            Detener
          </button>
          <button
            onClick={openOutput}
            className="rounded-md bg-vitral-500 px-3 py-1.5 font-semibold text-noche-950 hover:bg-vitral-400"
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
        <div className="flex items-center justify-between gap-3 border-b border-vitral-500/30 bg-vitral-500/10 px-4 py-2 text-sm text-vitral-200">
          <span>{notice}</span>
          <button
            onClick={() => setNotice(null)}
            className="text-vitral-300 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[240px_1fr_340px]">
        {mode === "resources" ? (
          <ResourcesPanel
            liveMedia={live.media}
            onLive={(media) =>
              update({
                media,
                blank: false,
                videoPaused: false,
                videoRestart: Date.now(),
              })
            }
          />
        ) : mode === "bible" ? (
          <BiblePanel
            onGoLive={goLiveDeck}
            liveKey={liveDeck?.key ?? null}
            liveIndex={liveIndex}
          />
        ) : (
          <>
            {/* Biblioteca */}
            <aside className="flex min-h-0 flex-col border-r border-noche-800">
              <div className="space-y-2 p-3">
                <button
                  onClick={addSong}
                  className="w-full rounded-md border border-noche-700 py-1.5 text-sm hover:bg-noche-800"
                >
                  + Nueva canción
                </button>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar…"
                  className="w-full rounded-md bg-noche-900 px-2 py-1.5 text-sm outline-none ring-1 ring-noche-800 focus:ring-vitral-500"
                />
              </div>
              <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                {filtered.map((s) => (
                  <li key={s.id}>
                    <button
                      onClick={() => setSelectedId(s.id)}
                      className={`w-full rounded-md px-2 py-2 text-left text-sm ${
                        s.id === selectedId
                          ? "bg-noche-800"
                          : "hover:bg-noche-900"
                      }`}
                    >
                      <div className="truncate font-medium">
                        {s.title || "Sin título"}
                      </div>
                      <div className="truncate text-xs text-noche-400">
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
                  <div className="flex items-center gap-1 border-b border-noche-800 px-3 pt-2">
                    {(["slides", "quick", "edit"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setTab(t)}
                        className={`rounded-t-md px-3 py-1.5 text-sm ${
                          tab === t
                            ? "bg-noche-800"
                            : "text-noche-400 hover:text-noche-200"
                        }`}
                      >
                        {t === "slides"
                          ? `Diapositivas (${slides.length})`
                          : t === "quick"
                            ? "Letra rápida"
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
                        <p className="text-noche-400">
                          Esta canción no tiene letra. Ve a «Letra rápida» y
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
                                : "ring-transparent hover:ring-noche-600"
                            }`}
                          >
                            <div className="flex justify-between bg-noche-800 px-2 py-1 text-xs">
                              <span>{sl.label || `Diapositiva ${i + 1}`}</span>
                              <span className="text-noche-400">{i + 1}</span>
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
                  ) : tab === "edit" ? (
                    <SongEditor
                      song={song}
                      slides={slides}
                      live={live}
                      editSong={editSong}
                    />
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
                            className="mt-1 w-full rounded-md bg-noche-900 px-2 py-1.5 outline-none ring-1 ring-noche-800 focus:ring-vitral-500"
                          />
                        </label>
                        <label className="text-sm">
                          Autor
                          <input
                            value={song.author}
                            onChange={(e) =>
                              editSong({ author: e.target.value })
                            }
                            className="mt-1 w-full rounded-md bg-noche-900 px-2 py-1.5 outline-none ring-1 ring-noche-800 focus:ring-vitral-500"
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
                          className="rounded-md bg-noche-900 px-2 py-1 ring-1 ring-noche-800"
                        >
                          {[1, 2, 3, 4, 5, 6].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                      <label className="flex min-h-[300px] flex-1 flex-col text-sm">
                        Letra (pega aquí; deja una línea en blanco entre
                        estrofas; puedes escribir «Coro», «Verso 1», etc. como
                        encabezado)
                        <textarea
                          value={song.lyrics}
                          onChange={(e) => editSong({ lyrics: e.target.value })}
                          placeholder={
                            "Verso 1\nPrimera línea\nSegunda línea\n\nCoro\n..."
                          }
                          className="mt-1 flex-1 resize-none rounded-md bg-noche-900 p-3 font-mono text-sm outline-none ring-1 ring-noche-800 focus:ring-vitral-500"
                        />
                      </label>
                      <div className="flex justify-between">
                        <button
                          onClick={() => setTab("slides")}
                          className="rounded-md bg-vitral-500 px-3 py-1.5 text-sm font-semibold text-noche-950"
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
                <div className="m-auto text-noche-400">
                  Crea una canción para empezar.
                </div>
              )}
            </main>
          </>
        )}

        {/* En vivo */}
        <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto border-l border-noche-800 p-3">
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-red-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />{" "}
              En vivo
            </div>
            <SlideView
              state={live}
              className="aspect-video w-full rounded-lg ring-1 ring-noche-700"
              animate
              mediaUrl={liveMediaUrl}
              preview
            />
          </div>
          <div className="grid grid-cols-3 gap-2 text-sm">
            <button
              onClick={() => update({ blank: !live.blank })}
              className={`rounded-md py-2 ${live.blank ? "bg-red-600" : "bg-noche-800 hover:bg-noche-700"}`}
            >
              Negro
            </button>
            <button
              onClick={() => update({ hideText: !live.hideText })}
              className={`rounded-md py-2 ${live.hideText ? "bg-vitral-600" : "bg-noche-800 hover:bg-noche-700"}`}
            >
              Sin texto
            </button>
            <button
              onClick={() => goLive(null, null)}
              className="rounded-md bg-noche-800 py-2 hover:bg-noche-700"
            >
              Limpiar
            </button>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-noche-400">
                Animación
              </span>
              <select
                value={live.animSpeed}
                onChange={(e) => update({ animSpeed: Number(e.target.value) })}
                className="rounded-md bg-noche-900 px-2 py-0.5 text-xs ring-1 ring-noche-700"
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
                      ? "bg-vitral-500 font-semibold text-noche-950"
                      : "bg-noche-800 hover:bg-noche-700"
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
              className="w-full accent-vitral-500"
            />
          </label>
          <p className="text-xs leading-relaxed text-noche-500">
            Consejo: conecta el proyector en modo «Extender» y pulsa
            «Proyectar». La primera vez, Chrome o Edge te pedirán permiso para
            usar tus pantallas: acéptalo y la letra saldrá directo en el
            proyector.
          </p>
        </aside>
      </div>

      {/* Barra de fondos (abajo) */}
      <section className="shrink-0 border-t border-noche-800 bg-noche-950">
        <div className="flex items-center gap-3 px-3 py-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-noche-400">
            Fondos
          </span>
          <div className="flex gap-0.5 rounded-md bg-noche-900 p-0.5 text-xs">
            {(
              [
                ["gradient", "Degradados"],
                ["solid", "Sólidos"],
                ["personal", "Recursos personales"],
                ["youtube", "YouTube"],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                onClick={() => {
                  setBgTab(t);
                  setTrayOpen(true);
                }}
                className={`rounded px-2.5 py-1 ${bgTab === t && trayOpen ? "bg-noche-700 text-white" : "text-noche-400 hover:text-white"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="ml-auto flex items-center gap-1.5 text-xs text-noche-400">
            Entrada
            <select
              value={live.bgTransition ?? "fade"}
              onChange={(e) => update({ bgTransition: e.target.value as BgTransition })}
              className="rounded bg-noche-900 px-1.5 py-1 text-noche-200 ring-1 ring-noche-700"
              title="Efecto con el que entra cada fondo nuevo en el proyector"
            >
              {BG_TRANSITIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              value={live.bgSpeed ?? 1}
              onChange={(e) => update({ bgSpeed: Number(e.target.value) })}
              disabled={live.bgTransition === "cut"}
              className="rounded bg-noche-900 px-1.5 py-1 text-noche-200 ring-1 ring-noche-700 disabled:opacity-40"
              title="Duración del efecto"
            >
              {BG_SPEEDS.map((v) => (
                <option key={v} value={v}>
                  {v} s
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={() => setTrayOpen(!trayOpen)}
            className="rounded px-2 py-1 text-xs text-noche-400 hover:bg-noche-800 hover:text-white"
            title={trayOpen ? "Ocultar barra" : "Mostrar barra"}
          >
            {trayOpen ? "▾ Ocultar" : "▴ Mostrar"}
          </button>
        </div>
        <div
          className={`${trayOpen ? "flex" : "hidden"} h-[170px] gap-3 px-3 pb-3`}
        >
          <div className={bgTab === "youtube" ? "hidden" : "min-w-0 flex-1"}>
            {bgTab === "gradient" && (
              <div className="flex h-full gap-2 overflow-x-auto pb-1">
                {BACKGROUNDS.map((b) => (
                  <button
                    key={b.name}
                    onClick={() => setBackground(b.css)}
                    title={b.name}
                    className={`aspect-video w-40 shrink-0 self-start rounded-md text-xs ring-2 ${
                      live.background === b.css
                        ? "ring-vitral-400"
                        : "ring-transparent"
                    }`}
                    style={{ background: b.css }}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            )}
            {bgTab === "solid" && (
              <div className="flex h-full items-start gap-4">
                <div className="grid grid-cols-6 gap-2">
                  {SOLIDS.map((c) => (
                    <button
                      key={c}
                      onClick={() => setBackground(c)}
                      title={c}
                      className={`h-12 w-12 rounded-md ring-2 ${live.background === c ? "ring-vitral-400" : "ring-noche-700"}`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs text-noche-400">
                  Otro color:
                  <input
                    type="color"
                    value={
                      /^#[0-9a-f]{6}$/i.test(live.background)
                        ? live.background
                        : "#1e293b"
                    }
                    onChange={(e) => setBackground(e.target.value)}
                    className="h-8 w-14 cursor-pointer rounded bg-transparent"
                  />
                  <span className="font-mono">
                    {/^#/.test(live.background) ? live.background : ""}
                  </span>
                </label>
              </div>
            )}
            {/* Se mantiene montado (solo se oculta) para no releer la carpeta. */}
            <div className={bgTab === "personal" ? "h-full" : "hidden"}>
              <ResourcesPanel
                compact
                liveMedia={live.media}
                onLive={(media) =>
                  update({
                    media,
                    blank: false,
                    videoPaused: false,
                    videoRestart: Date.now(),
                  })
                }
              />
            </div>
          </div>
          {bgTab === "youtube" && (
            <div className="min-w-0 flex-1">
              <YouTubePanel
                liveMedia={live.media}
                onLive={(media) => {
                  void setLiveMediaFile(null);
                  update({
                    media,
                    blank: false,
                    videoPaused: true,
                    videoRestart: 0,
                    videoSeek: null,
                  });
                }}
              />
            </div>
          )}
          {live.media && (
            <div className="flex w-72 shrink-0 flex-col gap-1.5 overflow-y-auto rounded-lg bg-noche-900 p-2.5 ring-1 ring-noche-800">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">
                  {live.media.kind === "youtube"
                    ? "▶️"
                    : live.media.kind === "video"
                      ? "🎬"
                      : "🖼"}{" "}
                  {live.media.name}
                  <span className="ml-1 text-xs text-noche-500">
                    (
                    {live.media.mode === "slide"
                      ? "pantalla completa"
                      : "fondo"}
                    )
                  </span>
                </span>
                <button
                  onClick={() => {
                    update({ media: null });
                    void setLiveMediaFile(null);
                  }}
                  className="shrink-0 rounded px-2 py-1 text-xs text-red-400 hover:bg-red-950"
                >
                  Quitar
                </button>
              </div>
              {live.media.kind !== "image" && (
                <>
                  <div className="grid grid-cols-4 gap-1.5 text-xs">
                    <button
                      onClick={() => update({ videoPaused: !live.videoPaused })}
                      className="rounded-md bg-noche-800 py-1.5 hover:bg-noche-700"
                    >
                      {live.videoPaused ? "▶ Play" : "⏸ Pausa"}
                    </button>
                    <button
                      onClick={() =>
                        update({ videoRestart: Date.now(), videoPaused: false })
                      }
                      className="rounded-md bg-noche-800 py-1.5 hover:bg-noche-700"
                    >
                      ⏮ Inicio
                    </button>
                    <button
                      onClick={() => update({ videoMuted: !live.videoMuted })}
                      className={`rounded-md py-1.5 ${live.videoMuted ? "bg-red-600" : "bg-noche-800 hover:bg-noche-700"}`}
                    >
                      {live.videoMuted ? "🔇 Mudo" : "🔊 Sonido"}
                    </button>
                    <button
                      onClick={() => update({ videoLoop: !live.videoLoop })}
                      className={`rounded-md py-1.5 ${live.videoLoop ? "bg-vitral-600" : "bg-noche-800 hover:bg-noche-700"}`}
                    >
                      🔁 Repetir
                    </button>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] tabular-nums text-noche-400">
                    <span>{fmtTime(seekDrag ?? mediaStatus?.time ?? 0)}</span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, Math.floor(mediaStatus?.duration ?? 0))}
                      step={1}
                      disabled={!mediaStatus?.duration}
                      value={Math.floor(
                        seekDrag ??
                          Math.min(mediaStatus?.time ?? 0, mediaStatus?.duration ?? 0),
                      )}
                      // Mientras arrastras solo se mueve aquí; al soltar, salta el video.
                      onChange={(e) => setSeekDrag(Number(e.target.value))}
                      onPointerUp={commitSeek}
                      onKeyUp={commitSeek}
                      onTouchEnd={commitSeek}
                      onBlur={() => setSeekDrag(null)}
                      className="flex-1 accent-red-500 disabled:opacity-40"
                      title="Adelantar o retroceder"
                    />
                    <span>{fmtTime(mediaStatus?.duration ?? 0)}</span>
                  </div>
                  {!mediaStatus && (
                    <p className="rounded bg-noche-800 px-2 py-1 text-[11px] leading-snug text-noche-300">
                      Esperando respuesta del proyector… Si no cambia, cierra la
                      ventana del proyector y vuelve a abrirla.
                    </p>
                  )}
                  {mediaStatus && !mediaStatus.sound && (
                    <p className="rounded bg-noche-800 px-2 py-1 text-[11px] leading-snug text-noche-300">
                      Esta salida no tiene el sonido asignado. Revisa
                      «Configurar salidas»: suena la primera salida de
                      congregación activa.
                    </p>
                  )}
                  {mediaStatus?.needsClick && (
                    <p className="rounded bg-vitral-500/15 px-2 py-1 text-[11px] leading-snug text-vitral-200">
                      🔇 El navegador bloqueó el sonido: haz un clic en la
                      ventana del proyector para activarlo.
                    </p>
                  )}
                  <label className="flex items-center gap-2 text-xs text-noche-400">
                    Volumen
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={live.videoVolume ?? 100}
                      onChange={(e) =>
                        update({ videoVolume: Number(e.target.value) })
                      }
                      className="flex-1 accent-vitral-500"
                    />
                    <span className="w-8 text-right tabular-nums">
                      {live.videoVolume ?? 100}
                    </span>
                  </label>
                </>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
