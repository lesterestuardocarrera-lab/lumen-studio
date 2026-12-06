"use client";
// Ventana de salida: se abre en el proyector / segunda pantalla.

import SlideView from "@/components/SlideView";
import { useLiveState } from "@/lib/store";

export default function Salida() {
  const state = useLiveState();
  const fullscreen = () => document.documentElement.requestFullscreen?.();
  return (
    <main className="fixed inset-0 cursor-none bg-black" onDoubleClick={fullscreen}>
      <SlideView state={state} className="h-full w-full" />
    </main>
  );
}
