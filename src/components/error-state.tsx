"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";

export function ErrorState({
  title,
  onRetry,
  page = false,
}: {
  title: string;
  onRetry?: () => void;
  /** True when it replaces the whole page, so the title is the page's h1. */
  page?: boolean;
}) {
  const Heading = page ? "h1" : "h2";
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <section className="panel empty" role="alert">
      <Heading>{title}</Heading>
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
