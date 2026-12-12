"use client";
// Panel de formato del editor de letra.

import { COLORS, FONTS, withDefaults, type TextStyle } from "@/lib/format";

const btn = (on: boolean) =>
  `h-8 min-w-8 rounded-md px-2 text-sm ring-1 ${
    on ? "bg-vitral-500 text-noche-950 ring-vitral-500" : "bg-noche-900 ring-noche-700 hover:bg-noche-800"
  }`;

export default function FormatPanel({
  style: partial,
  base,
  onChange,
  onWrap,
}: {
  style?: Partial<TextStyle>;
  base?: Partial<TextStyle>; // formato heredado (p. ej. el de toda la canción)
  onChange: (s: Partial<TextStyle>) => void;
  onWrap: (mark: string) => void; // aplica la marca al texto seleccionado
}) {
  const s = withDefaults({ ...base, ...partial });
  const set = (patch: Partial<TextStyle>) => onChange({ ...partial, ...patch });

  return (
    <div className="space-y-4 rounded-lg bg-noche-900/60 p-3 ring-1 ring-noche-800">
      <div>
        <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-noche-400">
          Palabras seleccionadas
        </div>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => onWrap("**")} className={btn(false)} title="Negrita">
            <b>B</b>
          </button>
          <button type="button" onClick={() => onWrap("*")} className={btn(false)} title="Cursiva">
            <i>I</i>
          </button>
          <button type="button" onClick={() => onWrap("__")} className={btn(false)} title="Subrayado">
            <u>U</u>
          </button>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-noche-500">
          Selecciona palabras en la letra y pulsa un botón. Se marcan así: **negrita**, *cursiva*,
          __subrayado__.
        </p>
      </div>

      <div>
        <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-noche-400">
          Texto completo
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => set({ bold: !s.bold })} className={btn(s.bold)} title="Negrita">
            <b>B</b>
          </button>
          <button type="button" onClick={() => set({ italic: !s.italic })} className={btn(s.italic)} title="Cursiva">
            <i>I</i>
          </button>
          <button
            type="button"
            onClick={() => set({ underline: !s.underline })}
            className={btn(s.underline)}
            title="Subrayado"
          >
            <u>U</u>
          </button>
          <button
            type="button"
            onClick={() => set({ uppercase: !s.uppercase })}
            className={btn(s.uppercase)}
            title="Mayúsculas"
          >
            AA
          </button>
          <button type="button" onClick={() => set({ shadow: !s.shadow })} className={btn(s.shadow)} title="Sombra">
            Sombra
          </button>
        </div>
      </div>

      <label className="block text-xs text-noche-400">
        Tamaño: {Math.round(s.scale * 100)}%
        <input
          type="range"
          min={0.6}
          max={1.5}
          step={0.05}
          value={s.scale}
          onChange={(e) => set({ scale: Number(e.target.value) })}
          className="mt-1 w-full accent-vitral-500"
        />
      </label>

      <div>
        <div className="mb-1.5 text-xs text-noche-400">Alineación</div>
        <div className="flex gap-1.5">
          {(
            [
              ["left", "⬅ Izq."],
              ["center", "Centro"],
              ["right", "Der. ➡"],
            ] as const
          ).map(([a, label]) => (
            <button key={a} type="button" onClick={() => set({ align: a })} className={btn(s.align === a)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <label className="block text-xs text-noche-400">
        Tipografía
        <select
          value={s.font}
          onChange={(e) => set({ font: e.target.value })}
          className="mt-1 w-full rounded-md bg-noche-900 px-2 py-1.5 text-sm text-noche-100 ring-1 ring-noche-700"
        >
          {FONTS.map((f) => (
            <option key={f.id} value={f.id} style={{ fontFamily: f.css }}>
              {f.name}
            </option>
          ))}
        </select>
      </label>

      <div>
        <div className="mb-1.5 text-xs text-noche-400">Color</div>
        <div className="flex flex-wrap items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => set({ color: c })}
              className={`h-7 w-7 rounded-full ring-2 ${s.color === c ? "ring-vitral-400" : "ring-noche-700"}`}
              style={{ background: c }}
              title={c}
            />
          ))}
          <input
            type="color"
            value={s.color}
            onChange={(e) => set({ color: e.target.value })}
            className="h-7 w-9 cursor-pointer rounded bg-transparent"
            title="Otro color"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => onChange({})}
        className="w-full rounded-md py-1.5 text-xs text-noche-400 ring-1 ring-noche-700 hover:bg-noche-800"
      >
        Restablecer formato
      </button>
    </div>
  );
}
