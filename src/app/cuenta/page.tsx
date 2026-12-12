"use client";
// Cuenta: crear cuenta, entrar, salir y ver la prueba gratis.

import { useEffect, useState } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import {
  authErrorText,
  cloudConfigured,
  getSupabase,
  useSession,
  type Profile,
} from "@/lib/supabase";
import { forgetSync, syncNow } from "@/lib/sync";

const input =
  "mt-1 w-full rounded-md bg-noche-900 px-3 py-2.5 text-base outline-none ring-1 ring-noche-700 focus:ring-vitral-500";

export default function Cuenta() {
  const session = useSession();
  const [mode, setMode] = useState<"login" | "signup" | "forgot" | "recovery">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [church, setChurch] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [next, setNext] = useState("/operador");

  useEffect(() => {
    const n = new URLSearchParams(window.location.search).get("next");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (n === "/control" || n === "/operador") setNext(n);
    const sb = getSupabase();
    if (!sb) return;
    // Llegó desde el enlace de «Olvidé mi contraseña».
    const { data } = sb.auth.onAuthStateChange((e) => {
      if (e === "PASSWORD_RECOVERY") setMode("recovery");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb || !session) return;
    sb.from("profiles")
      .select("id,church_name,plan,trial_ends_at")
      .eq("id", session.user.id)
      .maybeSingle()
      .then(({ data }) => setProfile(data as Profile | null));
  }, [session]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setMsg(null);
    try {
      if (mode === "login") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await syncNow();
        window.location.href = next;
      } else if (mode === "signup") {
        const { data, error } = await sb.auth.signUp({
          email,
          password,
          options: {
            data: { church_name: church.trim() || null },
            emailRedirectTo: `${window.location.origin}/cuenta`,
          },
        });
        if (error) throw error;
        if (data.session) {
          await syncNow();
          window.location.href = next;
        } else
          setMsg({
            ok: true,
            text: "¡Listo! Te enviamos un correo. Ábrelo y pulsa el enlace para confirmar tu cuenta; después vuelve aquí y entra.",
          });
      } else if (mode === "forgot") {
        const { error } = await sb.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/cuenta`,
        });
        if (error) throw error;
        setMsg({ ok: true, text: "Te enviamos un correo con un enlace para poner una contraseña nueva." });
      } else {
        const { error } = await sb.auth.updateUser({ password });
        if (error) throw error;
        setMode("login");
        setMsg({ ok: true, text: "Contraseña cambiada." });
      }
    } catch (err) {
      setMsg({ ok: false, text: authErrorText(err instanceof Error ? err.message : String(err)) });
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await getSupabase()?.auth.signOut();
    forgetSync();
    setProfile(null);
  };

  const [now, setNow] = useState(0);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
  }, [profile]);
  const daysLeft =
    profile?.trial_ends_at && now
      ? Math.max(0, Math.ceil((new Date(profile.trial_ends_at).getTime() - now) / 86400000))
      : null;

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#2e2480,transparent_60%)] px-4 py-6">
      <header className="mx-auto flex max-w-md items-center justify-between">
        <Link href="/" aria-label="Inicio">
          <Logo size={26} />
        </Link>
        <Link href="/operador" className="text-sm text-noche-300 hover:text-white">
          Ir al operador →
        </Link>
      </header>

      <main className="mx-auto mt-10 max-w-md rounded-2xl border border-noche-800 bg-noche-950/80 p-6">
        {!cloudConfigured() ? (
          <p className="text-noche-300">
            Las cuentas todavía no están activadas en este sitio. Lumen funciona
            igual, guardando todo en este equipo.
          </p>
        ) : session === undefined ? (
          <p className="text-noche-400">Cargando…</p>
        ) : session && mode !== "recovery" ? (
          <div className="space-y-5">
            <div>
              <h1 className="font-display text-2xl font-bold">Mi cuenta</h1>
              <p className="mt-1 truncate text-noche-300">{session.user.email}</p>
              {profile?.church_name && (
                <p className="text-sm text-noche-400">{profile.church_name}</p>
              )}
            </div>
            {profile?.plan === "trial" && daysLeft !== null && (
              <div className="rounded-lg border border-oro/30 bg-oro/10 p-3 text-sm text-oro">
                Prueba gratis: te quedan {daysLeft} {daysLeft === 1 ? "día" : "días"}.
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Link
                href="/operador"
                className="rounded-lg bg-vitral-500 px-4 py-3 text-center font-semibold text-noche-950 hover:bg-vitral-400"
              >
                🖥 Operador (PC)
              </Link>
              <Link
                href="/control"
                className="rounded-lg border border-vitral-500/50 px-4 py-3 text-center font-semibold text-vitral-200 hover:bg-vitral-500/10"
              >
                📱 Control remoto
              </Link>
            </div>
            <p className="text-sm leading-relaxed text-noche-400">
              Abre esta misma cuenta en la PC de cabina y en tu iPad o celular:
              las canciones se sincronizan solas, y desde «Control remoto» manejas
              la proyección aunque no estés en cabina.
            </p>
            <button
              onClick={logout}
              className="w-full rounded-lg border border-noche-700 py-2.5 text-sm hover:bg-noche-900"
            >
              Cerrar sesión
            </button>
            <p className="text-xs text-noche-500">
              Al cerrar sesión tus canciones se quedan en este equipo.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <h1 className="font-display text-2xl font-bold">
              {mode === "login"
                ? "Entrar"
                : mode === "signup"
                  ? "Crear cuenta"
                  : mode === "forgot"
                    ? "Olvidé mi contraseña"
                    : "Nueva contraseña"}
            </h1>
            {mode === "signup" && (
              <p className="text-sm text-noche-300">
                14 días gratis, sin tarjeta. Usa la misma cuenta en la PC, el iPad y el celular.
              </p>
            )}
            {mode !== "recovery" && (
              <label className="block text-sm">
                Correo
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={input}
                />
              </label>
            )}
            {mode !== "forgot" && (
              <label className="block text-sm">
                {mode === "recovery" ? "Contraseña nueva" : "Contraseña"}
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={input}
                />
              </label>
            )}
            {mode === "signup" && (
              <label className="block text-sm">
                Nombre de tu iglesia (opcional)
                <input value={church} onChange={(e) => setChurch(e.target.value)} className={input} />
              </label>
            )}
            {msg && (
              <p
                className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-vitral-500/15 text-vitral-200" : "bg-red-500/15 text-red-200"}`}
              >
                {msg.text}
              </p>
            )}
            <button
              disabled={busy}
              className="w-full rounded-lg bg-vitral-500 py-3 font-semibold text-noche-950 hover:bg-vitral-400 disabled:opacity-50"
            >
              {busy
                ? "Un momento…"
                : mode === "login"
                  ? "Entrar"
                  : mode === "signup"
                    ? "Crear mi cuenta"
                    : mode === "forgot"
                      ? "Enviarme el enlace"
                      : "Guardar contraseña"}
            </button>
            <div className="flex justify-between text-sm">
              {mode === "login" ? (
                <>
                  <button type="button" onClick={() => setMode("signup")} className="text-vitral-300 hover:underline">
                    Crear cuenta nueva
                  </button>
                  <button type="button" onClick={() => setMode("forgot")} className="text-noche-400 hover:underline">
                    Olvidé mi contraseña
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setMode("login")} className="text-vitral-300 hover:underline">
                  ← Ya tengo cuenta
                </button>
              )}
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
