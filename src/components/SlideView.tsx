import type { LiveState } from "@/lib/store";
import { lineAnimation } from "@/lib/animations";
import MediaLayer from "./MediaLayer";
import YouTubeLayer from "./YouTubeLayer";
import BackgroundStack from "./BackgroundStack";
import { thumbUrl } from "@/lib/youtube";
import { renderMarks, stripMarks, textCss, withDefaults } from "@/lib/format";

// Dibuja una diapositiva. El texto escala con el tamaño del contenedor,
// así se ve igual en la miniatura, la vista previa y el proyector.
export default function SlideView({
  state,
  className = "",
  animate = false,
  mediaUrl = null,
  sound = false,
  preview = false,
}: {
  state: LiveState;
  className?: string;
  animate?: boolean; // las miniaturas no se animan
  mediaUrl?: string | null; // archivo del recurso personal en vivo
  sound?: boolean;
  preview?: boolean; // vista previa del operador: YouTube como imagen fija
}) {
  const { blank, background, fontScale } = state;
  const isYT = state.media?.kind === "youtube";
  // En el proyector (animate) el recurso cuenta aunque su archivo aún esté cargando.
  const showMedia = !!(state.media && !blank && (animate || mediaUrl || (isYT && preview)));
  const mediaAsSlide = showMedia && state.media?.mode === "slide";
  const slide = mediaAsSlide ? null : state.slide;
  const hideText = state.hideText;
  const lines = slide?.lines ?? [];
  const style = withDefaults(slide?.style);
  const longest = Math.max(1, ...lines.map((l) => stripMarks(l).length)) * (style.uppercase ? 1.15 : 1);
  // Ajusta el tamaño según la línea más larga y la cantidad de líneas.
  // Límite por alto (cqh) y por ancho (cqw): sirve para 16:9, 4:3, 16:10…
  const byHeight = Math.min(12, (slide?.footer ? 58 : 70) / Math.max(lines.length, 1)) * fontScale * style.scale;
  const byWidth = (146 / longest) * fontScale * style.scale;
  const fontSize = `min(${byHeight}cqh, ${byWidth}cqw)`;

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{ containerType: "size", background: blank ? "#000" : background }}
    >
      {animate && <BackgroundStack state={state} mediaUrl={mediaUrl} sound={sound} />}
      {!animate && showMedia &&
        (isYT ? (
          preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumbUrl(state.media!.ytId!)}
              alt=""
              className="absolute inset-0 h-full w-full bg-black object-cover"
            />
          ) : (
            <YouTubeLayer state={state} sound={sound} />
          )
        ) : (
          <MediaLayer state={state} url={mediaUrl!} sound={sound} />
        ))}
      {!blank && !hideText && lines.length > 0 && (
        <div
          // La clave cambia con cada diapositiva (o animación): así se repite.
          key={`${state.animation}|${lines.join("\n")}`}
          className={`absolute inset-0 flex flex-col items-center justify-center px-[6cqw] ${slide?.footer ? "pb-[12cqh]" : ""} leading-tight`}
          // Con video detrás, la letra va en su propia capa (más fluido).
          style={showMedia ? { ...textCss(style), transform: "translateZ(0)", willChange: "transform" } : textCss(style)}
        >
          {lines.map((l, i) => (
            <p
              key={i}
              style={{
                fontSize,
                ...(animate ? lineAnimation(state.animation, state.animSpeed, i) : {}),
              }}
            >
              {renderMarks(l)}
            </p>
          ))}
        </div>
      )}
      {!blank && !hideText && slide?.footer && (
        <div
          key={`f|${state.animation}|${slide.footer}`}
          className="absolute inset-x-0 bottom-[5cqh] text-center text-[4.5cqh] font-medium text-vitral-200 [text-shadow:0_0.3cqh_1cqh_rgba(0,0,0,.6)]"
          style={animate ? lineAnimation(state.animation, state.animSpeed, lines.length) : {}}
        >
          {slide.footer}
        </div>
      )}
    </div>
  );
}
