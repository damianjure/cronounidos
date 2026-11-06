import Link from "next/link";

/**
 * The one «sin acceso» screen. `reason` says what is restricted and to whom
 * (e.g. «Esta sección es para Admin y el Responsable de Programa.»); the second
 * line tells the person what to do next.
 */
export function AccessDenied({ reason }: { reason: string }) {
  return (
    <section className="panel empty" aria-labelledby="access-denied-title">
      <h1 id="access-denied-title">No tenés acceso a esto</h1>
      <p className="muted">{reason}</p>
      <p className="muted">
        ¿Lo necesitás? Pedile acceso a una persona con rol Admin.
      </p>
      <Link className="button button-outline" href="/inicio">
        Volver a Inicio
      </Link>
    </section>
  );
}
