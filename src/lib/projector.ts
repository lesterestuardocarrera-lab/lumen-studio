"use client";
// Abre las ventanas de salida en las pantallas configuradas.
// Usa la "Window Management API" de Chrome/Edge: el navegador pide permiso
// una sola vez («Administrar ventanas en todas tus pantallas»).

import type { OutputConfig } from "./outputs";

export type ScreenInfo = {
  key: string;
  label: string;
  width: number; // píxeles lógicos
  height: number;
  physicalWidth: number; // píxeles reales (resolución del sistema)
  physicalHeight: number;
  left: number;
  top: number;
  availLeft: number;
  availTop: number;
  isPrimary: boolean;
  isCurrent: boolean;
};

type ScreenDetailed = Screen & {
  label: string;
  isPrimary: boolean;
  availLeft: number;
  availTop: number;
  left: number;
  top: number;
  devicePixelRatio: number;
};
type ScreenDetails = { screens: ScreenDetailed[]; currentScreen: ScreenDetailed };
declare global {
  interface Window {
    getScreenDetails?: () => Promise<ScreenDetails>;
  }
}

export type DetectResult =
  | { ok: true; screens: ScreenInfo[] }
  | { ok: false; reason: "unsupported" | "denied" };

export function supportsMultiScreen() {
  return typeof window !== "undefined" && "getScreenDetails" in window;
}

export async function detectScreens(): Promise<DetectResult> {
  if (!window.getScreenDetails) return { ok: false, reason: "unsupported" };
  try {
    const d = await window.getScreenDetails();
    const screens = d.screens.map((s, i) => {
      const dpr = s.devicePixelRatio || 1;
      return {
        key: `${s.left},${s.top}`,
        label: s.label || `Pantalla ${i + 1}`,
        width: s.width,
        height: s.height,
        physicalWidth: Math.round(s.width * dpr),
        physicalHeight: Math.round(s.height * dpr),
        left: s.left,
        top: s.top,
        availLeft: s.availLeft,
        availTop: s.availTop,
        isPrimary: s.isPrimary,
        isCurrent: s === d.currentScreen,
      };
    });
    return { ok: true, screens };
  } catch {
    return { ok: false, reason: "denied" };
  }
}

const windows = new Map<string, Window>();

export type OpenResult = {
  opened: string[]; // nombres de salidas abiertas
  blocked: string[]; // salidas que el navegador bloqueó
  missing: string[]; // pantallas asignadas que no están conectadas
  detect: DetectResult | null;
};

/** Abre (o reabre) las salidas activas, cada una en su pantalla. */
export async function openOutputs(outputs: OutputConfig[]): Promise<OpenResult> {
  const active = outputs.filter((o) => o.enabled);
  const needsScreens = active.some((o) => o.screenKey);
  const detect = needsScreens || supportsMultiScreen() ? await detectScreens() : null;
  const screens = detect?.ok ? detect.screens : [];
  const result: OpenResult = { opened: [], blocked: [], missing: [], detect };

  active.forEach((o, i) => {
    const prev = windows.get(o.id);
    if (prev && !prev.closed) prev.close();

    let screen = o.screenKey ? screens.find((s) => s.key === o.screenKey) : undefined;
    if (o.screenKey && !screen) result.missing.push(o.name);
    // Sin pantalla asignada: la salida principal va a la primera pantalla externa.
    if (!o.screenKey && i === 0 && screens.length > 1) {
      screen = screens.find((s) => !s.isCurrent && !s.isPrimary) ?? screens.find((s) => !s.isCurrent);
    }

    const url = `/salida?o=${encodeURIComponent(o.id)}`;
    const features = screen
      ? [
          "popup",
          "fullscreen",
          `left=${screen.availLeft}`,
          `top=${screen.availTop}`,
          `width=${screen.width}`,
          `height=${screen.height}`,
        ].join(",")
      : `popup,width=960,height=540,left=${80 + i * 40},top=${80 + i * 40}`;

    const w = window.open(url, `lumen-salida-${o.id}`, features);
    if (!w) {
      result.blocked.push(o.name);
      return;
    }
    windows.set(o.id, w);
    result.opened.push(o.name);
    if (screen) {
      setTimeout(() => {
        try {
          if (!w.document.fullscreenElement) w.document.documentElement.requestFullscreen?.().catch(() => {});
        } catch {
          /* ignorar */
        }
      }, 700);
    }
  });
  return result;
}

export function closeOutputs() {
  windows.forEach((w) => !w.closed && w.close());
  windows.clear();
}
