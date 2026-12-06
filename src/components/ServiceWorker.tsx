"use client";
import { useEffect } from "react";

// Registra el service worker (solo en producción) para el modo sin conexión.
export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => reg.update())
      .catch(() => {});
  }, []);
  return null;
}
