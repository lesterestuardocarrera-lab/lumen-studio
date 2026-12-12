"use client";
// Control remoto: maneja la proyección de la PC desde el iPad o el celular.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import SlideView from "@/components/SlideView";
import { BACKGROUNDS, SOLIDS, songSlides } from "@/lib/backgrounds";
import { useRemoteControl, type RemoteCommand } from "@/lib/remote";
import { loadSongs, SONGS_EVENT, type Song } from "@/lib/store";
import { cloudConfigured, useSession } from "@/lib/supabase";
import { useCloudSync } from "@/lib/sync";

export default function Control() {
  const session = useSession();
  const userId = session?.user.id ?? null;
  useCloudSync(userId);
  const { hosts, connected, send } = useRemoteControl(userId);
  const [chosen, setChosen] = useState<string | null>(null);
  const [tab, setTab] = useState<"live" | "songs" | "bg">("live");
  const [songs, setSongs] = useState<Song[]>([]);
  const [openSong, setOpenSong] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSongs(loadSongs());
    const onSync = () => setSongs(loadSongs());
    window.addEventListener(SONGS_EVENT, onSync);
    return () => window.removeEventListener(SONGS_EVENT, onSync);
  }, []);

  // La PC elegida; si no, la que tuvo actividad más reciente.
  const list = Object.values(hosts).sort((a, b) => b.activeAt - a.activeAt);
  const host = (chosen && hosts[chosen]) || list[0] || null;
  const cmd = (c: RemoteCommand) => {
    if (!host) return;
    navigator.vibrate?.(15);
    send(host.hostId, c);
  };

  const song = songs.find((s) => s.id === openSong) ?? null;
  const songDeck = useMemo(() => (song ? songSlides(song) : []), [song]);
  const filtered = songs.filter((s) =>
    (s.title + " " + s.author).toLowerCase().includes(query.toLowerCase()),
  );

  if (!cloudConfigured())
    return <Centered>El control remoto todavía no está activado en este sitio.</Centered>;
  if (session === undefined) return <Centered>Cargando…</Centered>;
  if (!session)
    return (
      <Centered>
        <p className="mb-5">Entra con la misma cuenta que usas en la PC de cabina.</p>
        <Link
          href="/cuenta?next=/control"
          className="inline-block rounded-lg bg-vitral-500 px-6 py-3 font-semibold text-noche-950"
        >
          Iniciar sesión
        </Link>
      </Centered>
    );

  const live = host?.live;
  const media = live?.media;
  const isVideo = media && media.kind !== "image";

  return (
    <div className="flex min-h-[100dvh] flex-col bg-noche-950 text-noche-100 [padding-bottom:env(safe-area-inset-bottom)]">
      <header className="flex items-center gap-3 border-b border-noche-800 px-4 py-3">
        <Link href="/cuenta" aria-label="Mi cuenta">
          <Logo size={22} />
        </Link>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <span
            className={`h-2.5 w-2.5 rounded-full ${host ? "bg-vitral-400" : connected ? "animate-pulse bg-oro" : "bg-red-500"}`}
          />
          {list.length > 1 ? (
            <select
              value={host?.hostId ?? ""}
              onChange={(e) => setChosen(e.target.value)}
              className="rounded bg-noche-900 px-2 py-1 ring-1 ring-noche-700"
            >
              {list.map((h) => (
                <option key={h.hostId} value={h.hostId}>
                  {h.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-noche-300">
              {host
                ? `Conectado a ${host.name}`
                : connected
                  ? "Buscando la PC…"
                  : "Sin conexión"}
            </span>
          )}
        </div>
      </header>

      {!host ? (
        <div className="m-auto max-w-sm p-6 text-center text-noche-300">
          <p className="mb-3 text-lg font-semibold text-white">Esperando la PC de cabina</p>
          <p className="text-sm leading-relaxed">
            En la PC abre el <b>operador</b> de Lumen con esta misma cuenta (
            {session.user.email}). Las dos necesitan internet.
          </p>
        </div>
      ) : (
        <>
          {/* Lo que se ve en el proyector */}
          <div className="p-3">
            <div className="mx-auto max-w-xl">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wide text-red-400">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> En vivo
                </span>
                <span className="truncate pl-3 text-noche-400">
                  {host.deck
                    ? `${host.deck.title} · ${(host.index ?? 0) + 1}/${host.deck.slides.length}`
                    : media
                      ? media.name
                      : ""}
                </span>
              </div>
              {live && (
                <SlideView state={live} preview className="aspect-video w-full rounded-lg ring-1 ring-noche-700" />
              )}
            </div>
          </div>

          {/* Botones grandes */}
          <div className="mx-auto grid w-full max-w-xl grid-cols-2 gap-3 px-3">
            <button
              onClick={() => cmd({ t: "prev" })}
              className="rounded-xl bg-noche-800 py-5 text-lg font-semibold active:bg-noche-700"
            >
              ◀ Anterior
            </button>
            <button
              onClick={() => cmd({ t: "next" })}
              className="rounded-xl bg-vitral-500 py-5 text-lg font-bold text-noche-950 active:bg-vitral-400"
            >
              Siguiente ▶
            </button>
          </div>
          <div className="mx-auto mt-3 grid w-full max-w-xl grid-cols-3 gap-2 px-3 text-sm">
            <button
              onClick={() => cmd({ t: "blank" })}
              className={`rounded-lg py-3 ${live?.blank ? "bg-red-600 font-semibold" : "bg-noche-800"}`}
            >
              Negro
            </button>
            <button
              onClick={() => cmd({ t: "hideText" })}
              className={`rounded-lg py-3 ${live?.hideText ? "bg-vitral-600 font-semibold" : "bg-noche-800"}`}
            >
              Sin texto
            </button>
            <button onClick={() => cmd({ t: "clear" })} className="rounded-lg bg-noche-800 py-3">
              Limpiar
            </button>
          </div>
          {media && (
            <div className="mx-auto mt-2 flex w-full max-w-xl gap-2 px-3 text-sm">
              {isVideo && (
                <button
                  onClick={() => cmd({ t: "video", paused: !live?.videoPaused })}
                  className="flex-1 rounded-lg bg-noche-800 py-3"
                >
                  {live?.videoPaused ? "▶ Reproducir video" : "⏸ Pausar video"}
                </button>
              )}
              <button onClick={() => cmd({ t: "mediaOff" })} className="flex-1 rounded-lg bg-noche-800 py-3">
                Quitar {media.kind === "image" ? "imagen" : "video"}
              </button>
            </div>
          )}

          {/* Pestañas */}
          <nav className="mx-auto mt-4 flex w-full max-w-xl gap-1 px-3 text-sm">
            {(
              [
                ["live", "En vivo"],
                ["songs", "Canciones"],
                ["bg", "Fondos"],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 rounded-t-lg py-2.5 ${tab === t ? "bg-noche-800 font-semibold text-white" : "text-noche-400"}`}
              >
                {label}
              </button>
            ))}
          </nav>
          <section className="mx-auto w-full max-w-xl flex-1 bg-noche-900/60 p-3">
            {tab === "live" &&
              (host.deck ? (
                <SlideGrid
                  slides={host.deck.slides}
                  live={live!}
                  active={host.index}
                  onPick={(i) => cmd({ t: "goto", i })}
                />
              ) : (
                <p className="p-4 text-center text-sm text-noche-400">
                  No hay letra en vivo. Elige una canción en «Canciones».
                </p>
              ))}

            {tab === "songs" &&
              (song ? (
                <div>
                  <button onClick={() => setOpenSong(null)} className="mb-3 text-sm text-vitral-300">
                    ← Todas las canciones
                  </button>
                  <h2 className="mb-3 text-lg font-semibold">{song.title}</h2>
                  {songDeck.length === 0 && <p className="text-sm text-noche-400">Esta canción no tiene letra.</p>}
                  <SlideGrid
                    slides={songDeck}
                    live={live!}
                    active={host.deck?.key === song.id ? host.index : null}
                    onPick={(i) => {
                      cmd({ t: "song", id: song.id, i });
                      setTab("live");
                    }}
                  />
                </div>
              ) : (
                <div>
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar canción…"
                    className="mb-3 w-full rounded-lg bg-noche-950 px-3 py-2.5 text-base outline-none ring-1 ring-noche-700 focus:ring-vitral-500"
                  />
                  <ul className="divide-y divide-noche-800">
                    {filtered.map((s) => (
                      <li key={s.id}>
                        <button onClick={() => setOpenSong(s.id)} className="flex w-full items-center gap-3 py-3 text-left">
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium">{s.title || "Sin título"}</div>
                            <div className="truncate text-xs text-noche-400">{s.author}</div>
                          </div>
                          {host.deck?.key === s.id && (
                            <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold">EN VIVO</span>
                          )}
                          <span className="text-noche-500">›</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {filtered.length === 0 && (
                    <p className="p-4 text-center text-sm text-noche-400">No hay canciones.</p>
                  )}
                </div>
              ))}

            {tab === "bg" && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  {BACKGROUNDS.map((b) => (
                    <button
                      key={b.name}
                      onClick={() => cmd({ t: "bg", css: b.css })}
                      className={`aspect-video rounded-md text-xs ring-2 ${live?.background === b.css ? "ring-vitral-400" : "ring-transparent"}`}
                      style={{ background: b.css }}
                    >
                      {b.name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {SOLIDS.map((c) => (
                    <button
                      key={c}
                      onClick={() => cmd({ t: "bg", css: c })}
                      aria-label={c}
                      className={`aspect-square rounded-md ring-2 ${live?.background === c ? "ring-vitral-400" : "ring-noche-700"}`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-3 text-sm">
                  Tamaño del texto
                  <button
                    onClick={() => cmd({ t: "fontScale", v: (live?.fontScale ?? 1) - 0.1 })}
                    className="h-10 w-10 rounded-lg bg-noche-800 text-lg"
                  >
                    −
                  </button>
                  <span className="w-12 text-center tabular-nums">{Math.round((live?.fontScale ?? 1) * 100)}%</span>
                  <button
                    onClick={() => cmd({ t: "fontScale", v: (live?.fontScale ?? 1) + 0.1 })}
                    className="h-10 w-10 rounded-lg bg-noche-800 text-lg"
                  >
                    +
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function SlideGrid({
  slides,
  live,
  active,
  onPick,
}: {
  slides: import("@/lib/slides").Slide[];
  live: import("@/lib/store").LiveState;
  active: number | null;
  onPick: (i: number) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {slides.map((sl, i) => (
        <button
          key={i}
          onClick={() => onPick(i)}
          className={`overflow-hidden rounded-lg text-left ring-2 ${active === i ? "ring-red-500" : "ring-transparent"}`}
        >
          <div className="flex justify-between bg-noche-800 px-2 py-1 text-[11px]">
            <span className="truncate">{sl.label || `Diapositiva ${i + 1}`}</span>
            <span className="text-noche-400">{i + 1}</span>
          </div>
          <SlideView
            state={{ ...live, slide: sl, blank: false, hideText: false, media: null }}
            className="aspect-video w-full"
          />
        </button>
      ))}
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-noche-950 p-6 text-center text-noche-200">
      <Logo size={28} />
      <div className="mt-8 max-w-sm">{children}</div>
    </div>
  );
}
