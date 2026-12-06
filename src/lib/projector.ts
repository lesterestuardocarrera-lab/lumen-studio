"use client";
// Abre la ventana de salida directamente en el proyector (segunda pantalla).
// Usa la "Window Management API" de Chrome/Edge: el navegador pide permiso
// una sola vez («Administrar ventanas en todas tus pantallas»).

type ScreenDetailed = Screen & {
  label: string;
  isPrimary: boolean;
  availLeft: number;
  availTop: number;
  left: number;
  top: number;
};
type ScreenDetails = { screens: ScreenDetailed[]; currentScreen: ScreenDetailed };
declare global {
  interface Window {
    getScreenDetails?: () => Promise<ScreenDetails>;
  }
}

export type ProjectResult =
  | { mode: "second-screen"; label: string }
  | { mode: "single-screen" }
  | { mode: "unsupported" }
  | { mode: "denied" }
  | { mode: "blocked" };

const NAME = "lumen-salida";
let outputWin: Window | null = null;

export function supportsMultiScreen() {
  return typeof window !== "undefined" && "getScreenDetails" in window;
}

export async function openProjector(): Promise<ProjectResult> {
  let target: ScreenDetailed | null = null;
  let supported = false;
  let denied = false;

  if (window.getScreenDetails) {
    try {
      const details = await window.getScreenDetails();
      supported = true;
      target =
        details.screens.find((s) => s !== details.currentScreen && !s.isPrimary) ??
        details.screens.find((s) => s !== details.currentScreen) ??
        null;
    } catch {
      // El usuario negó el permiso: seguimos con una ventana normal.
      denied = true;
    }
  }

  if (outputWin && !outputWin.closed) outputWin.close();

  if (target) {
    const features = [
      "popup",
      "fullscreen",
      `left=${target.availLeft}`,
      `top=${target.availTop}`,
      `width=${target.width}`,
      `height=${target.height}`,
    ].join(",");
    outputWin = window.open("/salida?auto=1", NAME, features);
    if (!outputWin) return { mode: "blocked" };
    // Si el navegador no lo puso en pantalla completa, lo intentamos desde aquí.
    setTimeout(() => {
      try {
        const doc = outputWin?.document;
        if (doc && !doc.fullscreenElement) {
          doc.documentElement.requestFullscreen?.().catch(() => {});
        }
      } catch {
        /* ignorar */
      }
    }, 600);
    return { mode: "second-screen", label: target.label || "Pantalla 2" };
  }

  outputWin = window.open("/salida", NAME, "popup,width=1280,height=720");
  if (!outputWin) return { mode: "blocked" };
  if (denied) return { mode: "denied" };
  return supported ? { mode: "single-screen" } : { mode: "unsupported" };
}

export function closeProjector() {
  if (outputWin && !outputWin.closed) outputWin.close();
  outputWin = null;
}
