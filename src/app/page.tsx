import Link from "next/link";
import Logo, { LogoMark } from "@/components/Logo";

const FEATURES = [
  {
    t: "Pega y listo",
    d: "Pega la letra de cualquier canción y Lumen la divide sola en diapositivas, respetando estrofas y coros.",
  },
  {
    t: "Vista de operador",
    d: "Controla todo desde una pantalla: biblioteca, vista previa, en vivo y atajos de teclado.",
  },
  {
    t: "Ventana para el proyector",
    d: "Abre la salida en la segunda pantalla con un clic. Pantalla negra, fondos y tamaño de letra al instante.",
  },
  {
    t: "Funciona sin internet",
    d: "Tus canciones se guardan en el equipo. Si el internet del templo falla, el servicio sigue.",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#2e2480,transparent_60%)]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo size={30} />
        <Link
          href="/operador"
          className="rounded-md border border-noche-700 px-4 py-2 text-sm hover:bg-noche-900"
        >
          Entrar
        </Link>
      </header>

      <section className="mx-auto max-w-4xl px-6 pb-16 pt-20 text-center">
        <p className="mb-4 inline-block rounded-full border border-vitral-500/30 bg-vitral-500/10 px-3 py-1 text-xs text-vitral-300">
          Hecho en Guatemala para iglesias de Centroamérica
        </p>
        <div className="mb-8 flex justify-center">
          <LogoMark size={88} />
        </div>
        <h1 className="font-display text-4xl font-bold leading-tight tracking-tight md:text-6xl">
          Proyecta la alabanza <span className="text-vitral-400">sin complicaciones</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-noche-300">
          Pega la letra, se divide sola en diapositivas y la controlas desde el
          navegador. Sin instalar nada, a un precio que tu iglesia sí puede pagar.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link
            href="/operador"
            className="rounded-lg bg-vitral-500 px-6 py-3 font-semibold text-noche-950 hover:bg-vitral-400"
          >
            Probar ahora gratis
          </Link>
          <a
            href="#funciones"
            className="rounded-lg border border-noche-700 px-6 py-3 hover:bg-noche-900"
          >
            Ver funciones
          </a>
        </div>
      </section>

      <section id="funciones" className="mx-auto grid max-w-6xl gap-4 px-6 pb-24 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <div key={f.t} className="rounded-xl border border-noche-800 bg-noche-900/50 p-5">
            <h3 className="mb-2 font-display font-semibold text-vitral-300">{f.t}</h3>
            <p className="text-sm leading-relaxed text-noche-400">{f.d}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-noche-800 py-6 text-center text-sm text-noche-500">
        © 2026 Lumen Studio
      </footer>
    </div>
  );
}
