# Lumen Studio

Plataforma para iglesias. Primer módulo: **proyección de letras de alabanza**.

## Qué hace esta primera versión

- **Página de inicio** (`/`): presentación de Lumen Studio.
- **Vista de operador** (`/operador`): biblioteca de canciones, editor de letra
  (pegas la letra y se divide sola en diapositivas), vista "En vivo", pantalla
  negra, fondos y tamaño de letra. Atajos: ← → o espacio para avanzar, **B**
  pantalla negra, **Esc** limpiar.
- **Ventana de salida** (`/salida`): se abre con «Abrir proyector»; arrástrala
  al proyector y haz doble clic para pantalla completa.
- Las canciones se guardan **en el navegador**.
- **Modo sin conexión instalable (PWA)**: al abrir la app una vez con internet,
  queda guardada en el equipo y abre aunque se caiga la conexión. En Chrome o
  Edge aparece el botón «Instalar» en la barra de direcciones para tenerla como
  programa. El service worker está en `public/sw.js`.
- **Biblia** (botón «📖 Biblia»): elegir versión, buscar por cita («Juan 3:16»,
  «1 Cor 13:4-7», «Sal 23») o por palabra, y proyectar versículo por versículo
  con la cita al pie. Incluye Reina-Valera 1909 y King James (dominio público),
  en `public/bibles/`. Para agregar otra versión (con permiso de sus dueños):
  convertirla con `scripts/convert-bible.py` y sumarla a `VERSIONS` en
  `src/lib/bible.ts`. Fuente de los textos: scrollmapper/bible_databases.
- La nube (cuentas, sincronización) vendrá después con Supabase.

Publicado en: https://lumen-studio-lemon.vercel.app/

## Cómo verlo en tu computadora

1. Instala **Node.js** (versión 20 o más nueva) desde https://nodejs.org
2. Descomprime esta carpeta, abre una terminal dentro de ella y escribe:

   ```
   npm install
   npm run dev
   ```

3. Abre http://localhost:3000 en Chrome o Edge.

## Estructura

- `src/app/page.tsx` — página de inicio
- `src/app/operador/page.tsx` — vista de operador
- `src/app/salida/page.tsx` — ventana del proyector
- `src/lib/slides.ts` — lógica que divide la letra en diapositivas
- `src/lib/store.ts` — guardado local y comunicación operador ↔ proyector
- `src/components/SlideView.tsx` — dibuja una diapositiva

## Próximos pasos

1. Cuentas de iglesia y sincronización en la nube (Supabase).
2. Fondos de imagen/video, Biblia, orden del servicio.
