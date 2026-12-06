"use client";
// Biblias: carga, búsqueda por cita («Juan 3:16») y por palabra.
// Los textos están en public/bibles/<id>.json (formato compacto:
// books[libro][capítulo][versículo] = texto). Para agregar una versión,
// convierte el archivo con scripts/convert-bible.py y súmala a VERSIONS.

import type { Slide } from "./slides";

export type BibleVersion = { id: string; name: string; short: string; lang: "es" | "en"; note: string };

export const VERSIONS: BibleVersion[] = [
  { id: "rv1909", name: "Reina-Valera 1909", short: "RV1909", lang: "es", note: "Dominio público" },
  { id: "kjv", name: "King James Version (inglés)", short: "KJV", lang: "en", note: "Dominio público" },
];

export type BibleData = { id: string; name: string; books: string[][][] };

// Nombres de los 66 libros: [español, inglés, ...abreviaturas]
export const BOOKS: [string, string, ...string[]][] = [
  ["Génesis", "Genesis", "gn", "gen"], ["Éxodo", "Exodus", "ex", "exo"], ["Levítico", "Leviticus", "lv", "lev"],
  ["Números", "Numbers", "nm", "num"], ["Deuteronomio", "Deuteronomy", "dt", "deut"], ["Josué", "Joshua", "jos"],
  ["Jueces", "Judges", "jue", "jdg"], ["Rut", "Ruth", "rt"], ["1 Samuel", "1 Samuel", "1s", "1sam"],
  ["2 Samuel", "2 Samuel", "2s", "2sam"], ["1 Reyes", "1 Kings", "1r", "1re"], ["2 Reyes", "2 Kings", "2r", "2re"],
  ["1 Crónicas", "1 Chronicles", "1cr", "1cro"], ["2 Crónicas", "2 Chronicles", "2cr", "2cro"], ["Esdras", "Ezra", "esd"],
  ["Nehemías", "Nehemiah", "neh"], ["Ester", "Esther", "est"], ["Job", "Job", "jb"],
  ["Salmos", "Psalms", "sal", "salmo", "ps", "psalm"], ["Proverbios", "Proverbs", "pr", "prov"],
  ["Eclesiastés", "Ecclesiastes", "ec", "ecl"], ["Cantares", "Song of Solomon", "cnt", "cantar", "cantar de los cantares"],
  ["Isaías", "Isaiah", "is", "isa"], ["Jeremías", "Jeremiah", "jer"], ["Lamentaciones", "Lamentations", "lm", "lam"],
  ["Ezequiel", "Ezekiel", "ez", "eze"], ["Daniel", "Daniel", "dn", "dan"], ["Oseas", "Hosea", "os"],
  ["Joel", "Joel", "jl"], ["Amós", "Amos", "am"], ["Abdías", "Obadiah", "abd"], ["Jonás", "Jonah", "jon"],
  ["Miqueas", "Micah", "mi", "miq"], ["Nahúm", "Nahum", "nah"], ["Habacuc", "Habakkuk", "hab"],
  ["Sofonías", "Zephaniah", "sof"], ["Hageo", "Haggai", "hag"], ["Zacarías", "Zechariah", "zac"],
  ["Malaquías", "Malachi", "mal"], ["Mateo", "Matthew", "mt", "mat"], ["Marcos", "Mark", "mr", "mc", "mar"],
  ["Lucas", "Luke", "lc", "luc"], ["Juan", "John", "jn", "jua"], ["Hechos", "Acts", "hch", "hech"],
  ["Romanos", "Romans", "ro", "rom"], ["1 Corintios", "1 Corinthians", "1co", "1cor"],
  ["2 Corintios", "2 Corinthians", "2co", "2cor"], ["Gálatas", "Galatians", "ga", "gal"],
  ["Efesios", "Ephesians", "ef", "efe"], ["Filipenses", "Philippians", "fil", "flp"],
  ["Colosenses", "Colossians", "col"], ["1 Tesalonicenses", "1 Thessalonians", "1ts", "1tes"],
  ["2 Tesalonicenses", "2 Thessalonians", "2ts", "2tes"], ["1 Timoteo", "1 Timothy", "1ti", "1tim"],
  ["2 Timoteo", "2 Timothy", "2ti", "2tim"], ["Tito", "Titus", "tit"], ["Filemón", "Philemon", "flm", "filem"],
  ["Hebreos", "Hebrews", "he", "heb"], ["Santiago", "James", "stg", "sant"], ["1 Pedro", "1 Peter", "1p", "1pe", "1ped"],
  ["2 Pedro", "2 Peter", "2p", "2pe", "2ped"], ["1 Juan", "1 John", "1jn", "1jua"], ["2 Juan", "2 John", "2jn", "2jua"],
  ["3 Juan", "3 John", "3jn", "3jua"], ["Judas", "Jude", "jud"], ["Apocalipsis", "Revelation", "ap", "apoc", "rev"],
];

export const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

export function bookName(index: number, lang: "es" | "en" = "es") {
  return BOOKS[index][lang === "es" ? 0 : 1];
}

/** Busca el libro por nombre o abreviatura ("jn", "1 cor", "Génesis"). */
export function findBook(text: string): number {
  const q = norm(text).replace(/^(i{1,3})\s/, (_, r: string) => `${r.length} `).replace(/^(\d)\s?/, "$1 ");
  const compact = q.replace(/ /g, "");
  let best = -1;
  BOOKS.forEach((names, i) => {
    if (best >= 0) return;
    const all = names.map(norm);
    if (all.some((n) => n === q || n.replace(/ /g, "") === compact)) best = i;
  });
  if (best >= 0) return best;
  // Coincidencia por prefijo: "gen" → Génesis, "apo" → Apocalipsis
  return BOOKS.findIndex((names) =>
    names.slice(0, 2).some((n) => q.length >= 2 && norm(n).replace(/ /g, "").startsWith(compact)),
  );
}

export type Reference = { book: number; chapter: number; from?: number; to?: number };

/** Interpreta citas como «Juan 3:16», «jn 3 16-18», «1 Cor 13», «Salmo 23:1». */
export function parseReference(text: string): Reference | null {
  const m = /^\s*((?:[1-3]|i{1,3})?\s*[a-záéíóúñü .]+?)\s*(\d+)(?:\s*[:.,\s]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?\s*$/i.exec(text);
  if (!m) return null;
  const book = findBook(m[1]);
  if (book < 0) return null;
  return {
    book,
    chapter: Number(m[2]),
    from: m[3] ? Number(m[3]) : undefined,
    to: m[4] ? Number(m[4]) : m[3] ? Number(m[3]) : undefined,
  };
}

const cache = new Map<string, Promise<BibleData>>();

export function loadBible(id: string): Promise<BibleData> {
  if (!cache.has(id)) {
    const p = fetch(`/bibles/${id}.json`).then((r) => {
      if (!r.ok) throw new Error("No se pudo cargar la Biblia");
      return r.json() as Promise<BibleData>;
    });
    p.catch(() => cache.delete(id));
    cache.set(id, p);
  }
  return cache.get(id)!;
}

export type SearchHit = { book: number; chapter: number; verse: number; text: string };

/** Búsqueda por palabra o frase (sin importar tildes ni mayúsculas). */
export function searchWords(bible: BibleData, query: string, limit = 100): SearchHit[] {
  const q = norm(query);
  if (q.length < 3) return [];
  const hits: SearchHit[] = [];
  for (let b = 0; b < bible.books.length; b++) {
    const chapters = bible.books[b];
    for (let c = 0; c < chapters.length; c++) {
      const verses = chapters[c];
      for (let v = 0; v < verses.length; v++) {
        if (norm(verses[v]).includes(q)) {
          hits.push({ book: b, chapter: c + 1, verse: v + 1, text: verses[v] });
          if (hits.length >= limit) return hits;
        }
      }
    }
  }
  return hits;
}

/** Parte un texto largo en renglones de ~maxChars sin cortar palabras. */
export function wrapText(text: string, maxChars = 42): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur && (cur + " " + w).length > maxChars) {
      lines.push(cur);
      cur = w;
    } else cur = cur ? cur + " " + w : w;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function referenceLabel(v: BibleVersion, book: number, chapter: number, verse: number) {
  return `${bookName(book, v.lang)} ${chapter}:${verse} · ${v.short}`;
}

/** Convierte un versículo en diapositiva lista para proyectar. */
export function verseSlide(v: BibleVersion, book: number, chapter: number, verse: number, text: string): Slide {
  return {
    label: `${bookName(book, v.lang)} ${chapter}:${verse}`,
    lines: wrapText(text, text.length > 180 ? 56 : 42),
    footer: referenceLabel(v, book, chapter, verse),
  };
}
