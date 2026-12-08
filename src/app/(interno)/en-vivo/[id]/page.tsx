import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { readLive } from "@/lib/live-actions";
import { LiveConsole } from "@/components/live/live-console";
import { ForceDarkTheme } from "@/components/force-dark-theme";
import { hasPersonasScreen, loadPersonasNav } from "@/lib/meeting-nav";
export const metadata = { title: "En vivo" };

export default async function LivePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const result = await readLive(id);
  // Same 404 as a meeting that does not exist: no hint about which ones do.
  if (!result.ok && result.denied) notFound();
  if (!result.ok)
    return (
      <>
        <ForceDarkTheme />
        <h1>Modo en vivo</h1>
        {result.unavailable ? (
          <p className="notice" role="status">
            Esta reunión todavía es un borrador. El modo en vivo se activa
            cuando la publicás.
          </p>
        ) : (
          <p className="notice" role="alert">
            {result.message} Solo reuniones publicadas y usuarios autorizados.
          </p>
        )}
        <nav className="page-links" aria-label="Volver">
          <Link href={`/cronograma/${id}`}>Volver al cronograma</Link>
        </nav>
      </>
    );
  // «Ver respuestas»: operating the live meeting does not open «Personas», so
  // whoever cannot open it keeps going to their own answers.
  const nav = result.snapshot.confirmations ? await loadPersonasNav(id) : null;
  const answersHref =
    nav?.kind === "loaded" && !hasPersonasScreen(nav.data)
      ? `/respuestas?tab=confirmar&meeting=${id}`
      : `/cronograma/${id}/personas`;
  return (
    <>
      <ForceDarkTheme />
      <LiveConsole
        key={result.snapshot.meetingId}
        initial={result.snapshot}
        answersHref={answersHref}
      />
    </>
  );
}
