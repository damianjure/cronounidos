import Link from "next/link";

export function AccessDenied({ reason }: { reason: string }) {
  return (
    <section className="panel empty" aria-labelledby="access-denied-title">
      <h1 id="access-denied-title">No tenés acceso a esto</h1>
      <p className="muted">{reason}</p>
      <Link className="button" href="/inicio">
        Volver a Inicio
      </Link>
    </section>
  );
}
