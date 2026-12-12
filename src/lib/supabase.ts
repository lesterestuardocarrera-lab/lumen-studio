"use client";
// Conexión con Supabase (cuentas, nube y control remoto).
// Si las variables no están puestas, Lumen sigue funcionando solo en este
// equipo, como antes.

import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;

export function cloudConfigured() {
  return !!(URL && KEY);
}

export function getSupabase(): SupabaseClient | null {
  if (typeof window === "undefined" || !URL || !KEY) return null;
  if (!client) {
    client = createClient(URL, KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "lumen.auth" },
    });
  }
  return client;
}

export type Profile = {
  id: string;
  church_name: string | null;
  plan: string; // "trial" | "active" | "expired" (pagos: más adelante)
  trial_ends_at: string | null;
};

/** Sesión actual. `undefined` = todavía cargando; `null` = sin sesión. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSession(null);
      return;
    }
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

/** Traduce los errores más comunes de Supabase a palabras sencillas. */
export function authErrorText(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "Correo o contraseña incorrectos.";
  if (m.includes("email not confirmed"))
    return "Falta confirmar tu correo: abre el mensaje que te enviamos y pulsa el enlace.";
  if (m.includes("already registered")) return "Ese correo ya tiene cuenta. Usa «Entrar».";
  if (m.includes("password should be")) return "La contraseña debe tener al menos 6 caracteres.";
  if (m.includes("different from the old"))
    return "La contraseña nueva tiene que ser distinta de la anterior.";
  if (m.includes("weak") || m.includes("pwned")) return "Esa contraseña es muy fácil de adivinar. Usa una más larga.";
  if (m.includes("valid email") || m.includes("invalid format")) return "Revisa el correo: parece que está mal escrito.";
  if (m.includes("security purposes"))
    return "Por seguridad, espera un minuto antes de pedirlo otra vez.";
  if (m.includes("sending") && m.includes("email"))
    return "No se pudo enviar el correo ahora. Espera unos minutos y vuelve a intentar.";
  if (m.includes("rate limit")) return "Demasiados intentos. Espera unos minutos y vuelve a probar.";
  if (m.includes("fetch")) return "No hay conexión con la nube. Revisa el internet.";
  return msg;
}

/** Perfil de la cuenta (nombre de la iglesia, plan y días de prueba). */
export function useProfile(session: Session | null | undefined) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [now, setNow] = useState(0);
  const userId = session?.user.id;
  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !userId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setProfile(null);
      return;
    }
    let alive = true;
    const load = () =>
      sb
        .from("profiles")
        .select("id,church_name,plan,trial_ends_at")
        .eq("id", userId)
        .maybeSingle()
        .then(({ data }) => {
          if (!alive) return;
          setProfile(data as Profile | null);
          setNow(Date.now());
        });
    load();
    window.addEventListener("lumen:profile", load);
    return () => {
      alive = false;
      window.removeEventListener("lumen:profile", load);
    };
  }, [userId]);
  const daysLeft =
    profile?.trial_ends_at && now
      ? Math.max(0, Math.ceil((new Date(profile.trial_ends_at).getTime() - now) / 86400000))
      : null;
  return { profile, daysLeft };
}

/**
 * Cierra la sesión SOLO en este aparato (el iPad o la otra PC siguen
 * conectados). Las canciones se quedan guardadas aquí.
 */
export async function signOutHere() {
  const sb = getSupabase();
  if (!sb) return;
  try {
    await sb.auth.signOut({ scope: "local" });
  } catch {
    /* sin internet: igual se borra la sesión de este equipo */
  }
}

/** Texto corto del plan para mostrar. */
export function planLabel(profile: Profile | null, daysLeft: number | null): string | null {
  if (!profile) return null;
  if (profile.plan === "active") return "Plan activo";
  if (profile.plan === "trial" && daysLeft !== null)
    return daysLeft > 0
      ? `Prueba gratis · ${daysLeft} ${daysLeft === 1 ? "día" : "días"}`
      : "Prueba gratis terminada";
  if (profile.plan === "expired") return "Plan vencido";
  return null;
}

/**
 * ¿Hay una sesión guardada en este equipo? Sin internet Supabase no puede
 * renovar la sesión y responde «sin sesión»; con esto el operador sigue
 * abriendo aunque se caiga el internet del templo.
 */
export function hasStoredSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return !!localStorage.getItem("lumen.auth");
  } catch {
    return false;
  }
}

export function useOffline(): boolean {
  const [off, setOff] = useState(false);
  useEffect(() => {
    const u = () => setOff(!navigator.onLine);
    u();
    window.addEventListener("online", u);
    window.addEventListener("offline", u);
    return () => {
      window.removeEventListener("online", u);
      window.removeEventListener("offline", u);
    };
  }, []);
  return off;
}
