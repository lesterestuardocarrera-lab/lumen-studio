"use client";
// Configuración de salidas: a qué pantalla va cada una, resolución y tipo.

export type OutputType = "audience" | "stage";

export type OutputConfig = {
  id: string;
  name: string;
  type: OutputType; // congregación o monitor de escenario
  screenKey: string | null; // null = ventana flotante
  resolution: string; // "auto" o "1920x1080", etc.
  enabled: boolean;
  showClock: boolean; // solo escenario
};

export const RESOLUTIONS = [
  { value: "auto", label: "Automática (la de la pantalla)" },
  { value: "1920x1080", label: "1920 × 1080 · Full HD (16:9)" },
  { value: "1280x720", label: "1280 × 720 · HD (16:9)" },
  { value: "3840x2160", label: "3840 × 2160 · 4K (16:9)" },
  { value: "1024x768", label: "1024 × 768 · XGA (4:3)" },
  { value: "800x600", label: "800 × 600 · SVGA (4:3)" },
  { value: "1280x800", label: "1280 × 800 · WXGA (16:10)" },
  { value: "1920x1200", label: "1920 × 1200 · WUXGA (16:10)" },
];

const KEY = "lumen.outputs.v1";

export const DEFAULT_OUTPUTS: OutputConfig[] = [
  {
    id: "principal",
    name: "Proyector principal",
    type: "audience",
    screenKey: null,
    resolution: "auto",
    enabled: true,
    showClock: true,
  },
];

export function loadOutputs(): OutputConfig[] {
  if (typeof window === "undefined") return DEFAULT_OUTPUTS;
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as OutputConfig[]) : DEFAULT_OUTPUTS;
    return list.length ? list : DEFAULT_OUTPUTS;
  } catch {
    return DEFAULT_OUTPUTS;
  }
}

export function saveOutputs(list: OutputConfig[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
}

export function getOutput(id: string | null): OutputConfig {
  const list = loadOutputs();
  return list.find((o) => o.id === id) ?? list[0] ?? DEFAULT_OUTPUTS[0];
}

/** Devuelve [ancho, alto] o null si es automática. */
export function parseResolution(r: string): [number, number] | null {
  const m = /^(\d+)x(\d+)$/.exec(r);
  return m ? [Number(m[1]), Number(m[2])] : null;
}
