"use client";
// Control remoto: la PC de cabina («anfitrión») y el iPad o celular («control»)
// se hablan por un canal privado de la cuenta en Supabase Realtime.
// La PC sigue proyectando aunque se caiga el internet; solo el control
// remoto deja de funcionar mientras tanto.

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabase } from "./supabase";
import type { Slide } from "./slides";
import type { LiveState } from "./store";

export type RemoteCommand =
  | { t: "next" }
  | { t: "prev" }
  | { t: "goto"; i: number } // diapositiva del bloque en vivo
  | { t: "song"; id: string; i: number } // proyectar una canción desde la diapositiva i
  | { t: "blank" }
  | { t: "hideText" }
  | { t: "clear" }
  | { t: "bg"; css: string }
  | { t: "mediaOff" }
  | { t: "video"; paused: boolean }
  | { t: "fontScale"; v: number };

export type HostState = {
  hostId: string;
  name: string;
  activeAt: number; // último cambio real (no cuenta los latidos)
  live: LiveState;
  deck: { title: string; key: string; slides: Slide[] } | null;
  index: number | null;
};

const topic = (userId: string) => `lumen:${userId}`;

function tabId() {
  let id = sessionStorage.getItem("lumen.tabId");
  if (!id) {
    id = Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("lumen.tabId", id);
  }
  return id;
}

export function deviceName(): string {
  const saved = localStorage.getItem("lumen.deviceName");
  if (saved) return saved;
  const ua = navigator.userAgent;
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
  if (/Android|iPhone/.test(ua)) return "Celular";
  return "Computadora";
}

function openChannel(userId: string): RealtimeChannel | null {
  const sb = getSupabase();
  if (!sb) return null;
  return sb.channel(topic(userId), { config: { private: true, broadcast: { self: false } } });
}

/**
 * Para el operador: anuncia lo que está en vivo y obedece las órdenes del
 * control remoto. `snapshot` se vuelve a enviar cada vez que cambia.
 */
export function useRemoteHost(
  userId: string | null | undefined,
  snapshot: Omit<HostState, "hostId" | "name" | "activeAt">,
  onCommand: (c: RemoteCommand) => void,
) {
  const chRef = useRef<RealtimeChannel | null>(null);
  const readyRef = useRef(false);
  const stateRef = useRef<HostState | null>(null);
  const cmdRef = useRef(onCommand);
  const [remotes, setRemotes] = useState(0); // controles conectados ahora
  useEffect(() => {
    cmdRef.current = onCommand;
  });

  const json = JSON.stringify(snapshot);
  useEffect(() => {
    if (!userId) return;
    // Al abrir la página no cuenta como actividad: así el control sigue
    // eligiendo la PC que de verdad se está usando.
    stateRef.current = {
      ...(JSON.parse(json) as HostState),
      hostId: tabId(),
      name: deviceName(),
      activeAt: stateRef.current ? Date.now() : 0,
    };
    if (readyRef.current)
      chRef.current?.send({ type: "broadcast", event: "state", payload: stateRef.current });
  }, [json, userId]);

  useEffect(() => {
    if (!userId) return;
    const ch = openChannel(userId);
    if (!ch) return;
    chRef.current = ch;
    const sendState = () => {
      if (readyRef.current && stateRef.current)
        ch.send({ type: "broadcast", event: "state", payload: stateRef.current });
    };
    ch.on("broadcast", { event: "hello" }, sendState)
      .on("broadcast", { event: "cmd" }, ({ payload }) => {
        if (payload?.to === tabId() && payload.cmd) cmdRef.current(payload.cmd as RemoteCommand);
      })
      .on("presence", { event: "sync" }, () => {
        const all = Object.values(ch.presenceState()).flat() as { role?: string }[];
        setRemotes(all.filter((p) => p.role === "control").length);
      })
      .subscribe((s) => {
        readyRef.current = s === "SUBSCRIBED";
        if (s === "SUBSCRIBED") {
          ch.track({ role: "host", id: tabId() });
          sendState();
        }
      });
    // Latido: así el control sabe que la PC sigue ahí.
    const beat = setInterval(sendState, 10000);
    return () => {
      clearInterval(beat);
      readyRef.current = false;
      chRef.current = null;
      getSupabase()?.removeChannel(ch);
    };
  }, [userId]);

  return { remotes };
}

/** Para el iPad o celular: recibe lo que pasa en la PC y le manda órdenes. */
export function useRemoteControl(userId: string | null | undefined) {
  const [hosts, setHosts] = useState<Record<string, HostState & { seenAt: number }>>({});
  const [connected, setConnected] = useState(false);
  const chRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!userId) return;
    const ch = openChannel(userId);
    if (!ch) return;
    chRef.current = ch;
    ch.on("broadcast", { event: "state" }, ({ payload }) => {
      const h = payload as HostState;
      if (h?.hostId) setHosts((prev) => ({ ...prev, [h.hostId]: { ...h, seenAt: Date.now() } }));
    }).subscribe((s) => {
      setConnected(s === "SUBSCRIBED");
      if (s === "SUBSCRIBED") {
        ch.track({ role: "control", name: deviceName() });
        ch.send({ type: "broadcast", event: "hello", payload: {} });
      }
    });
    // Quita las PCs que dejaron de dar señales (más de 30 s).
    const prune = setInterval(() => {
      setHosts((prev) => {
        const now = Date.now();
        const next = Object.fromEntries(Object.entries(prev).filter(([, h]) => now - h.seenAt < 30000));
        return Object.keys(next).length === Object.keys(prev).length ? prev : next;
      });
    }, 5000);
    // Al volver a la app (el iPad se bloqueó), pide el estado de nuevo.
    const onVisible = () => {
      if (document.visibilityState === "visible")
        ch.send({ type: "broadcast", event: "hello", payload: {} });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(prune);
      document.removeEventListener("visibilitychange", onVisible);
      chRef.current = null;
      getSupabase()?.removeChannel(ch);
    };
  }, [userId]);

  const send = (to: string, cmd: RemoteCommand) =>
    chRef.current?.send({ type: "broadcast", event: "cmd", payload: { to, cmd } });

  return { hosts, connected, send };
}
