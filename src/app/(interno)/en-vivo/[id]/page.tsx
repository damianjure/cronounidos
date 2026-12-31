import { RetryNotice } from "@/components/retry-notice";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { z } from "zod";
import { readLive } from "@/lib/live-actions";
import { LiveConsole } from "@/components/live/live-console";
import { ForceDarkTheme } from "@/components/force-dark-theme";
import { hasPersonasScreen, loadPersonasNav } from "@/lib/meeting-nav";
import { canEditMeetings } from "@/lib/editor/server";
export const metadata = { title: "En vivo" };

export default async function LivePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const result = await readLive(id, { includeReplacements: true });
  // Same 404 as a meeting that does not exist: no hint about which ones do.
  if (!result.ok && result.denied) notFound();
  if (!result.ok) {
    // Quien no edita no tiene el editor: vuelve a la vista de consulta.
    const backHref = (await canEditMeetings())
      ? `/cronograma/${id}`
      : `/cronograma/${id}/ver`;
    return (
      <>
        <ForceDarkTheme />
        <Link className="back-link" href={backHref}>
          <ChevronLeft size={18} aria-hidden="true" />
          Volver a la reunión
        </Link>
        <h1 className="live-title">Modo en vivo</h1>
        {result.unavailable ? (
          <p className="notice" role="status">
            Esta reunión todavía es un borrador. El modo en vivo se activa
            cuando la publicás.
          </p>
        ) : (
          <RetryNotice text={result.message} />
        )}
      </>
    );
  }
  // «Ver respuestas»: operating the live meeting does not open «Personas», so
  // whoever cannot open it keeps going to their own answers.
  const nav = result.snapshot.confirmations ? await loadPersonasNav(id) : null;
  const answersHref =
    nav?.kind === "loaded" && !hasPersonasScreen(nav.data)
      ? `/bandeja?tab=responder&meeting=${id}`
      : `/cronograma/${id}/personas`;
  return (
    <>
      <ForceDarkTheme />
      <LiveConsole
        key={result.snapshot.meetingId}
        initial={result.snapshot}
        initialReplacements={result.replacements}
        canStaffMeeting={result.canStaffMeeting}
        answersHref={answersHref}
      />
    </>
  );
}
