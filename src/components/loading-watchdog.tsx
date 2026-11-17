"use client";
import { useEffect, useRef, useState } from "react";

const SLOW_AFTER_MS = 8_000;
const STALLED_AFTER_MS = 20_000;

type Stage = "ok" | "slow" | "stalled";

// Keeps a skeleton from staying on screen forever. Errors are handled by
// error.tsx; this covers requests that never resolve (bad signal, stalled
// server): first a hint, then a stopped shimmer and an explicit retry.
// It renders nothing until a threshold passes, so it adds no markup (and no
// layout shift) on a normal load.
export function LoadingWatchdog({
  slowAfterMs = SLOW_AFTER_MS,
  stalledAfterMs = STALLED_AFTER_MS,
}: {
  slowAfterMs?: number;
  stalledAfterMs?: number;
}) {
  const [stage, setStage] = useState<Stage>("ok");
  const anchor = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const slow = window.setTimeout(() => setStage("slow"), slowAfterMs);
    const stalled = window.setTimeout(
      () => setStage("stalled"),
      stalledAfterMs,
    );
    // Losing the connection is not worth waiting 20 s for.
    const offline = () => setStage("stalled");
    window.addEventListener("offline", offline);
    return () => {
      window.clearTimeout(slow);
      window.clearTimeout(stalled);
      window.removeEventListener("offline", offline);
    };
  }, [slowAfterMs, stalledAfterMs]);

  // Tell the region which stage it is in so CSS can stop the shimmer: a
  // placeholder that keeps pulsing says "almost there" when it is not.
  useEffect(() => {
    const region = anchor.current?.closest<HTMLElement>(
      "[data-loading-region]",
    );
    if (region) region.dataset.stage = stage;
  }, [stage]);

  const stalled = stage === "stalled";
  if (stage === "ok") return <span ref={anchor} hidden />;
  return (
    <>
      <span ref={anchor} hidden />
      {!stalled ? (
        <p className="notice">
          Está tardando más de lo normal. Puede ser la conexión.
        </p>
      ) : (
        <div className="notice" role="alert">
          <strong>
            {navigator.onLine
              ? "No pudimos terminar de cargar."
              : "Sin conexión."}
          </strong>
          <p>
            {navigator.onLine
              ? "Revisá tu conexión y probá de nuevo."
              : "Cuando vuelva, probá de nuevo."}
          </p>
          <button
            type="button"
            className="button button-primary notice-retry"
            onClick={() => window.location.reload()}
          >
            Volver a intentar
          </button>
        </div>
      )}
    </>
  );
}
