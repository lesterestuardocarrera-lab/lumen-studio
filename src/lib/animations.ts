// Biblioteca de animaciones de entrada para el texto.
// Para agregar una nueva: añade aquí su nombre y su @keyframes en globals.css
// (con el nombre "lumen-<id>").

export type AnimationId =
  | "none"
  | "fade"
  | "slide-up"
  | "slide-left"
  | "zoom"
  | "blur"
  | "lines";

export const ANIMATIONS: { id: AnimationId; name: string }[] = [
  { id: "none", name: "Ninguna" },
  { id: "fade", name: "Desvanecer" },
  { id: "slide-up", name: "Subir" },
  { id: "slide-left", name: "Deslizar" },
  { id: "zoom", name: "Zoom suave" },
  { id: "blur", name: "Desenfoque" },
  { id: "lines", name: "Línea por línea" },
];

export const SPEEDS = [
  { value: 0.3, name: "Rápida" },
  { value: 0.6, name: "Normal" },
  { value: 1.1, name: "Lenta" },
];

/** Estilo de animación para la línea `index` de una diapositiva. */
export function lineAnimation(id: AnimationId, speed: number, index: number): React.CSSProperties {
  if (id === "none") return {};
  const keyframes = id === "lines" ? "lumen-slide-up" : `lumen-${id}`;
  const delay = id === "lines" ? index * speed * 0.6 : 0;
  return { animation: `${keyframes} ${speed}s cubic-bezier(.2,.7,.3,1) ${delay}s both` };
}
