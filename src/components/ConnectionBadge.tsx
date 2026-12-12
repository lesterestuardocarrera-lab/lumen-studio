"use client";
import { useEffect, useState } from "react";

// Indicador pequeño: avisa cuando no hay internet (la app sigue funcionando).
export default function ConnectionBadge() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  if (online) return null;
  return (
    <span className="rounded-full bg-vitral-500/15 px-2 py-0.5 text-xs text-vitral-300 ring-1 ring-vitral-500/30">
      Sin conexión · todo sigue funcionando
    </span>
  );
}
