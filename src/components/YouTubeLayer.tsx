"use client";
// Video de YouTube con el reproductor oficial, controlado desde el operador.
import { useEffect, useRef, useState } from "react";
import type { LiveState } from "@/lib/store";
import { embedUrl } from "@/lib/youtube";

const ORIGIN = "https://www.youtube-nocookie.com";

export default function YouTubeLayer({ state, sound }: { state: LiveState; sound: boolean }) {
  const media = state.media!;
  const ref = useRef<HTMLIFrameElement>(null);
  const [needsClick, setNeedsClick] = useState(false);
  const playing = useRef(false);
  const loopRef = useRef(state.videoLoop);
  useEffect(() => {
    loopRef.current = state.videoLoop;
  }, [state.videoLoop]);

  const cmd = (func: string, args: unknown[] = []) =>
    ref.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), ORIGIN);

  // Escuchar el estado del reproductor.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== ORIGIN || typeof e.data !== "string") return;
      try {
        const d = JSON.parse(e.data);
        const st = d.info?.playerState ?? (d.event === "onStateChange" ? d.info : undefined);
        if (typeof st === "number") {
          playing.current = st === 1;
          // Terminó: si «Repetir» está activo, vuelve a empezar.
          if (st === 0 && loopRef.current) {
            cmd("seekTo", [media.start ?? 0, true]);
            cmd("playVideo");
          }
        }
      } catch {
        /* ignorar */
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onLoad = () => {
    ref.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), ORIGIN);
    applyAudio();
    // Si el navegador no dejó arrancar con sonido, arrancar sin sonido y avisar.
    setTimeout(() => {
      if (!playing.current && !state.videoPaused) {
        cmd("mute");
        cmd("playVideo");
        if (sound && !state.videoMuted) setNeedsClick(true);
      }
    }, 2500);
  };

  const applyAudio = () => {
    if (!sound || state.videoMuted) cmd("mute");
    else {
      cmd("unMute");
      cmd("setVolume", [state.videoVolume]);
    }
  };

  useEffect(() => {
    applyAudio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sound, state.videoMuted, state.videoVolume]);

  useEffect(() => {
    cmd(state.videoPaused ? "pauseVideo" : "playVideo");
  }, [state.videoPaused]);

  useEffect(() => {
    if (state.videoRestart) {
      cmd("seekTo", [media.start ?? 0, true]);
      cmd("playVideo");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.videoRestart]);

  // Un clic en la ventana del proyector permite activar el sonido.
  useEffect(() => {
    if (!needsClick) return;
    const onClick = () => {
      setNeedsClick(false);
      applyAudio();
      cmd("playVideo");
    };
    window.addEventListener("pointerdown", onClick, { once: true });
    return () => window.removeEventListener("pointerdown", onClick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsClick]);

  return (
    <>
      <iframe
        ref={ref}
        key={media.id}
        src={embedUrl(media.ytId!, media.start ?? 0)}
        onLoad={onLoad}
        allow="autoplay; encrypted-media"
        className="pointer-events-none absolute inset-0 h-full w-full border-0 bg-black"
        style={{ transform: "translateZ(0)" }}
        title={media.name}
      />
      {needsClick && (
        <div className="absolute inset-x-0 top-6 flex justify-center">
          <span className="rounded-full bg-black/80 px-4 py-2 text-sm text-white ring-1 ring-white/30">
            🔇 Haz un clic aquí para activar el sonido del video
          </span>
        </div>
      )}
    </>
  );
}
