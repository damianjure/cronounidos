"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";

export function ErrorState({
  title,
  onRetry,
}: {
  title: string;
  onRetry?: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <section className="panel empty" role="alert">
      <h2>{title}</h2>
      <p className="muted">
        Fue un problema nuestro. Probá de nuevo en unos segundos.
      </p>
      <Button
        disabled={pending}
        aria-busy={pending || undefined}
        onClick={() => (onRetry ? onRetry() : start(() => router.refresh()))}
      >
        {pending ? "Reintentando…" : "Reintentar"}
      </Button>
    </section>
  );
}
