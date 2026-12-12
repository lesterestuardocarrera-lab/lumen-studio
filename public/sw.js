// Service worker de Lumen Studio: guarda la app en el equipo para que
// funcione aunque se caiga el internet.
// Cambia VERSION cuando quieras forzar que todos descarguen todo de nuevo.
const VERSION = "v21";
const CACHE = `lumen-${VERSION}`;
const PAGES = ["/", "/operador", "/salida", "/cuenta", "/control"];

// Al instalar: descarga las páginas y todos los archivos que usan.
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const assets = new Set(["/manifest.webmanifest", "/icon-192.png", "/icon-512.png"]);
      for (const page of PAGES) {
        try {
          const res = await fetch(page, { cache: "no-store" });
          if (!res.ok) continue;
          await cache.put(page, res.clone());
          const html = await res.text();
          for (const m of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) {
            assets.add(m[1]);
          }
        } catch {
          /* sin conexión durante la instalación: se reintenta luego */
        }
      }
      await Promise.all(
        [...assets].map((url) => cache.add(url).catch(() => undefined)),
      );
      await self.skipWaiting();
    })(),
  );
});

// Al activar: borra versiones viejas.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => k.startsWith("lumen-") && k !== CACHE).map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Archivos con nombre único (no cambian): primero la copia guardada.
  // Las Biblias (/bibles/*.json) se guardan la primera vez que se abren.
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/bibles/") ||
    /\.(png|svg|ico|woff2?)$/.test(url.pathname)
  ) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Páginas y demás: primero internet (para tener lo más nuevo); si falla,
  // la copia guardada.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && (req.mode === "navigate" || url.pathname === "/manifest.webmanifest")) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(url.pathname, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit =
          (await caches.match(req, { ignoreSearch: true })) ||
          (await caches.match(url.pathname));
        if (hit) return hit;
        if (req.mode === "navigate") {
          return (await caches.match("/operador")) || Response.error();
        }
        return Response.error();
      }),
  );
});
