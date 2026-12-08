import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * The one «sin acceso» screen. Optional `reason` says what is restricted and to whom
 * (e.g. «Esta sección es para Admin y el Responsable de Programa.»); the second
 * line tells the person what to do next.
 */
export function AccessDenied({ reason }: { reason?: string }) {
  return (
    <section
      className="panel empty empty-state-page access-denied"
      aria-labelledby="access-denied-title"
    >
      <span className="state-icon" aria-hidden="true">
        <Lock size={28} />
      </span>
      <h1 id="access-denied-title">No tenés acceso a esto</h1>
      {reason && <p className="muted">{reason}</p>}
      <p className="muted">
        ¿Lo necesitás? Pedile acceso a una persona con rol Admin.
      </p>
      <Button asChild variant="outline">
        <Link href="/inicio">Volver a Inicio</Link>
      </Button>
    </section>
  );
}
