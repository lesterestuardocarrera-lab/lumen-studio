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

// Las ventanas del proyector se abren con "noopener": así el navegador las
// corre en un proceso aparte y el trabajo del operador no les quita fluidez.
// Como no tenemos acceso directo a ellas, nos comunicamos por un canal.
const CONTROL = "lumen-control";

export type OpenResult = {
  opened: string[]; // nombres de salidas abiertas
  blocked: string[]; // salidas que el navegador bloqueó
  missing: string[]; // pantallas asignadas que no están conectadas
  detect: DetectResult | null;
};

function closeOutput(id: string | null) {
  const ch = new BroadcastChannel(CONTROL);
  ch.postMessage({ type: "close", id });
  ch.close();
}

/** Espera a que las ventanas avisen que abrieron (máx. `ms`). */
function waitReady(ids: string[], ms: number): Promise<Set<string>> {
  return new Promise((resolve) => {
    const ready = new Set<string>();
    const ch = new BroadcastChannel(CONTROL);
    const done = () => {
      ch.close();
      resolve(ready);
    };
    const timer = setTimeout(done, ms);
    ch.onmessage = (e) => {
      if (e.data?.type === "ready" && ids.includes(e.data.id)) {
        ready.add(e.data.id);
        if (ready.size === ids.length) {
          clearTimeout(timer);
          done();
        }
      }
    };
  });
}

/** Abre (o reabre) las salidas activas, cada una en su pantalla. */
export async function openOutputs(outputs: OutputConfig[]): Promise<OpenResult> {
  const active = outputs.filter((o) => o.enabled);
  const needsScreens = active.some((o) => o.screenKey);
  const detect = needsScreens || supportsMultiScreen() ? await detectScreens() : null;
  const screens = detect?.ok ? detect.screens : [];
  const result: OpenResult = { opened: [], blocked: [], missing: [], detect };

  const ready = waitReady(
    active.map((o) => o.id),
    4000,
  );

  active.forEach((o, i) => {
    closeOutput(o.id); // cierra la ventana anterior de esta salida, si existe

    let screen = o.screenKey ? screens.find((s) => s.key === o.screenKey) : undefined;
    if (o.screenKey && !screen) result.missing.push(o.name);
    // Sin pantalla asignada: la salida principal va a la primera pantalla externa.
    if (!o.screenKey && i === 0 && screens.length > 1) {
      screen = screens.find((s) => !s.isCurrent && !s.isPrimary) ?? screens.find((s) => !s.isCurrent);
    }

    const url = `/salida?o=${encodeURIComponent(o.id)}`;
    const features = [
      "popup",
      "noopener",
      ...(screen
        ? [
            "fullscreen",
            `left=${screen.availLeft}`,
            `top=${screen.availTop}`,
            `width=${screen.width}`,
            `height=${screen.height}`,
          ]
        : ["width=960", "height=540", `left=${80 + i * 40}`, `top=${80 + i * 40}`]),
    ].join(",");

    window.open(url, "_blank", features);
  });

  const ok = await ready;
  for (const o of active) (ok.has(o.id) ? result.opened : result.blocked).push(o.name);
  return result;
}

export function closeOutputs() {
  closeOutput(null);
}

/** Para la ventana de salida: avisa que abrió y se cierra cuando se lo piden. */
export function connectOutput(id: string | null) {
  if (typeof window === "undefined") return () => {};
  const ch = new BroadcastChannel(CONTROL);
  ch.onmessage = (e) => {
    if (e.data?.type === "close" && (e.data.id === null || e.data.id === id)) window.close();
  };
  ch.postMessage({ type: "ready", id });
  return () => ch.close();
}
