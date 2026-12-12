"use client";
// Botones principales del inicio: cambian según haya sesión o no.

import Link from "next/link";
import { cloudConfigured, planLabel, useProfile, useSession } from "@/lib/supabase";

const primary = "rounded-lg bg-vitral-500 px-6 py-3 font-semibold text-noche-950 hover:bg-vitral-400";
const secondary = "rounded-lg border border-noche-700 px-6 py-3 hover:bg-noche-900";

export default function HeroActions() {
  const session = useSession();
  const { profile, daysLeft } = useProfile(session);

  if (!cloudConfigured() || session === null)
    return (
      <div className="mt-10 flex flex-col items-center gap-3">
        <div className="flex flex-wrap justify-center gap-3">
          <Link href={cloudConfigured() ? "/cuenta?modo=crear" : "/operador"} className={primary}>
            Crear cuenta gratis
          </Link>
          <a href="#funciones" className={secondary}>
            Ver funciones
          </a>
        </div>
        {cloudConfigured() && (
          <p className="text-sm text-noche-400">
            14 días gratis, sin tarjeta ·{" "}
            <Link href="/cuenta" className="text-vitral-300 hover:underline">
              Ya tengo cuenta
            </Link>
          </p>
        )}
      </div>
    );

  if (session === undefined) return <div className="mt-10 h-[76px]" aria-hidden="true" />;

  const plan = planLabel(profile, daysLeft);
  return (
    <div className="mt-10 flex flex-col items-center gap-3">
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/operador" className={primary}>
          🖥 Abrir operador
        </Link>
        <Link href="/control" className={secondary}>
          📱 Control remoto
        </Link>
      </div>
      <p className="text-sm text-noche-400">
        Hola{profile?.church_name ? `, ${profile.church_name}` : ""}
        {plan ? ` · ${plan}` : ""}
      </p>
    </div>
  );
}
