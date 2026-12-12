// Logo de Lumen Studio (dirección visual «Vitral»):
// un rombo de cuatro vidrios de colores; entre las piezas se forma una cruz de luz.

export function LogoMark({ size = 28, gap = "#0b1026" }: { size?: number; gap?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <polygon points="60,8 112,60 60,60" fill="#14b8a6" stroke={gap} strokeWidth="6" strokeLinejoin="round" />
      <polygon points="112,60 60,112 60,60" fill="#f2c14e" stroke={gap} strokeWidth="6" strokeLinejoin="round" />
      <polygon points="60,112 8,60 60,60" fill="#d946ef" stroke={gap} strokeWidth="6" strokeLinejoin="round" />
      <polygon points="8,60 60,8 60,60" fill="#6366f1" stroke={gap} strokeWidth="6" strokeLinejoin="round" />
      <circle cx="60" cy="60" r="7" fill="#ffffff" />
    </svg>
  );
}

export default function Logo({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={size} />
      <span className="font-display font-bold tracking-tight" style={{ fontSize: size * 0.68 }}>
        lumen<span className="font-normal text-vitral-300">studio</span>
      </span>
    </span>
  );
}
