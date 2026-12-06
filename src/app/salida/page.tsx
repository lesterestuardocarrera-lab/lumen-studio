"use client";
// Ventana de salida: se abre en el proyector / segunda pantalla.

import { useEffect, useState } from "react";
import SlideView from "@/components/SlideView";
import { useLiveState } from "@/lib/store";

export default function Salida() {
  const state = useLiveState();
  const [isFull, setIsFull] = useState(true);

  useEffect(() => {
    const update = () => setIsFull(!!document.fullscreenElement);
    update();
    document.addEventListener("fullscreenchange", update);
    // Intento automático (funciona si el navegador lo permite).
    document.documentElement.requestFullscreen?.().catch(() => {});
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  const goFull = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  };

  return (
    <main
      className={`fixed inset-0 bg-black ${isFull ? "cursor-none" : "cursor-pointer"}`}
      onClick={goFull}
      onKeyDown={goFull}
      tabIndex={0}
    >
      <SlideView state={state} className="h-full w-full" />
      {!isFull && (
        <div className="absolute inset-x-0 bottom-6 flex justify-center">
          <span className="rounded-full bg-black/70 px-4 py-2 text-sm text-white/80 ring-1 ring-white/20">
            Haz clic aquí para pantalla completa
          </span>
        </div>
      )}
    </main>
  );
}
