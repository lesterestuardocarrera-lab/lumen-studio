"use client";
// Sección Biblia: elegir versión, buscar por cita o palabra y proyectar.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BOOKS,
  VERSIONS,
  bookName,
  loadBible,
  parseReference,
  searchWords,
  verseSlide,
  type BibleData,
  type SearchHit,
} from "@/lib/bible";
import type { Slide } from "@/lib/slides";

const VERSION_KEY = "lumen.bible.version";

export default function BiblePanel({
  onGoLive,
  liveKey,
  liveIndex,
}: {
  onGoLive: (deck: Slide[], index: number, title: string, key: string) => void;
  liveKey: string | null;
  liveIndex: number | null;
}) {
  const [versionId, setVersionId] = useState(VERSIONS[0].id);
  const [bible, setBible] = useState<BibleData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [book, setBook] = useState(42); // Juan
  const [chapter, setChapter] = useState(3);
  const [range, setRange] = useState<[number, number] | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const verseRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const version = VERSIONS.find((v) => v.id === versionId) ?? VERSIONS[0];

  useEffect(() => {
    const saved = localStorage.getItem(VERSION_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved && VERSIONS.some((v) => v.id === saved)) setVersionId(saved);
  }, []);

  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBible(null);
    setError(null);
    loadBible(versionId)
      .then((b) => alive && setBible(b))
      .catch(() => alive && setError("No se pudo cargar esta Biblia. Revisa tu conexión (solo la primera vez)."));
    return () => {
      alive = false;
    };
  }, [versionId]);

  const verses = useMemo(() => bible?.books[book]?.[chapter - 1] ?? [], [bible, book, chapter]);
  const deckKey = `bible|${versionId}|${book}|${chapter}`;
  const deck = useMemo(
    () => verses.map((t, i) => verseSlide(version, book, chapter, i + 1, t)),
    [verses, version, book, chapter],
  );
  const title = `${bookName(book, version.lang)} ${chapter}`;

  // Desplazar hasta el versículo buscado.
  useEffect(() => {
    if (range) verseRefs.current[range[0] - 1]?.scrollIntoView({ block: "center" });
  }, [range, verses]);

  const chooseVersion = (id: string) => {
    setVersionId(id);
    localStorage.setItem(VERSION_KEY, id);
    setHits(null);
  };

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!query.trim()) return;
    const ref = parseReference(query);
    if (ref) {
      const chapters = bible?.books[ref.book].length ?? 999;
      if (ref.chapter < 1 || ref.chapter > chapters) {
        setMsg(`${bookName(ref.book)} tiene ${chapters} capítulos.`);
        return;
      }
      setHits(null);
      setBook(ref.book);
      setChapter(ref.chapter);
      setRange(ref.from ? [ref.from, ref.to ?? ref.from] : null);
      return;
    }
    if (!bible) return;
    const found = searchWords(bible, query);
    setHits(found);
    if (!found.length) setMsg("No encontré esa cita ni esa palabra. Prueba «Juan 3:16» o una palabra como «gracia».");
  };

  const openHit = (h: SearchHit) => {
    setHits(null);
    setBook(h.book);
    setChapter(h.chapter);
    setRange([h.verse, h.verse]);
  };

  const project = (i: number) => onGoLive(deck, i, title, deckKey);

  const chapterCount = bible?.books[book]?.length ?? 0;

  return (
    <div className="flex min-h-0 flex-col md:col-span-2">
      {/* Barra superior */}
      <form onSubmit={search} className="flex flex-wrap items-center gap-2 border-b border-noche-800 p-3">
        <select
          value={versionId}
          onChange={(e) => chooseVersion(e.target.value)}
          className="rounded-md bg-noche-900 px-2 py-1.5 text-sm ring-1 ring-noche-700"
          title="Versión"
        >
          {VERSIONS.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar: «Juan 3:16», «Sal 23», «1 Cor 13:4-7» o una palabra"
          className="min-w-[240px] flex-1 rounded-md bg-noche-900 px-3 py-1.5 text-sm outline-none ring-1 ring-noche-700 focus:ring-vitral-500"
        />
        <button className="rounded-md bg-vitral-500 px-3 py-1.5 text-sm font-semibold text-noche-950 hover:bg-vitral-400">
          Buscar
        </button>
      </form>
      {(msg || error) && (
        <p className="border-b border-noche-800 bg-vitral-500/10 px-3 py-2 text-sm text-vitral-200">{error ?? msg}</p>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-[170px_1fr]">
        {/* Libros y capítulos */}
        <div className="flex min-h-0 flex-col border-r border-noche-800">
          <ul className="min-h-0 flex-1 overflow-y-auto p-2 text-sm">
            {BOOKS.map((b, i) => (
              <li key={i}>
                <button
                  onClick={() => {
                    setBook(i);
                    setChapter(1);
                    setRange(null);
                    setHits(null);
                  }}
                  className={`w-full rounded px-2 py-1 text-left ${
                    i === book ? "bg-noche-800 text-vitral-300" : "hover:bg-noche-900"
                  } ${i === 39 ? "mt-2 border-t border-noche-800 pt-2" : ""}`}
                >
                  {version.lang === "es" ? b[0] : b[1]}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex min-h-0 flex-col">
          {/* Capítulos */}
          <div className="flex flex-wrap gap-1 border-b border-noche-800 p-2">
            {Array.from({ length: chapterCount }, (_, i) => i + 1).map((c) => (
              <button
                key={c}
                onClick={() => {
                  setChapter(c);
                  setRange(null);
                  setHits(null);
                }}
                className={`h-7 min-w-7 rounded px-1 text-xs ${
                  c === chapter ? "bg-vitral-500 font-semibold text-noche-950" : "bg-noche-900 hover:bg-noche-800"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {/* Versículos o resultados */}
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {!bible && !error && <p className="text-noche-400">Cargando {version.name}…</p>}
            {hits ? (
              <>
                <h2 className="mb-2 text-sm text-noche-400">
                  {hits.length >= 100 ? "Primeros 100 resultados" : `${hits.length} resultados`} para «{query}»
                </h2>
                <ul className="space-y-1">
                  {hits.map((h, i) => (
                    <li key={i}>
                      <button
                        onClick={() => openHit(h)}
                        className="w-full rounded-md px-3 py-2 text-left hover:bg-noche-900"
                      >
                        <span className="mr-2 text-sm font-semibold text-vitral-300">
                          {bookName(h.book, version.lang)} {h.chapter}:{h.verse}
                        </span>
                        <span className="text-sm text-noche-300">{h.text}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              bible && (
                <>
                  <h2 className="mb-1 text-lg font-semibold">
                    {title} <span className="text-sm font-normal text-noche-400">· {version.short}</span>
                  </h2>
                  <p className="mb-3 text-xs text-noche-500">
                    Haz clic en un versículo para proyectarlo. Usa ← → para pasar al anterior o siguiente.
                  </p>
                  <ol className="space-y-1">
                    {verses.map((t, i) => {
                      const n = i + 1;
                      const isLive = liveKey === deckKey && liveIndex === i;
                      const inRange = range && n >= range[0] && n <= range[1];
                      return (
                        <li key={i}>
                          <button
                            ref={(el) => {
                              verseRefs.current[i] = el;
                            }}
                            onClick={() => project(i)}
                            className={`w-full rounded-md px-3 py-2 text-left text-[15px] leading-relaxed ring-1 transition ${
                              isLive
                                ? "bg-red-500/10 ring-red-500"
                                : inRange
                                  ? "bg-vitral-500/10 ring-vitral-500/50"
                                  : "ring-transparent hover:bg-noche-900"
                            }`}
                          >
                            <sup className="mr-1.5 font-semibold text-vitral-400">{n}</sup>
                            {t}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </>
              )
            )}
          </div>
          <p className="border-t border-noche-800 px-3 py-1.5 text-[11px] text-noche-500">
            {version.name} · {version.note}
          </p>
        </div>
      </div>
    </div>
  );
}
