import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Identifica cada versión publicada: las ventanas del proyector se recargan
  // solas si el operador ya usa una versión más nueva.
  env: {
    NEXT_PUBLIC_BUILD: process.env.VERCEL_GIT_COMMIT_SHA ?? `local-${Date.now()}`,
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Procesa Tailwind CSS (no quitar: sin esto el sitio pierde los estilos).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
