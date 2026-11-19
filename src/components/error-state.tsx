"use client";
import { useRouter } from "next/navigation";
import { useSyncExternalStore, useTransition } from "react";
import { errorCopy, useReachability } from "@/lib/connectivity";
import { Button } from "@/components/ui/button";

const subscribeOnLine = (notify: () => void) => {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
};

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
  const reachable = useReachability() === "reachable";
  const onLine = useSyncExternalStore(
    subscribeOnLine,
    () => navigator.onLine,
    () => true,
  );
  return (
    <section className="panel empty" role="alert">
      <Heading>{title}</Heading>
      <p className="muted">{errorCopy({ reachable, onLine })}</p>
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
