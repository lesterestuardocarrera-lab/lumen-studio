"use client";
// Imagen o video personal, a pantalla completa (como diapositiva o fondo).
import { useEffect, useRef, useState } from "react";
import { sendStatus } from "@/lib/mediaStatus";
import { SoundButton } from "./YouTubeLayer";
import type { LiveState } from "@/lib/store";

export default function MediaLayer({
  state,
  url,
  sound = false,
  quiet = false,
}: {
  state: LiveState;
  url: string;
  sound?: boolean; // solo una salida reproduce el audio
  quiet?: boolean; // capa que está saliendo: no avisa al operador
}) {
  const media = state.media!;
  const ref = useRef<HTMLVideoElement>(null);
  const [needsClick, setNeedsClick] = useState(false);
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
        // El navegador no deja reproducir con sonido sin un clic: sin sonido y avisar.
        v.muted = true;
        v.play().catch(() => {});
        if (sound && !state.videoMuted) setNeedsClick(true);
      });
  }, [sound, state.videoMuted, state.videoVolume, state.videoLoop, state.videoPaused, url]);

  useEffect(() => {
    if (ref.current && state.videoRestart) ref.current.currentTime = 0;
  }, [state.videoRestart]);

  // Solo cuando llega un salto nuevo (cada uno trae su número n).
  const seekN = state.videoSeek?.n;
  const seekT = state.videoSeek?.t;
  useEffect(() => {
    if (ref.current && seekN && seekT != null) ref.current.currentTime = seekT;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seekN]);

  // Enviar tiempo al operador.
  useEffect(() => {
    if (quiet || media.kind !== "video") return;
    const t = setInterval(() => {
      const v = ref.current;
      if (v) sendStatus({ time: v.currentTime, duration: v.duration || 0, playing: !v.paused, needsClick, sound, muted: v.muted });
    }, 500);
    return () => clearInterval(t);
  }, [sound, quiet, media.kind, needsClick]);

  // Un clic en el proyector activa el sonido.
  useEffect(() => {
    if (!needsClick) return;
    const onClick = () => {
      setNeedsClick(false);
      const v = ref.current;
      if (v) {
        v.muted = false;
        v.play().catch(() => {});
      }
    };
    window.addEventListener("pointerdown", onClick);
    window.addEventListener("keydown", onClick);
    return () => {
      window.removeEventListener("pointerdown", onClick);
      window.removeEventListener("keydown", onClick);
    };
  }, [needsClick]);

  if (media.kind === "image") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={media.name} style={style} />;
  }
  return (
    <>
      <video ref={ref} src={url} style={style} playsInline autoPlay muted={!sound} preload="auto" disablePictureInPicture disableRemotePlayback />
      {needsClick && !quiet && media.mode === "slide" && <SoundButton />}
    </>
  );
}
