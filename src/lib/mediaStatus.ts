"use client";
// Estado del video que suena en el proyector (tiempo, duración, si necesita un
// clic para el sonido). Lo envía la salida principal y lo lee el operador.
import { useEffect, useState } from "react";

export type MediaStatus = {
  time: number;
  duration: number;
  playing: boolean;
  needsClick: boolean; // el navegador bloqueó el sonido hasta un clic en el proyector
};

const CHANNEL = "lumen-media-status";
let ch: BroadcastChannel | null = null;

export function sendStatus(s: MediaStatus) {
  if (typeof window === "undefined") return;
  ch ??= new BroadcastChannel(CHANNEL);
  ch.postMessage(s);
}

export function useMediaStatus(active: boolean): MediaStatus | null {
  const [st, setSt] = useState<MediaStatus | null>(null);
  useEffect(() => {
    if (!active) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSt(null);
      return;
    }
    const c = new BroadcastChannel(CHANNEL);
    c.onmessage = (e) => setSt(e.data as MediaStatus);
    return () => c.close();
  }, [active]);
  return st;
}

export const fmtTime = (s: number) => {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const ss = String(Math.floor(s % 60)).padStart(2, "0");
  return h ? `${h}:${String(m % 60).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};
