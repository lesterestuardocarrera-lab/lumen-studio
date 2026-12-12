"use client";
// Almacenamiento local (en el navegador). Funciona sin internet.
// Si hay cuenta abierta, src/lib/sync.ts lo sincroniza con la nube.

import { useEffect, useState } from "react";
import type { Slide } from "./slides";
import type { AnimationId } from "./animations";
import type { TextStyle } from "./format";
import type { BgTransition } from "./bgTransitions";

export type Song = {
  id: string;
  title: string;
  author: string;
  lyrics: string;
  linesPerSlide: number;
  updatedAt: number;
  style?: Partial<TextStyle>; // formato personalizado (opcional)
  slideStyles?: Record<string, Partial<TextStyle>>; // formato por diapositiva (clave: su texto)
};

export type LiveState = {
  slide: Slide | null;
  blank: boolean; // pantalla negra
  hideText: boolean; // solo fondo
  background: string; // color o degradado CSS
  fontScale: number;
  next: Slide | null; // siguiente diapositiva (para el monitor de escenario)
  songTitle: string;
  animation: AnimationId;
  animSpeed: number; // segundos
  // Recurso personal en vivo (imagen o video de la carpeta del usuario)
  media: LiveMedia | null;
  videoPaused: boolean;
  videoMuted: boolean;
  videoLoop: boolean;
  videoRestart: number; // cambia para volver a empezar el video
  videoVolume: number; // 0 a 100
  videoSeek: { t: number; n: number } | null; // ir a un segundo (n cambia en cada orden)
  bgTransition?: BgTransition; // efecto de entrada de los fondos
  bgSpeed?: number; // segundos
};

export type LiveMedia = {
  id: string;
  name: string;
  kind: "image" | "video" | "youtube";
  mode: "slide" | "background"; // en lugar de la letra, o detrás de ella
  ytId?: string; // id del video de YouTube
  start?: number; // segundo de inicio (YouTube)
  fit: "cover" | "contain"; // llenar la pantalla o mostrar completo
};

const SONGS_KEY = "lumen.songs.v1";
const LIVE_KEY = "lumen.live.v1";
const CHANNEL = "lumen-live";

export const DEFAULT_LIVE: LiveState = {
  slide: null,
  blank: false,
  hideText: false,
  background: "linear-gradient(135deg,#0f172a,#1e1b4b)",
  fontScale: 1,
  next: null,
  songTitle: "",
  animation: "fade",
  animSpeed: 0.6,
  media: null,
  videoPaused: false,
  videoMuted: false,
  videoLoop: true,
  videoRestart: 0,
  videoVolume: 100,
  videoSeek: null,
  bgTransition: "fade",
  bgSpeed: 1,
};

const SAMPLE: Song = {
  id: "ejemplo-sublime-gracia",
  title: "Sublime gracia",
  author: "John Newton (dominio público)",
  linesPerSlide: 2,
  updatedAt: 0,
  lyrics: `Verso 1
Sublime gracia del Señor
que a mí, pecador, salvó
fui ciego mas hoy miro yo
perdido y Él me halló

Verso 2
Su gracia me enseñó a temer
mis dudas ahuyentó
¡oh, cuán precioso fue a mi ser
cuando Él me transformó!

Verso 3
En los peligros o aflicción
que yo he tenido aquí
su gracia siempre me libró
y me guiará feliz`,
};

export function loadSongs(): Song[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SONGS_KEY);
    if (!raw) return [SAMPLE];
    return JSON.parse(raw) as Song[];
  } catch {
    return [SAMPLE];
  }
}

export const SONGS_EVENT = "lumen:songs"; // avisa que las canciones cambiaron
const DELETED_KEY = "lumen.deleted.v1"; // canciones borradas: { id: fecha }

/** Guarda las canciones que cambió el usuario (y anota las que borró). */
export function saveSongs(songs: Song[]) {
  const before = loadSongs();
  const ids = new Set(songs.map((s) => s.id));
  const deleted = loadDeleted();
  for (const s of before) if (!ids.has(s.id)) deleted[s.id] = Date.now();
  for (const id of ids) delete deleted[id];
  localStorage.setItem(DELETED_KEY, JSON.stringify(deleted));
  writeSongs(songs);
  window.dispatchEvent(new CustomEvent("lumen:songs-edited"));
}

/** Escribe las canciones tal cual (lo usa la sincronización). */
export function writeSongs(songs: Song[]) {
  localStorage.setItem(SONGS_KEY, JSON.stringify(songs));
}

export function loadDeleted(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(DELETED_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function writeDeleted(d: Record<string, number>) {
  localStorage.setItem(DELETED_KEY, JSON.stringify(d));
}

export function newId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

// --- Estado "en vivo" compartido entre la vista de operador y la salida ---

export const BUILD = process.env.NEXT_PUBLIC_BUILD ?? "dev";

export function publishLive(state: LiveState) {
  localStorage.setItem(LIVE_KEY, JSON.stringify(state));
  const ch = new BroadcastChannel(CHANNEL);
  ch.postMessage({ ...state, build: BUILD });
  ch.close();
}

function readLive(): LiveState {
  try {
    const raw = localStorage.getItem(LIVE_KEY);
    return raw ? { ...DEFAULT_LIVE, ...JSON.parse(raw) } : DEFAULT_LIVE;
  } catch {
    return DEFAULT_LIVE;
  }
}

/** Escucha los cambios en vivo (para la ventana del proyector). */
export function useLiveState(): LiveState {
  const [state, setState] = useState<LiveState>(DEFAULT_LIVE);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(readLive());
    const ch = new BroadcastChannel(CHANNEL);
    ch.onmessage = (e) => {
      if (e.data && e.data.type === "hello") return;
      // El operador usa una versión más nueva: recargar esta ventana.
      // (Solo una vez por versión, para no recargar en bucle.)
      if (e.data?.build && e.data.build !== BUILD && sessionStorage.getItem("lumen.reloadedFor") !== e.data.build) {
        sessionStorage.setItem("lumen.reloadedFor", e.data.build);
        window.location.reload();
        return;
      }
      setState({ ...DEFAULT_LIVE, ...(e.data as LiveState) });
    };
    // Pide al operador el estado actual (por si esta ventana se abrió después).
    ch.postMessage({ type: "hello" });
    // Al volver a la ventana, vuelve a leer el estado guardado.
    const onFocus = () => setState(readLive());
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    const onStorage = (e: StorageEvent) => {
      if (e.key === LIVE_KEY) setState(readLive());
    };
    window.addEventListener("storage", onStorage);
    return () => {
      ch.close();
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, []);
  return state;
}

/** Para el operador: responde a las ventanas de salida que piden el estado. */
export function useAnswerOutputs(getState: () => LiveState) {
  useEffect(() => {
    const ch = new BroadcastChannel(CHANNEL);
    ch.onmessage = (e) => {
      if (e.data && e.data.type === "hello") ch.postMessage({ ...getState(), build: BUILD });
    };
    return () => ch.close();
  }, [getState]);
}
