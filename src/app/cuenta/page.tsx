"use client";
// Cuenta: crear cuenta, entrar, recuperar contraseña y, con sesión,
// ver la prueba gratis, cambiar el nombre de la iglesia o la contraseña
// y cerrar sesión.

import { useEffect, useState } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import {
  authErrorText,
  cloudConfigured,
  getSupabase,
  planLabel,
  signOutHere,
  useProfile,
  useSession,
} from "@/lib/supabase";
import { forgetSync, syncNow } from "@/lib/sync";

const input =
  "mt-1 w-full rounded-md bg-noche-900 px-3 py-2.5 text-base outline-none ring-1 ring-noche-700 focus:ring-vitral-500";
const btnPrimary =
  "w-full rounded-lg bg-vitral-500 py-3 font-semibold text-noche-950 hover:bg-vitral-400 disabled:opacity-50";

type Mode = "login" | "signup" | "forgot" | "recovery";
type Msg = { ok: boolean; text: string } | null;

export default function Cuenta() {
  const session = useSession();
  const [mode, setMode] = useState<Mode>("login");
  // A dónde ir después de entrar: si nadie lo pidió, se queda aquí para elegir
  // entre el operador (PC) y el control remoto.
  const [next, setNext] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const [welcome, setWelcome] = useState<string | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const n = q.get("next");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (n === "/control" || n === "/operador") setNext(n);
    if (q.get("modo") === "crear") setMode("signup");
    // Llegó desde el enlace del correo de confirmación.
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get("type") === "signup") setWelcome("¡Tu correo quedó confirmado! Ya puedes usar Lumen.");
    const errDesc = hash.get("error_description") ?? q.get("error_description");
    if (errDesc)
      setWelcome(
        /expired|invalid/i.test(errDesc)
          ? "Ese enlace ya venció o ya se usó. Entra con tu correo y contraseña, o pide otro enlace."
          : errDesc,
      );
    const sb = getSupabase();
    if (!sb) return;
    // Llegó desde el enlace de «Olvidé mi contraseña».
    const { data } = sb.auth.onAuthStateChange((e) => {
      if (e === "PASSWORD_RECOVERY") setMode("recovery");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#2e2480,transparent_60%)] px-4 py-6">
      <header className="mx-auto flex max-w-md items-center justify-between">
        <Link href="/" aria-label="Inicio">
          <Logo size={26} />
        </Link>
        <Link href="/" className="text-sm text-noche-300 hover:text-white">
          ← Inicio
        </Link>
      </header>

      <main className="mx-auto mt-10 max-w-md rounded-2xl border border-noche-800 bg-noche-950/80 p-6">
        {welcome && (
          <p className="mb-5 rounded-md bg-vitral-500/15 px-3 py-2 text-sm text-vitral-200">{welcome}</p>
        )}
        {!cloudConfigured() ? (
          <p className="text-noche-300">
            Las cuentas todavía no están activadas en este sitio. Lumen funciona igual, guardando todo en
            este equipo.
          </p>
        ) : session === undefined || redirecting ? (
          <p className="py-6 text-center text-noche-300">{redirecting ? "Entrando…" : "Cargando…"}</p>
        ) : mode === "recovery" ? (
          <NewPassword title="Nueva contraseña" onDone={() => setMode("login")} />
        ) : session ? (
          <Account />
        ) : (
          <AuthForm mode={mode} setMode={setMode} next={next} onRedirect={() => setRedirecting(true)} />
        )}
      </main>
    </div>
  );
}

/* ---------- Sin sesión: entrar, crear cuenta, olvidé mi contraseña ---------- */

function AuthForm({
  mode,
  setMode,
  next,
  onRedirect,
}: {
  mode: Mode;
  setMode: (m: Mode) => void;
  next: string | null;
  onRedirect: () => void;
}) {
  // Después de entrar: si venía del operador o del control, vuelve allá;
  // si no, se queda en «Mi cuenta» para elegir PC o control remoto.
  const finish = async () => {
    if (next) {
      onRedirect();
      await syncNow();
      window.location.href = next;
    } else syncNow();
  };
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [church, setChurch] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const go = (m: Mode) => {
    setMsg(null);
    setMode(m);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setMsg(null);
    try {
      if (mode === "login") {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        await finish();
        return;
      } else if (mode === "signup") {
        const { data, error } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { church_name: church.trim() || null },
            emailRedirectTo: `${window.location.origin}/cuenta`,
          },
        });
        if (error) throw error;
        // Supabase no avisa si el correo ya existía: en ese caso no trae identidades.
        if (data.user && data.user.identities?.length === 0)
          throw new Error("User already registered");
        if (data.session) {
          await finish();
          return;
        } else {
          setMsg({
            ok: true,
            text: `¡Listo! Te enviamos un correo a ${email.trim()}. Ábrelo y pulsa el enlace para confirmar tu cuenta (revisa también «Spam»).`,
          });
          setPassword("");
        }
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/cuenta`,
        });
        if (error) throw error;
        setMsg({ ok: true, text: "Si ese correo tiene cuenta, te llegará un enlace para poner una contraseña nueva." });
      }
    } catch (err) {
      setMsg({ ok: false, text: authErrorText(err instanceof Error ? err.message : String(err)) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {mode !== "forgot" && (
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-noche-900 p-1 text-sm">
          {(
            [
              ["login", "Entrar"],
              ["signup", "Crear cuenta"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => go(m)}
              className={`rounded-md py-2 ${mode === m ? "bg-noche-700 font-semibold text-white" : "text-noche-400 hover:text-white"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <h1 className="font-display text-2xl font-bold">
        {mode === "login" ? "Bienvenido de nuevo" : mode === "signup" ? "Crea tu cuenta" : "Olvidé mi contraseña"}
      </h1>
      {mode === "signup" && (
        <p className="text-sm text-noche-300">
          14 días gratis, sin tarjeta. Usa la misma cuenta en la PC, el iPad y el celular.
        </p>
      )}
      {mode === "forgot" && (
        <p className="text-sm text-noche-300">Escribe tu correo y te mandamos un enlace para poner una contraseña nueva.</p>
      )}
      <label className="block text-sm">
        Correo
        <input
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={input}
        />
      </label>
      {mode !== "forgot" && (
        <label className="block text-sm">
          <span className="flex justify-between">
            Contraseña
            {mode === "login" && (
              <button type="button" onClick={() => go("forgot")} className="text-noche-400 hover:text-white hover:underline">
                ¿La olvidaste?
              </button>
            )}
          </span>
          <span className="relative block">
            <input
              type={show ? "text" : "password"}
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${input} pr-20`}
            />
            <button
              type="button"
              onClick={() => setShow(!show)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs text-noche-400 hover:text-white"
            >
              {show ? "Ocultar" : "Mostrar"}
            </button>
          </span>
          {mode === "signup" && <span className="mt-1 block text-xs text-noche-500">Mínimo 6 caracteres.</span>}
        </label>
      )}
      {mode === "signup" && (
        <label className="block text-sm">
          Nombre de tu iglesia <span className="text-noche-500">(opcional)</span>
          <input value={church} onChange={(e) => setChurch(e.target.value)} autoComplete="organization" className={input} />
        </label>
      )}
      {msg && <Notice msg={msg} />}
      <button disabled={busy} className={btnPrimary}>
        {busy
          ? "Un momento…"
          : mode === "login"
            ? "Entrar"
            : mode === "signup"
              ? "Crear mi cuenta"
              : "Enviarme el enlace"}
      </button>
      {mode === "forgot" && (
        <button type="button" onClick={() => go("login")} className="w-full text-sm text-vitral-300 hover:underline">
          ← Volver a entrar
        </button>
      )}
    </form>
  );
}

/* ---------- Con sesión: mi cuenta ---------- */

function Account() {
  const session = useSession();
  const { profile, daysLeft } = useProfile(session);
  const [church, setChurch] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState<Msg>(null);
  const [changingPw, setChangingPw] = useState(false);
  const plan = planLabel(profile, daysLeft);
  const churchValue = church ?? profile?.church_name ?? "";

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb || !session) return;
    setSavingName(true);
    setNameMsg(null);
    const { error } = await sb
      .from("profiles")
      .update({ church_name: churchValue.trim() || null })
      .eq("id", session.user.id);
    setSavingName(false);
    if (error) setNameMsg({ ok: false, text: authErrorText(error.message) });
    else {
      setNameMsg({ ok: true, text: "Guardado." });
      window.dispatchEvent(new Event("lumen:profile"));
    }
  };

  const logout = async () => {
    await signOutHere();
    forgetSync();
  };

  if (!session) return null;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Mi cuenta</h1>
        <p className="mt-1 truncate text-noche-300">{session.user.email}</p>
      </div>

      {plan && (
        <div className="rounded-lg border border-oro/30 bg-oro/10 p-3 text-sm text-oro">
          {plan}
          {profile?.plan === "trial" && profile.trial_ends_at && (
            <span className="block text-xs text-oro/80">
              Hasta el{" "}
              {new Date(profile.trial_ends_at).toLocaleDateString("es-GT", { day: "numeric", month: "long", year: "numeric" })}
            </span>
          )}
        </div>
      )}

      <p className="text-sm font-semibold text-noche-200">¿Qué quieres abrir en este aparato?</p>
      <div className="-mt-3 grid gap-3 sm:grid-cols-2">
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

      <form onSubmit={saveName} className="space-y-2 border-t border-noche-800 pt-5">
        <label className="block text-sm">
          Nombre de la iglesia
          <input value={churchValue} onChange={(e) => setChurch(e.target.value)} className={input} />
        </label>
        <div className="flex items-center gap-3">
          <button
            disabled={savingName}
            className="rounded-lg border border-noche-700 px-4 py-2 text-sm hover:bg-noche-900 disabled:opacity-50"
          >
            {savingName ? "Guardando…" : "Guardar nombre"}
          </button>
          {nameMsg && <span className={`text-sm ${nameMsg.ok ? "text-vitral-300" : "text-red-300"}`}>{nameMsg.text}</span>}
        </div>
      </form>

      <div className="border-t border-noche-800 pt-5">
        {changingPw ? (
          <NewPassword title="Cambiar contraseña" onDone={() => setChangingPw(false)} cancel />
        ) : (
          <button onClick={() => setChangingPw(true)} className="text-sm text-vitral-300 hover:underline">
            Cambiar contraseña
          </button>
        )}
      </div>

      <div className="border-t border-noche-800 pt-5">
        <button
          onClick={logout}
          className="w-full rounded-lg border border-red-500/40 py-2.5 text-sm text-red-300 hover:bg-red-500/10"
        >
          Cerrar sesión en este aparato
        </button>
        <p className="mt-2 text-xs leading-relaxed text-noche-500">
          Tus canciones se quedan guardadas en la nube y en este equipo. Los otros aparatos (iPad, celular) siguen
          conectados.
        </p>
      </div>
    </div>
  );
}

/* ---------- Poner una contraseña nueva ---------- */

function NewPassword({ title, onDone, cancel = false }: { title: string; onDone: () => void; cancel?: boolean }) {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw !== pw2) return setMsg({ ok: false, text: "Las dos contraseñas no son iguales." });
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setMsg(null);
    const { error } = await sb.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: authErrorText(error.message) });
    setMsg({ ok: true, text: "¡Contraseña cambiada!" });
    setPw("");
    setPw2("");
    setTimeout(onDone, 1500);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <label className="block text-sm">
        Contraseña nueva
        <input type="password" required minLength={6} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className={input} />
      </label>
      <label className="block text-sm">
        Repítela
        <input type="password" required minLength={6} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} className={input} />
      </label>
      {msg && <Notice msg={msg} />}
      <div className="flex gap-3">
        <button disabled={busy} className={btnPrimary}>
          {busy ? "Un momento…" : "Guardar contraseña"}
        </button>
        {cancel && (
          <button type="button" onClick={onDone} className="rounded-lg border border-noche-700 px-4 text-sm hover:bg-noche-900">
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

function Notice({ msg }: { msg: NonNullable<Msg> }) {
  return (
    <p className={`rounded-md px-3 py-2 text-sm ${msg.ok ? "bg-vitral-500/15 text-vitral-200" : "bg-red-500/15 text-red-200"}`}>
      {msg.text}
    </p>
  );
}
