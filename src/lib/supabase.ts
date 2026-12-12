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
  if (m.includes("rate limit")) return "Demasiados intentos. Espera unos minutos y vuelve a probar.";
  if (m.includes("fetch")) return "No hay conexión con la nube. Revisa el internet.";
  return msg;
}
