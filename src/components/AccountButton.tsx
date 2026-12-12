"use client";
// Botón de cuenta en el operador: muestra si hay sesión, si las canciones
// están al día en la nube y cuántos aparatos lo controlan a distancia.

import { useEffect, useState } from "react";
import Link from "next/link";
import { cloudConfigured, planLabel, signOutHere, useProfile, useSession } from "@/lib/supabase";
import { forgetSync, useSyncStatus } from "@/lib/sync";

const STATUS: Record<string, [string, string]> = {
  ok: ["bg-vitral-400", "Canciones al día en la nube"],
  syncing: ["bg-oro animate-pulse", "Sincronizando…"],
  offline: ["bg-noche-500", "Sin internet: se guardan aquí y se suben al volver"],
  error: ["bg-red-500", "No se pudo sincronizar"],
  off: ["bg-noche-600", "Sin sincronizar"],
};

export default function AccountButton({ remotes }: { remotes: number }) {
  const session = useSession();
  const { status, error } = useSyncStatus();
  const { profile, daysLeft } = useProfile(session);
  const [open, setOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOrigin(window.location.origin);
  }, []);

  if (!cloudConfigured() || session === undefined) return null;
  if (!session)
    return (
      <Link
        href="/cuenta"
        className="rounded-md border border-noche-700 px-3 py-1.5 hover:bg-noche-800"
      >
        Iniciar sesión
      </Link>
    );

  const [dot, label] = STATUS[status] ?? STATUS.off;
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-md border border-noche-700 px-3 py-1.5 hover:bg-noche-800"
        title={label}
      >
        <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />
        📱 Control remoto
        {remotes > 0 && (
          <span className="rounded-full bg-vitral-500 px-1.5 text-xs font-semibold text-noche-950">
            {remotes}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-80 space-y-3 rounded-lg border border-noche-700 bg-noche-900 p-4 text-sm shadow-xl">
          <div>
            <div className="text-xs text-noche-400">Cuenta</div>
            {profile?.church_name && <div className="truncate font-semibold">{profile.church_name}</div>}
            <div className="truncate text-noche-300">{session.user.email}</div>
            {planLabel(profile, daysLeft) && (
              <div className="mt-1 text-xs text-oro">{planLabel(profile, daysLeft)}</div>
            )}
          </div>
          <div className="flex items-start gap-2">
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`} />
            <span>
              {label}
              {status === "error" && error && (
                <span className="block text-xs text-red-300">{error}</span>
              )}
            </span>
          </div>
          <div className="rounded-md bg-noche-950 p-3">
            <div className="mb-1 font-semibold text-vitral-300">
              Manejar desde el iPad o el celular
            </div>
            <p className="text-xs leading-relaxed text-noche-300">
              En el iPad o celular abre esta dirección y entra con la misma
              cuenta:
            </p>
            <div className="mt-2 select-all break-all rounded bg-noche-800 px-2 py-1 font-mono text-xs">
              {origin}/control
            </div>
            <p className="mt-2 text-xs text-noche-400">
              {remotes > 0
                ? `Conectados ahora: ${remotes} ${remotes === 1 ? "aparato" : "aparatos"}.`
                : "Ningún aparato conectado todavía."}
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-noche-800 pt-3">
            <Link href="/cuenta" className="text-vitral-300 hover:underline">
              Mi cuenta
            </Link>
            <button
              onClick={async () => {
                if (!confirmLogout) return setConfirmLogout(true);
                await signOutHere();
                forgetSync();
                setOpen(false);
                setConfirmLogout(false);
              }}
              className="rounded px-2 py-1 text-red-300 hover:bg-red-500/10"
            >
              {confirmLogout ? "¿Seguro? Pulsa otra vez" : "Cerrar sesión"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
