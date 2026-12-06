// Divide letras pegadas en diapositivas listas para proyectar.

import { stripMarks, type TextStyle } from "./format";

export type Slide = {
  label: string; // p. ej. "Verso 1", "Coro" (vacío si no hay)
  lines: string[];
  footer?: string; // p. ej. la cita bíblica «Juan 3:16 · RV1909»
  style?: Partial<TextStyle>; // formato personalizado de la canción
  src?: number[]; // número de cada renglón dentro de la letra original
};

/** Identifica una diapositiva por su texto (sin marcas de formato). */
export function slideKey(lines: string[]) {
  return lines.map((l) => stripMarks(l).trim()).join("\n");
}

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
  // Bloques de renglones (separados por líneas en blanco), guardando su posición.
  const raw = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: { t: string; i: number }[][] = [];
  let cur: { t: string; i: number }[] = [];
  raw.forEach((line, i) => {
    if (line.trim()) cur.push({ t: line.trim(), i });
    else if (cur.length) {
      blocks.push(cur);
      cur = [];
    }
  });
  if (cur.length) blocks.push(cur);

  const slides: Slide[] = [];
  let pendingLabel = "";

  for (const block of blocks) {
    let lines = block;
    let label = pendingLabel;
    pendingLabel = "";

    if (LABEL_RE.test(lines[0].t)) {
      label = cleanLabel(lines[0].t);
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
      const part = lines.slice(i, i + size);
      slides.push({ label, lines: part.map((l) => l.t), src: part.map((l) => l.i) });
    }
  }
  return slides;
}

/** Reemplaza en la letra los renglones de una diapositiva por texto nuevo. */
export function replaceSlideText(lyrics: string, slide: Slide, newText: string): string {
  if (!slide.src?.length) return lyrics;
  const raw = lyrics.replace(/\r\n?/g, "\n").split("\n");
  const from = Math.min(...slide.src);
  const to = Math.max(...slide.src);
  // Sin renglones vacíos dentro (eso partiría la estrofa).
  const lines = newText.split("\n").map((l) => l.trim()).filter(Boolean);
  raw.splice(from, to - from + 1, ...lines);
  return raw.join("\n");
}
