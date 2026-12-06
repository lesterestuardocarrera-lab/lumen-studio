"use client";
// Imagen o video personal, a pantalla completa (como diapositiva o fondo).
import { useEffect, useRef } from "react";
import type { LiveState } from "@/lib/store";

export default function MediaLayer({
  state,
  url,
  sound = false,
}: {
  state: LiveState;
  url: string;
  sound?: boolean; // solo una salida reproduce el audio
}) {
  const media = state.media!;
  const ref = useRef<HTMLVideoElement>(null);
  const style: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: media.fit,
    background: "#000",
    // Capa propia en la GPU: el video no obliga a redibujar la letra.
    transform: "translateZ(0)",
    willChange: "transform",
  };

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = !sound || state.videoMuted;
    v.volume = Math.min(1, Math.max(0, (state.videoVolume ?? 100) / 100));
    v.loop = state.videoLoop;
    if (state.videoPaused) v.pause();
    else
      v.play().catch(() => {
        // El navegador no deja reproducir con sonido sin un clic: sin sonido.
        v.muted = true;
        v.play().catch(() => {});
      });
  }, [sound, state.videoMuted, state.videoVolume, state.videoLoop, state.videoPaused, url]);

  useEffect(() => {
    if (ref.current && state.videoRestart) ref.current.currentTime = 0;
  }, [state.videoRestart]);

  if (media.kind === "image") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={media.name} style={style} />;
  }
  return <video ref={ref} src={url} style={style} playsInline autoPlay muted={!sound} preload="auto" disablePictureInPicture disableRemotePlayback />;
}
