// Formato de texto: estilo por canción y marcas dentro de la letra.
//   **texto**  → negrita     *texto* → cursiva     __texto__ → subrayado
import type { ReactNode } from "react";

export type TextStyle = {
  scale: number; // tamaño relativo (1 = normal)
  bold: boolean;
  italic: boolean;
  underline: boolean;
  uppercase: boolean;
  color: string;
  align: "left" | "center" | "right";
  font: string; // id de FONTS
  shadow: boolean;
};

export const DEFAULT_STYLE: TextStyle = {
  scale: 1,
  bold: false,
  italic: false,
  underline: false,
  uppercase: false,
  color: "#ffffff",
  align: "center",
  font: "sans",
  shadow: true,
};

// Tipografías disponibles sin internet (incluidas en la app o en el sistema).
export const FONTS = [
  { id: "sans", name: "Moderna", css: "var(--font-geist-sans), system-ui, sans-serif" },
  { id: "serif", name: "Clásica", css: "Georgia, 'Times New Roman', serif" },
  { id: "rounded", name: "Amigable", css: "'Trebuchet MS', 'Segoe UI', sans-serif" },
  { id: "heavy", name: "Impacto", css: "Impact, 'Arial Black', 'Helvetica Neue', sans-serif" },
  { id: "mono", name: "Máquina", css: "'Courier New', ui-monospace, monospace" },
];

export const COLORS = ["#ffffff", "#fde68a", "#fcd34d", "#93c5fd", "#86efac", "#f9a8d4", "#000000"];

export function withDefaults(s?: Partial<TextStyle>): TextStyle {
  return { ...DEFAULT_STYLE, ...(s ?? {}) };
}

/** Quita las marcas (para medir el largo o mostrar texto plano). */
export function stripMarks(line: string) {
  return line.replace(/\*\*(.+?)\*\*/g, "$1").replace(/__(.+?)__/g, "$1").replace(/\*(.+?)\*/g, "$1");
}

/** Convierte las marcas en negrita / cursiva / subrayado. */
export function renderMarks(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|__(.+?)__|\*(.+?)\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(line))) {
    if (m.index > last) out.push(line.slice(last, m.index));
    if (m[1] !== undefined) out.push(<strong key={k++} className="font-black">{renderMarks(m[1])}</strong>);
    else if (m[2] !== undefined) out.push(<u key={k++}>{renderMarks(m[2])}</u>);
    else out.push(<em key={k++}>{renderMarks(m[3])}</em>);
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

/** Estilo CSS del bloque de texto según la configuración. */
export function textCss(s: TextStyle): React.CSSProperties {
  return {
    fontFamily: FONTS.find((f) => f.id === s.font)?.css,
    fontWeight: s.bold ? 800 : 600,
    fontStyle: s.italic ? "italic" : undefined,
    textDecoration: s.underline ? "underline" : undefined,
    textTransform: s.uppercase ? "uppercase" : undefined,
    color: s.color,
    textAlign: s.align,
    alignItems: s.align === "left" ? "flex-start" : s.align === "right" ? "flex-end" : "center",
    textShadow: s.shadow ? "0 0.4cqh 1.2cqh rgba(0,0,0,.6)" : "none",
  };
}
