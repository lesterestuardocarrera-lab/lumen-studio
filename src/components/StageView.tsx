"use client";
// Monitor de escenario: lo que ven los músicos / el predicador.
import { useEffect, useState } from "react";
import type { LiveState } from "@/lib/store";
import { stripMarks } from "@/lib/format";

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="tabular-nums">
      {now?.toLocaleTimeString("es-GT", { hour: "2-digit", minute: "2-digit" }) ?? ""}
    </span>
  );
}

export default function StageView({
  state,
  showClock,
  className = "",
}: {
  state: LiveState;
  showClock: boolean;
  className?: string;
}) {
  const cur = state.slide;
  const nxt = state.next;
  return (
    <div
      className={`flex flex-col bg-black p-[2.5cqh] text-white ${className}`}
      style={{ containerType: "size" }}
    >
      <div className="flex items-center justify-between text-[3.5cqh] text-noche-400">
        <span className="truncate">
          <span className="mr-[1.5cqh] rounded bg-noche-800 px-[1cqh] text-[2.4cqh] uppercase tracking-wide text-vitral-400">
            Escenario
          </span>
          {state.songTitle}
          {cur?.label ? ` · ${cur.label}` : ""}
        </span>
        <span className="flex items-center gap-[2cqh]">
          {state.blank && <span className="rounded bg-red-600 px-[1cqh] text-white">NEGRO</span>}
          {showClock && <Clock />}
        </span>
      </div>
      <div className="flex flex-[3] flex-col items-center justify-center text-center text-[7cqh] font-semibold leading-tight">
        {state.media?.mode === "slide" ? (
          <p className="text-[5cqh] text-sky-300">
            {state.media.kind === "video" ? "🎬" : "🖼"} {state.media.name}
          </p>
        ) : cur ? (
          cur.lines.map((l, i) => <p key={i}>{stripMarks(l)}</p>)
        ) : (
          <p className="text-noche-600">—</p>
        )}
      </div>
      <div className="flex-[1.4] border-t border-noche-700 pt-[1.5cqh]">
        <div className="text-[2.8cqh] uppercase tracking-wide text-vitral-400">
          Siguiente{nxt?.label ? ` · ${nxt.label}` : ""}
        </div>
        <div className="text-[4.5cqh] leading-tight text-noche-300">
          {nxt ? nxt.lines.map((l, i) => <p key={i}>{stripMarks(l)}</p>) : <p className="text-noche-600">Fin</p>}
        </div>
      </div>
    </div>
  );
}
