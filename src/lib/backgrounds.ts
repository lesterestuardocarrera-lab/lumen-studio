// Fondos rápidos y diapositivas de una canción (los usan el operador y el control remoto).
import { slideKey, splitLyrics, type Slide } from "./slides";
import type { Song } from "./store";

export const SOLIDS = [
  "#000000",
  "#0f172a",
  "#1e3a8a",
  "#14532d",
  "#7f1d1d",
  "#4c1d95",
  "#334155",
  "#0e7490",
  "#b45309",
  "#be185d",
  "#f5f5f4",
  "#ffffff",
];

/** Diapositivas de una canción, con su formato. */
export function songSlides(song: Song): Slide[] {
  return splitLyrics(song.lyrics, song.linesPerSlide).map((sl) => ({
    ...sl,
    style: { ...song.style, ...song.slideStyles?.[slideKey(sl.lines)] },
  }));
}

export const BACKGROUNDS = [
  { name: "Noche", css: "linear-gradient(135deg,#0f172a,#1e1b4b)" },
  { name: "Amanecer", css: "linear-gradient(135deg,#7c2d12,#db2777)" },
  { name: "Océano", css: "linear-gradient(135deg,#0c4a6e,#0f766e)" },
  { name: "Bosque", css: "linear-gradient(135deg,#14532d,#365314)" },
  { name: "Púrpura", css: "linear-gradient(135deg,#3b0764,#6d28d9)" },
  { name: "Negro", css: "#000" },
];

