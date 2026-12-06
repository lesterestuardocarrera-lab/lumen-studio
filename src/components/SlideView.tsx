import type { LiveState } from "@/lib/store";
import { lineAnimation } from "@/lib/animations";

// Dibuja una diapositiva. El texto escala con el tamaño del contenedor,
// así se ve igual en la miniatura, la vista previa y el proyector.
export default function SlideView({
  state,
  className = "",
  animate = false,
}: {
  state: LiveState;
  className?: string;
  animate?: boolean; // las miniaturas no se animan
}) {
  const { slide, blank, hideText, background, fontScale } = state;
  const lines = slide?.lines ?? [];
  const longest = Math.max(1, ...lines.map((l) => l.length));
  // Ajusta el tamaño según la línea más larga y la cantidad de líneas.
  // Límite por alto (cqh) y por ancho (cqw): sirve para 16:9, 4:3, 16:10…
  const byHeight = Math.min(12, 70 / Math.max(lines.length, 1)) * fontScale;
  const byWidth = (146 / longest) * fontScale;
  const fontSize = `min(${byHeight}cqh, ${byWidth}cqw)`;

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ containerType: "size", background: blank ? "#000" : background }}
    >
      {!blank && !hideText && lines.length > 0 && (
        <div
          // La clave cambia con cada diapositiva (o animación): así se repite.
          key={`${state.animation}|${lines.join("\n")}`}
          className="absolute inset-0 flex flex-col items-center justify-center px-[6cqw] text-center font-semibold leading-tight text-white [text-shadow:0_0.4cqh_1.2cqh_rgba(0,0,0,.6)]">
          {lines.map((l, i) => (
            <p
              key={i}
              style={{
                fontSize,
                ...(animate ? lineAnimation(state.animation, state.animSpeed, i) : {}),
              }}
            >
              {l}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
