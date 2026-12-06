"use client";
// Video de YouTube con la API oficial del reproductor, controlado desde el operador.
import { useEffect, useRef, useState } from "react";
import type { LiveState } from "@/lib/store";
import { sendStatus } from "@/lib/mediaStatus";

type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allow: boolean): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setVolume(v: number): void;
  getPlayerState(): number;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
};
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, o: unknown) => YTPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<void> | null = null;
function loadApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  apiPromise ??= new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  });
  return apiPromise;
}

export default function YouTubeLayer({
  state,
  sound,
  quiet = false,
}: {
  state: LiveState;
  sound: boolean;
  quiet?: boolean; // capa que está saliendo: no avisa al operador
}) {
  const media = state.media!;
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [needsClick, setNeedsClick] = useState(false);
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  });

  const wantSound = () => sound && !latest.current.videoMuted;

  const applyAudio = () => {
    const p = player.current;
    if (!p) return;
    if (wantSound()) {
      p.unMute();
      p.setVolume(latest.current.videoVolume ?? 100);
    } else p.mute();
  };

  // Intenta reproducir; si el navegador bloquea el sonido, sigue sin sonido y avisa.
  const play = () => {
    const p = player.current;
    if (!p) return;
    applyAudio();
    p.playVideo();
    setTimeout(() => {
      if (!player.current || latest.current.videoPaused) return;
      const st = p.getPlayerState();
      if (st !== 1 && st !== 3) {
        // El navegador no dejó reproducir con sonido: sigue en silencio y avisa.
        p.mute();
        p.playVideo();
        if (wantSound()) setNeedsClick(true);
      } else if (wantSound() && p.isMuted()) {
        // YouTube a veces arranca en silencio por su cuenta.
        setNeedsClick(true);
      }
    }, 1500);
  };

  // Crear el reproductor
  useEffect(() => {
    let alive = true;
    loadApi().then(() => {
      if (!alive || !host.current || !window.YT) return;
      const el = document.createElement("div");
      host.current.appendChild(el);
      player.current = new window.YT.Player(el, {
        host: "https://www.youtube-nocookie.com",
        videoId: media.ytId,
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 0,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          iv_load_policy: 3,
          disablekb: 1,
          fs: 0,
          start: media.start ?? 0,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            if (!alive) return;
            setReady(true);
            applyAudio();
            if (!latest.current.videoPaused) play();
          },
          onStateChange: (e: { data: number }) => {
            if (e.data === 0 && latest.current.videoLoop) {
              player.current?.seekTo(media.start ?? 0, true);
              player.current?.playVideo();
            }
          },
        },
      });
    });
    return () => {
      alive = false;
      player.current?.destroy();
      player.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media.id]);

  useEffect(() => {
    if (ready) applyAudio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, sound, state.videoMuted, state.videoVolume]);

  useEffect(() => {
    if (!ready) return;
    if (state.videoPaused) player.current?.pauseVideo();
    else play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, state.videoPaused]);

  useEffect(() => {
    if (ready && state.videoRestart) player.current?.seekTo(media.start ?? 0, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.videoRestart]);

  // Solo cuando llega un salto nuevo (cada uno trae su número n).
  const seekN = state.videoSeek?.n;
  useEffect(() => {
    const s = latest.current.videoSeek;
    if (ready && s && seekN) player.current?.seekTo(s.t, true);
  }, [ready, seekN]);

  // Enviar tiempo y estado al operador.
  useEffect(() => {
    if (!ready || quiet) return;
    const t = setInterval(() => {
      const p = player.current;
      if (!p) return;
      sendStatus({
        time: p.getCurrentTime() || 0,
        duration: p.getDuration() || 0,
        playing: p.getPlayerState() === 1,
        needsClick,
        sound,
        muted: p.isMuted(),
      });
    }, 500);
    return () => clearInterval(t);
  }, [sound, quiet, ready, needsClick]);

  // Un clic en la ventana del proyector activa el sonido.
  useEffect(() => {
    if (!needsClick) return;
    const onClick = () => {
      const p = player.current;
      if (!p) return;
      applyAudio();
      if (!latest.current.videoPaused) p.playVideo();
      setTimeout(() => {
        // Si YouTube sigue en silencio, el botón se queda para otro clic.
        if (!wantSound() || !p.isMuted()) setNeedsClick(false);
      }, 600);
    };
    window.addEventListener("pointerdown", onClick);
    window.addEventListener("keydown", onClick);
    return () => {
      window.removeEventListener("pointerdown", onClick);
      window.removeEventListener("keydown", onClick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsClick]);

  return (
    <>
      <div
        ref={host}
        className="pointer-events-none absolute inset-0 bg-black [&>iframe]:h-full [&>iframe]:w-full"
        style={{ transform: "translateZ(0)" }}
      />
      {needsClick && !quiet && <SoundButton />}
    </>
  );
}

export function SoundButton() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <span className="cursor-pointer rounded-2xl bg-black/80 px-6 py-4 text-xl font-semibold text-white ring-2 ring-white/40">
        🔊 Haz clic aquí para activar el sonido
      </span>
    </div>
  );
}
