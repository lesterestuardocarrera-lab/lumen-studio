"use client";
// Sincroniza las canciones de este equipo con la nube (Supabase).
// Regla sencilla: si una canción cambió en dos aparatos, gana el cambio más
// reciente. Sin internet todo se guarda aquí y se sube al volver la conexión.

import { useEffect, useState } from "react";
import { getSupabase } from "./supabase";
import {
  loadDeleted,
  loadSongs,
  SONGS_EVENT,
  writeDeleted,
  writeSongs,
  type Song,
} from "./store";

const OWNER_KEY = "lumen.sync.owner"; // de qué cuenta son las canciones de aquí
const PUSHED_KEY = "lumen.sync.pushed.v1"; // { id: updatedAt } lo que ya tiene la nube

type Row = { id: string; data: Song; updated_at: number; deleted: boolean };

export type SyncStatus = "off" | "syncing" | "ok" | "offline" | "error";

let status: SyncStatus = "off";
let lastError = "";
const listeners = new Set<() => void>();
function setStatus(s: SyncStatus, err = "") {
  status = s;
  lastError = err;
  listeners.forEach((l) => l());
}

function loadPushed(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(PUSHED_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function changed() {
  window.dispatchEvent(new CustomEvent(SONGS_EVENT));
}

/** Aplica cambios que vienen de la nube. Devuelve true si algo cambió aquí. */
function applyRemote(rows: Row[]): boolean {
  const songs = loadSongs();
  const deleted = loadDeleted();
  const pushed = loadPushed();
  const byId = new Map(songs.map((s) => [s.id, s]));
  let dirty = false;
  for (const r of rows) {
    const local = byId.get(r.id);
    pushed[r.id] = Math.max(pushed[r.id] ?? 0, r.updated_at);
    if (r.deleted) {
      if (local && local.updatedAt <= r.updated_at) {
        byId.delete(r.id);
        dirty = true;
      }
      continue;
    }
    if ((deleted[r.id] ?? 0) >= r.updated_at) continue; // aquí se borró después
    if (!local || local.updatedAt < r.updated_at) {
      byId.set(r.id, { ...r.data, id: r.id, updatedAt: r.updated_at });
      delete deleted[r.id];
      dirty = true;
    }
  }
  localStorage.setItem(PUSHED_KEY, JSON.stringify(pushed));
  writeDeleted(deleted);
  if (dirty) {
    // Conserva el orden: las nuevas primero.
    const order = songs.map((s) => s.id).filter((id) => byId.has(id));
    const fresh = [...byId.keys()].filter((id) => !order.includes(id));
    writeSongs([...fresh, ...order].map((id) => byId.get(id)!));
    changed();
  }
  return dirty;
}

/** Sube lo que cambió aquí y la nube todavía no tiene. */
async function push(userId: string) {
  const sb = getSupabase();
  if (!sb) return;
  const pushed = loadPushed();
  const rows: (Omit<Row, "data"> & { data: Song | object; user_id: string })[] = [];
  for (const s of loadSongs()) {
    if (s.updatedAt > 0 && s.updatedAt > (pushed[s.id] ?? -1))
      rows.push({ user_id: userId, id: s.id, data: s, updated_at: s.updatedAt, deleted: false });
  }
  for (const [id, at] of Object.entries(loadDeleted())) {
    if (at > (pushed[id] ?? -1)) rows.push({ user_id: userId, id, data: {}, updated_at: at, deleted: true });
  }
  if (!rows.length) return;
  const { error } = await sb.from("songs").upsert(rows);
  if (error) throw error;
  const after = loadPushed();
  for (const r of rows) after[r.id] = Math.max(after[r.id] ?? 0, r.updated_at);
  localStorage.setItem(PUSHED_KEY, JSON.stringify(after));
}

let running: Promise<void> | null = null;

/** Sincronización completa: baja todo, mezcla y sube lo pendiente. */
export function syncNow(): Promise<void> {
  if (running) return running;
  running = (async () => {
    const sb = getSupabase();
    if (!sb) return setStatus("off");
    const { data } = await sb.auth.getSession();
    const user = data.session?.user;
    if (!user) return setStatus("off");
    if (!navigator.onLine) return setStatus("offline");

    // Si en este equipo había canciones de OTRA cuenta, no se mezclan.
    const owner = localStorage.getItem(OWNER_KEY);
    if (owner && owner !== user.id) {
      writeSongs([]);
      writeDeleted({});
      localStorage.removeItem(PUSHED_KEY);
      changed();
    }
    localStorage.setItem(OWNER_KEY, user.id);

    setStatus("syncing");
    try {
      const { data: rows, error } = await sb
        .from("songs")
        .select("id,data,updated_at,deleted")
        .eq("user_id", user.id);
      if (error) throw error;
      applyRemote((rows ?? []) as Row[]);
      await push(user.id);
      setStatus("ok");
    } catch (e) {
      setStatus(navigator.onLine ? "error" : "offline", e instanceof Error ? e.message : String(e));
    }
  })().finally(() => {
    running = null;
  });
  return running;
}

/**
 * Mantiene las canciones sincronizadas mientras la página está abierta:
 * al abrir, al volver el internet, al editar (con una pequeña espera) y al
 * instante cuando otro aparato cambia algo.
 */
export function useCloudSync(userId: string | null | undefined) {
  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !userId) return;
    syncNow();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onEdit = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!navigator.onLine) return setStatus("offline");
        setStatus("syncing");
        push(userId)
          .then(() => setStatus("ok"))
          .catch((e) => setStatus("error", e?.message ?? String(e)));
      }, 1500);
    };
    const onOnline = () => syncNow();
    const onOffline = () => setStatus("offline");
    const onVisible = () => document.visibilityState === "visible" && syncNow();
    window.addEventListener("lumen:songs-edited", onEdit);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisible);

    const ch = sb
      .channel(`songs:${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "songs", filter: `user_id=eq.${userId}` },
        (p) => {
          const row = p.new as Row | undefined;
          if (row?.id) applyRemote([row]);
        },
      )
      .subscribe((s) => {
        // Al reconectar el canal, pone al día lo que se perdió mientras tanto.
        if (s === "SUBSCRIBED") syncNow();
      });

    return () => {
      clearTimeout(timer);
      window.removeEventListener("lumen:songs-edited", onEdit);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisible);
      sb.removeChannel(ch);
    };
  }, [userId]);
}

export function useSyncStatus(): { status: SyncStatus; error: string } {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return { status, error: lastError };
}

/** Al cerrar sesión: deja de sincronizar (las canciones se quedan aquí). */
export function forgetSync() {
  setStatus("off");
}
