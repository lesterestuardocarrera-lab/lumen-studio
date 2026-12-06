"use client";
// Fondos del proyector con efecto de entrada. El fondo anterior se queda
// debajo mientras entra el nuevo, y se quita cuando termina el efecto.
import { useEffect, useRef, useState } from "react";
import type { LiveState } from "@/lib/store";
import { bgEnter, bgLeave, type BgTransition } from "@/lib/bgTransitions";
import MediaLayer from "./MediaLayer";
import YouTubeLayer from "./YouTubeLayer";

type Layer = {
  key: number;
  bgKey: string;
  effect: BgTransition;
  speed: number;
  animate: boolean; // la primera capa entra sin efecto
  // Foto del estado cuando esta capa dejó de estar en vivo.
  snap?: { state: LiveState; url: string | null };
};

/** Qué fondo se ve: negro, un color/degradado o un recurso. */
export function backgroundKey(state: LiveState): string {
  if (state.blank) return "black";
  if (state.media) return `m:${state.media.id}`;
  return `c:${state.background}`;
}

let counter = 0;

export default function BackgroundStack({
  state,
  mediaUrl,
  sound,
}: {
  state: LiveState;
  mediaUrl: string | null;
  sound: boolean;
}) {
  const bgKey = backgroundKey(state);
  const [layers, setLayers] = useState<Layer[]>(() => [
    { key: ++counter, bgKey, effect: "cut", speed: 0, animate: false },
  ]);
  const prev = useRef({ state, url: mediaUrl });
  const mountedAt = useRef(0);

  // Cuando cambia el fondo: la capa actual pasa abajo y entra una nueva.
  useEffect(() => {
    if (!mountedAt.current) mountedAt.current = performance.now();
    if (layers[layers.length - 1].bgKey === bgKey) return;
    // Al abrir la ventana llega el estado guardado: sin efecto.
    const early = performance.now() - mountedAt.current < 800;
    const effect: BgTransition = early ? "cut" : (state.bgTransition ?? "fade");
    const speed = state.bgSpeed ?? 1;
    const key = ++counter;
    const snap = { ...prev.current };
    setLayers((ls) => {
      const old = ls.map((l, i) => (i === ls.length - 1 ? { ...l, snap } : l));
      const fresh: Layer = { key, bgKey, effect, speed, animate: effect !== "cut" };
      return effect === "cut" ? [fresh] : [...old.slice(-2), fresh];
    });
    if (effect === "cut") return;
    const t = setTimeout(
      () => setLayers((ls) => ls.filter((l) => l.key >= key)),
      speed * 1000 + 200,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bgKey]);

  // Recordar el último estado (se usa como foto de la capa que sale).
  useEffect(() => {
    prev.current = { state, url: mediaUrl };
  });

  const top = layers[layers.length - 1];
  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      {layers.map((l) => {
        const live = l === top;
        const s = live ? state : l.snap!.state;
        const url = live ? mediaUrl : l.snap!.url;
        const style: React.CSSProperties = live
          ? l.animate
            ? bgEnter(l.effect, l.speed)
            : {}
          : bgLeave(top.effect, top.speed, top.animate);
        return (
          <div key={l.key} className="absolute inset-0" style={style}>
            <LayerContent state={s} url={url} sound={live && sound} quiet={!live} />
          </div>
        );
      })}
    </div>
  );
}

function LayerContent({
  state,
  url,
  sound,
  quiet,
}: {
  state: LiveState;
  url: string | null;
  sound: boolean;
  quiet: boolean;
}) {
  if (state.blank) return <div className="absolute inset-0 bg-black" />;
  const m = state.media;
  if (m?.kind === "youtube") return <YouTubeLayer state={state} sound={sound} quiet={quiet} />;
  if (m && url) return <MediaLayer state={state} url={url} sound={sound} quiet={quiet} />;
  return <div className="absolute inset-0" style={{ background: state.background }} />;
}
