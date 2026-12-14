"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";

// F17: a failed read said in place, with a retry that refreshes the server data
// only; client state (a comment being typed) survives router.refresh().
export function RetryNotice({ text }: { text: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div role="alert" className="notice error retry-notice">
      <p>{text}</p>
      <Button
        variant="outline"
        disabled={pending}
        aria-busy={pending || undefined}
        onClick={() => start(() => router.refresh())}
      >
        {pending ? "Reintentando…" : "Reintentar"}
      </Button>
    </div>
  );
}
