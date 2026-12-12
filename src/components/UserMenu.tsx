"use client";
// Menú de usuario: «Entrar» y «Crear cuenta» si no hay sesión; si la hay,
// un botón con la inicial que abre la cuenta, accesos y «Cerrar sesión».

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  cloudConfigured,
  planLabel,
  signOutHere,
  useProfile,
  useSession,
} from "@/lib/supabase";
import { forgetSync } from "@/lib/sync";

export default function UserMenu() {
  const session = useSession();
  const { profile, daysLeft } = useProfile(session);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Cierra el menú al tocar fuera de él o con Esc.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!cloudConfigured())
    return (
      <Link href="/operador" className="rounded-md border border-noche-700 px-4 py-2 text-sm hover:bg-noche-900">
        Entrar
      </Link>
    );

  // Mientras carga, reserva el espacio para que no salte la página.
  if (session === undefined) return <div className="h-9 w-40" aria-hidden="true" />;

  if (!session)
    return (
      <div className="flex items-center gap-2 text-sm">
        <Link href="/cuenta" className="rounded-md px-3 py-2 text-noche-200 hover:bg-noche-900 hover:text-white">
          Entrar
        </Link>
        <Link
          href="/cuenta?modo=crear"
          className="rounded-md bg-vitral-500 px-4 py-2 font-semibold text-noche-950 hover:bg-vitral-400"
        >
          Crear cuenta
        </Link>
      </div>
    );

  const email = session.user.email ?? "";
  const name = profile?.church_name || email;
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  const plan = planLabel(profile, daysLeft);

  const logout = async () => {
    await signOutHere();
    forgetSync();
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-noche-700 py-1 pl-1 pr-3 text-sm hover:bg-noche-900"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-vitral-500 to-anil font-display font-bold text-noche-950">
          {initial}
        </span>
        <span className="hidden max-w-[12rem] truncate sm:inline">{name}</span>
        <span className="text-noche-400" aria-hidden="true">
          ▾
        </span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-xl border border-noche-700 bg-noche-900 text-sm shadow-2xl"
        >
          <div className="border-b border-noche-800 p-4">
            {profile?.church_name && <div className="truncate font-semibold">{profile.church_name}</div>}
            <div className="truncate text-noche-400">{email}</div>
            {plan && (
              <div className="mt-2 inline-block rounded-full border border-oro/30 bg-oro/10 px-2 py-0.5 text-xs text-oro">
                {plan}
              </div>
            )}
          </div>
          <nav className="p-1">
            <MenuLink href="/operador" icon="🖥">Operador</MenuLink>
            <MenuLink href="/control" icon="📱">Control remoto</MenuLink>
            <MenuLink href="/cuenta" icon="⚙">Mi cuenta</MenuLink>
          </nav>
          <div className="border-t border-noche-800 p-1">
            <button
              role="menuitem"
              onClick={logout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-red-300 hover:bg-red-500/10"
            >
              <span aria-hidden="true">↩</span> Cerrar sesión
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuLink({ href, icon, children }: { href: string; icon: string; children: React.ReactNode }) {
  return (
    <Link role="menuitem" href={href} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-noche-800">
      <span aria-hidden="true">{icon}</span>
      {children}
    </Link>
  );
}
