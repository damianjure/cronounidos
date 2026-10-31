"use client";
import { useEffect, useState } from "react";

const SLOW_AFTER_MS = 8_000;
const STALLED_AFTER_MS = 20_000;

// Keeps a skeleton from staying on screen forever. Errors are handled by
// error.tsx; this covers requests that never resolve (bad signal, stalled
// server): first a hint, then an explicit way to retry.
export function LoadingWatchdog({
  slowAfterMs = SLOW_AFTER_MS,
  stalledAfterMs = STALLED_AFTER_MS,
}: {
  slowAfterMs?: number;
  stalledAfterMs?: number;
}) {
  const [stage, setStage] = useState<"ok" | "slow" | "stalled">("ok");

  useEffect(() => {
    const slow = window.setTimeout(() => setStage("slow"), slowAfterMs);
    const stalled = window.setTimeout(
      () => setStage("stalled"),
      stalledAfterMs,
    );
    return () => {
      window.clearTimeout(slow);
      window.clearTimeout(stalled);
    };
  }, [slowAfterMs, stalledAfterMs]);

  if (stage === "ok") return null;
  return (
    <p className="notice" role="status">
      {stage === "slow"
        ? "Está tardando más de lo normal. Puede ser la conexión."
        : "No pudimos terminar de cargar. Revisá tu conexión."}
      {stage === "stalled" && (
        <>
          {" "}
          <button
            type="button"
            className="button button-outline"
            onClick={() => window.location.reload()}
          >
            Volver a intentar
          </button>
        </>
      )}
    </p>
  );
}
