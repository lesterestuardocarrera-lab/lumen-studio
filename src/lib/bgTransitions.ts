// Efectos de entrada para los fondos (ver keyframes lumen-bg-* en globals.css).
import type React from "react";

export type BgTransition = "cut" | "fade" | "fadeBlack" | "zoom" | "push";

export const BG_TRANSITIONS: { id: BgTransition; label: string }[] = [
  { id: "fade", label: "Fundido" },
  { id: "fadeBlack", label: "Fundido a negro" },
  { id: "zoom", label: "Zoom suave" },
  { id: "push", label: "Deslizar" },
  { id: "cut", label: "Corte (sin efecto)" },
];

export const BG_SPEEDS = [0.5, 1, 2, 3];

const EASE = "cubic-bezier(.4,0,.2,1)";

/** Animación de la capa que entra. */
export function bgEnter(t: BgTransition, s: number): React.CSSProperties {
  const base = { willChange: "opacity, transform" } as React.CSSProperties;
  switch (t) {
    case "fade":
      return { ...base, animation: `lumen-bg-fade ${s}s ${EASE} both` };
    case "fadeBlack":
      return { ...base, animation: `lumen-bg-fade ${s / 2}s ${EASE} ${s / 2}s both` };
    case "zoom":
      return { ...base, animation: `lumen-bg-zoom ${s}s ${EASE} both` };
    case "push":
      return { ...base, animation: `lumen-bg-push-in ${s}s ${EASE} both` };
    default:
      return {};
  }
}

/** Animación de la capa que sale (según el efecto de la que entra). */
export function bgLeave(t: BgTransition, s: number, animate: boolean): React.CSSProperties {
  if (!animate) return {};
  if (t === "fadeBlack") return { animation: `lumen-bg-fade-out ${s / 2}s ${EASE} both` };
  if (t === "push") return { animation: `lumen-bg-push-out ${s}s ${EASE} both` };
  return {};
}
