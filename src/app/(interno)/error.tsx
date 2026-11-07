"use client";
import { useEffect } from "react";
import { ErrorState } from "@/components/error-state";
import { sendClientEvent } from "@/lib/client-beacon";

// Keeps the menu visible when one internal screen fails (the root error page
// replaces the whole shell).
export default function InternalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    sendClientEvent("client_error", { name: error.name, digest: error.digest });
  }, [error]);
  return (
    <ErrorState page title="No pudimos cargar esta página" onRetry={reset} />
  );
}
