"use client";
// Pantalla que aparece al abrir el operador o el control remoto sin sesión.

import Link from "next/link";
import Logo from "@/components/Logo";

export default function LoginRequired({ next }: { next: "/operador" | "/control" }) {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[radial-gradient(ellipse_at_top,#2e2480,transparent_60%)] p-6 text-center text-noche-200">
      <Logo size={30} />
      <div className="mt-8 w-full max-w-sm rounded-2xl border border-noche-800 bg-noche-950/80 p-6">
        <h1 className="font-display text-2xl font-bold text-white">Inicia sesión para continuar</h1>
        <p className="mt-2 text-sm leading-relaxed text-noche-300">
          {next === "/control"
            ? "Entra con la misma cuenta que usas en la PC de cabina."
            : "Así tus canciones se guardan en tu cuenta y puedes usar el control remoto desde el iPad o el celular."}
        </p>
        <div className="mt-6 space-y-3">
          <Link
            href={`/cuenta?next=${next}`}
            className="block rounded-lg bg-vitral-500 py-3 font-semibold text-noche-950 hover:bg-vitral-400"
          >
            Entrar
          </Link>
          <Link
            href={`/cuenta?modo=crear&next=${next}`}
            className="block rounded-lg border border-noche-700 py-3 hover:bg-noche-900"
          >
            Crear cuenta gratis
          </Link>
        </div>
        <Link href="/" className="mt-5 inline-block text-sm text-noche-400 hover:text-white">
          ← Volver al inicio
        </Link>
      </div>
    </div>
  );
}
