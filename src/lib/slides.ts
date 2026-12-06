// Divide letras pegadas en diapositivas listas para proyectar.

import type { TextStyle } from "./format";

export type Slide = {
  label: string; // p. ej. "Verso 1", "Coro" (vacío si no hay)
  lines: string[];
  footer?: string; // p. ej. la cita bíblica «Juan 3:16 · RV1909»
  style?: Partial<TextStyle>; // formato personalizado de la canción
};

// Reconoce encabezados como "Coro", "[Verso 2]", "Puente:", "CORO x2".
const LABEL_RE =
  /^\s*[\[(]?\s*(coro|estribillo|verso|estrofa|puente|pre-?coro|intro|final|outro|tag|chorus|verse|bridge)\b[^\])]*[\])]?\s*:?\s*$/i;

function cleanLabel(line: string): string {
  const t = line.trim().replace(/^[\[(]\s*|\s*[\])]\s*:?$|:$/g, "").trim();
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}

/**
 * Divide el texto en secciones (separadas por líneas en blanco) y luego
 * cada sección en diapositivas de máximo `linesPerSlide` líneas.
 */
export function splitLyrics(text: string, linesPerSlide = 4): Slide[] {
  const max = Math.max(1, Math.floor(linesPerSlide));
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((b) => b.length > 0);

  const slides: Slide[] = [];
  let pendingLabel = "";

  for (const block of blocks) {
    let lines = block;
    let label = pendingLabel;
    pendingLabel = "";

    if (LABEL_RE.test(lines[0])) {
      label = cleanLabel(lines[0]);
      lines = lines.slice(1);
      if (lines.length === 0) {
        // Encabezado solo en su bloque: se aplica al siguiente.
        pendingLabel = label;
        continue;
      }
    }

    // Reparte de forma pareja: 6 líneas con máximo 4 → 3 + 3, no 4 + 2.
    const count = Math.ceil(lines.length / max);
    const size = Math.ceil(lines.length / count);
    for (let i = 0; i < lines.length; i += size) {
      slides.push({ label, lines: lines.slice(i, i + size) });
    }
  }
  return slides;
}
