import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { readLive } from "./actions";
import { LiveConsole } from "@/components/live/live-console";
import { AccessDenied } from "@/components/access-denied";
export const metadata = { title: "En vivo" };

export default async function LivePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const result = await readLive(id);
  if (!result.ok && result.denied)
    return <AccessDenied reason={result.message} />;
  if (!result.ok)
    return (
      <>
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
  return (
    <LiveConsole key={result.snapshot.meetingId} initial={result.snapshot} />
  );
}
