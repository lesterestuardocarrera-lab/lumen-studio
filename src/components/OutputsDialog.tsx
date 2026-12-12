"use client";
// Menú «Configurar salidas»: pantallas disponibles y ajustes de cada salida.

import { useEffect, useState } from "react";
import {
  RESOLUTIONS,
  saveOutputs,
  type OutputConfig,
} from "@/lib/outputs";
import { detectScreens, openOutputs, supportsMultiScreen, type ScreenInfo } from "@/lib/projector";
import { newId } from "@/lib/store";

const input =
  "w-full rounded-md bg-noche-900 px-2 py-1.5 text-sm outline-none ring-1 ring-noche-700 focus:ring-vitral-500";

export default function OutputsDialog({
  outputs,
  onChange,
  onClose,
}: {
  outputs: OutputConfig[];
  onChange: (o: OutputConfig[]) => void;
  onClose: () => void;
}) {
  const [screens, setScreens] = useState<ScreenInfo[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const detect = async () => {
    const r = await detectScreens();
    if (r.ok) {
      setScreens(r.screens);
      setMsg(null);
    } else {
      setScreens(null);
      setMsg(
        r.reason === "unsupported"
          ? "Este navegador no puede ver tus pantallas. Usa Google Chrome o Microsoft Edge."
          : "No se dio permiso para ver tus pantallas. Haz clic en el candado junto a la dirección, activa «Administración de ventanas» y pulsa «Detectar pantallas» otra vez.",
      );
    }
  };

  // Si el permiso ya fue dado, detectar al abrir.
  useEffect(() => {
    if (!supportsMultiScreen()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMsg("Este navegador no puede ver tus pantallas. Usa Google Chrome o Microsoft Edge.");
      return;
    }
    navigator.permissions
      ?.query({ name: "window-management" as PermissionName })
      .then((p) => {
        if (p.state === "granted") void detect();
      })
      .catch(() => {});
  }, []);

  const update = (id: string, patch: Partial<OutputConfig>) => {
    const next = outputs.map((o) => (o.id === id ? { ...o, ...patch } : o));
    onChange(next);
    saveOutputs(next);
  };
  const add = () => {
    const stage = !outputs.some((o) => o.type === "stage");
    const next: OutputConfig[] = [
      ...outputs,
      {
        id: newId(),
        name: stage ? "Monitor de escenario" : `Salida ${outputs.length + 1}`,
        type: stage ? "stage" : "audience",
        screenKey: null,
        resolution: "auto",
        enabled: true,
        showClock: true,
      },
    ];
    onChange(next);
    saveOutputs(next);
  };
  const remove = (id: string) => {
    const next = outputs.filter((o) => o.id !== id);
    onChange(next);
    saveOutputs(next);
  };
  const test = async (o: OutputConfig) => {
    const r = await openOutputs([{ ...o, enabled: true }]);
    if (r.blocked.length) setMsg("El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio.");
    else if (r.missing.length) setMsg(`La pantalla asignada a «${o.name}» no está conectada; se abrió como ventana flotante.`);
  };

  const screenName = (s: ScreenInfo, i: number) =>
    `${i + 1}. ${s.label}${s.isPrimary ? " (principal)" : ""}${s.isCurrent ? " (esta)" : ""}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-noche-950 ring-1 ring-noche-700"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-noche-800 px-5 py-3">
          <h2 className="text-lg font-semibold">Configurar salidas</h2>
          <button onClick={onClose} className="text-noche-400 hover:text-white">
            ✕
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto p-5">
          {/* Pantallas */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-noche-400">
                Pantallas disponibles
              </h3>
              <button
                onClick={detect}
                className="rounded-md border border-noche-700 px-3 py-1 text-sm hover:bg-noche-800"
              >
                Detectar pantallas
              </button>
            </div>
            {msg && <p className="mb-2 rounded-md bg-vitral-500/10 p-2 text-sm text-vitral-200">{msg}</p>}
            {screens ? (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  {screens.map((s, i) => (
                    <div key={s.key} className="rounded-lg bg-noche-900 p-3 ring-1 ring-noche-800">
                      <div className="font-medium">{screenName(s, i)}</div>
                      <div className="text-sm text-noche-400">
                        {s.physicalWidth} × {s.physicalHeight} px
                      </div>
                    </div>
                  ))}
                </div>
                {screens.length === 1 && (
                  <p className="mt-2 text-sm text-noche-400">
                    Solo veo una pantalla. Conecta el proyector y, en la configuración de pantalla de
                    tu computadora, elige «Extender» (no «Duplicar»). Luego pulsa «Detectar pantallas».
                  </p>
                )}
              </>
            ) : (
              !msg && (
                <p className="text-sm text-noche-400">
                  Pulsa «Detectar pantallas». La primera vez el navegador te pedirá permiso: acéptalo.
                </p>
              )
            )}
          </section>

          {/* Salidas */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-noche-400">Salidas</h3>
              <button
                onClick={add}
                className="rounded-md border border-noche-700 px-3 py-1 text-sm hover:bg-noche-800"
              >
                + Agregar salida
              </button>
            </div>
            <div className="space-y-3">
              {outputs.map((o) => (
                <div key={o.id} className="rounded-lg bg-noche-900 p-4 ring-1 ring-noche-800">
                  <div className="mb-3 flex items-center gap-3">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={o.enabled}
                        onChange={(e) => update(o.id, { enabled: e.target.checked })}
                        className="accent-vitral-500"
                      />
                      Activa
                    </label>
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-semibold ${
                        o.type === "stage" ? "bg-sky-500/15 text-sky-300" : "bg-vitral-500/15 text-vitral-300"
                      }`}
                    >
                      {o.type === "stage" ? "🎤 Escenario" : "👥 Congregación"}
                    </span>
                    <input
                      value={o.name}
                      onChange={(e) => update(o.id, { name: e.target.value })}
                      className={`${input} flex-1 font-medium`}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="text-xs text-noche-400">
                      Tipo
                      <select
                        value={o.type}
                        onChange={(e) => update(o.id, { type: e.target.value as OutputConfig["type"] })}
                        className={`${input} mt-1`}
                      >
                        <option value="audience">Congregación (letra)</option>
                        <option value="stage">Monitor de escenario</option>
                      </select>
                    </label>
                    <label className="text-xs text-noche-400">
                      Pantalla
                      <select
                        value={o.screenKey ?? ""}
                        onChange={(e) => update(o.id, { screenKey: e.target.value || null })}
                        className={`${input} mt-1`}
                      >
                        <option value="">Automática / ventana flotante</option>
                        {screens?.map((s, i) => (
                          <option key={s.key} value={s.key}>
                            {screenName(s, i)}
                          </option>
                        ))}
                        {o.screenKey && !screens?.some((s) => s.key === o.screenKey) && (
                          <option value={o.screenKey}>Pantalla guardada (no detectada)</option>
                        )}
                      </select>
                    </label>
                    <label className="text-xs text-noche-400">
                      Resolución del lienzo
                      <select
                        value={o.resolution}
                        onChange={(e) => update(o.id, { resolution: e.target.value })}
                        className={`${input} mt-1`}
                      >
                        {RESOLUTIONS.map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    {o.type === "stage" ? (
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={o.showClock}
                          onChange={(e) => update(o.id, { showClock: e.target.checked })}
                          className="accent-vitral-500"
                        />
                        Mostrar reloj
                        <span className="text-xs text-noche-500">· letra blanca sobre negro, sin fondo ni animación</span>
                      </label>
                    ) : (
                      <span className="text-xs text-noche-500">Muestra la letra con el fondo y la animación elegidos.</span>
                    )}
                    <div className="flex gap-2">
                      <button
                        onClick={() => test(o)}
                        className="rounded-md bg-noche-800 px-3 py-1 text-sm hover:bg-noche-700"
                      >
                        Probar
                      </button>
                      {outputs.length > 1 && (
                        <button
                          onClick={() => remove(o.id)}
                          className="rounded-md px-3 py-1 text-sm text-red-400 hover:bg-red-950"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-noche-500">
              La resolución del lienzo ajusta la proporción de la imagen (16:9, 4:3…) para que
              coincida con tu proyector. La resolución real de la pantalla se cambia en la
              configuración de pantalla de tu computadora.
            </p>
          </section>
        </div>

        <div className="flex justify-end border-t border-noche-800 px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-md bg-vitral-500 px-4 py-1.5 text-sm font-semibold text-noche-950 hover:bg-vitral-400"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
