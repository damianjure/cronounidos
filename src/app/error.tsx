"use client";
import { useEffect } from "react";
import { sendClientEvent } from "@/lib/client-beacon";
import { Button } from "@/components/ui/button";
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Error de aplicación", error.digest ?? "sin digest");
    sendClientEvent("client_error", {
      name: error.name,
      digest: error.digest,
    });
  }, [error]);
  return (
    <section className="panel empty">
      <h1>No pudimos cargar esta página</h1>
      <p className="muted">
        Revisá tu conexión y volvé a intentar. Si el problema continúa, avisale
        a la persona que administra Crono US.
      </p>
      <Button onClick={reset}>Volver a intentar</Button>
    </section>
  );
}
