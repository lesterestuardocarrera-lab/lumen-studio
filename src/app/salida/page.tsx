"use client";
// Ventana de salida: se abre en el proyector / segunda pantalla.
// /salida?o=<id> usa la configuración de esa salida.

import { useEffect, useState } from "react";
import SlideView from "@/components/SlideView";
import StageView from "@/components/StageView";
import { useLiveState } from "@/lib/store";
import { useLiveMediaUrl } from "@/lib/media";
import { connectOutput } from "@/lib/projector";
import { DEFAULT_OUTPUTS, getOutput, loadOutputs, parseResolution, type OutputConfig } from "@/lib/outputs";

export default function Salida() {
  const state = useLiveState();
  const [isFull, setIsFull] = useState(true);
  const [cfg, setCfg] = useState<OutputConfig>(DEFAULT_OUTPUTS[0]);
  const [sound, setSound] = useState(false);
  const mediaUrl = useLiveMediaUrl(state.media?.id);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("o");
    const disconnect = connectOutput(id);
    const load = () => {
      const c = getOutput(id);
      setCfg(c);
      // Solo la primera salida de congregación reproduce el sonido de los videos.
      // Si no hay ninguna activa en la lista, suena esta (si es de congregación).
      const first = loadOutputs().find((o) => o.enabled !== false && o.type === "audience");
      setSound(c.type !== "stage" && (!first || first.id === c.id));
      document.title = `Lumen · ${c.name}`;
    };
    load();
    const onStorage = (e: StorageEvent) => {
      if (e.key === "lumen.outputs.v1") load();
    };
    window.addEventListener("storage", onStorage);

    const update = () => setIsFull(!!document.fullscreenElement);
    update();
    document.addEventListener("fullscreenchange", update);
    document.documentElement.requestFullscreen?.().catch(() => {});
    return () => {
      disconnect();
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("fullscreenchange", update);
    };
  }, []);

  const goFull = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  };

  // Resolución fija: el lienzo mantiene esa proporción, centrado con bordes negros.
  const res = parseResolution(cfg.resolution);
  const boxStyle: React.CSSProperties = res
    ? {
        aspectRatio: `${res[0]} / ${res[1]}`,
        width: `min(100vw, calc(100vh * ${res[0] / res[1]}))`,
      }
    : { width: "100%", height: "100%" };

  return (
    <main
      className={`fixed inset-0 flex items-center justify-center bg-black ${isFull ? "cursor-none" : "cursor-pointer"}`}
      onClick={goFull}
      onKeyDown={goFull}
      tabIndex={0}
    >
      <div style={boxStyle} className="relative">
        {cfg.type === "stage" ? (
          <StageView state={state} showClock={cfg.showClock} className="h-full w-full" />
        ) : (
          <SlideView state={state} className="h-full w-full" animate mediaUrl={mediaUrl} sound={sound} />
        )}
      </div>
      {!isFull && (
        <div className="absolute inset-x-0 bottom-6 flex justify-center">
          <span className="rounded-full bg-black/70 px-4 py-2 text-sm text-white/80 ring-1 ring-white/20">
            {cfg.name} · haz clic aquí para pantalla completa
          </span>
        </div>
      )}
    </main>
  );
}
