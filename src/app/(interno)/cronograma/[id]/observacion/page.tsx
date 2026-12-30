import { KeepForm } from "@/components/keep-form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { MeetingHeading } from "@/components/meeting/meeting-heading";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { renderLoadProblem } from "@/components/load-state";
import { SubmitButton } from "@/components/submit-button";
import { ReceivedObservations } from "@/components/cierre/observations";
import { readMeetingObservations } from "@/lib/cierre-observations";
import { readLive } from "@/lib/live-actions";
import { loadMeetingFacts } from "@/lib/meeting-facts";
import { warm, warmTabs } from "@/components/meeting/warm-tabs";
import { loadMeetingNav } from "@/lib/meeting-nav";
import { sendObservation } from "./actions";

export const metadata = { title: "Enviar una observación" };
const errors: Record<string, string> = {
  datos: "Escribí la observación (hasta 500 caracteres).",
  cerrada: "Esta reunión ya no recibe observaciones.",
  permiso: "No tenés acceso a esta reunión para enviar observaciones.",
  guardar: "No se pudo enviar. Reintentá.",
};
const closedMessage: Record<string, string> = {
  finished: "Esta reunión ya terminó. Ya no se pueden enviar observaciones.",
  cancelled: "Esta reunión se canceló. Ya no se pueden enviar observaciones.",
};

export default async function Observation({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const query = await searchParams;
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  // The same read the other meeting tabs use: heading and status. A failed
  // read shows the standard problem; the database still decides on send.
  const listRead = readMeetingObservations(access, id);
  const factsRead = loadMeetingFacts(id);
  warm(listRead);
  warm(factsRead);
  warmTabs(id, "envivo");
  const outcome = await loadMeetingNav(id);
  if (outcome.kind !== "loaded") return renderLoadProblem(outcome);
  const nav = outcome.data;
  const closed = closedMessage[nav.status];
  // Solo Programa y Administración leen lo enviado; para el resto la base responde «Forbidden».
  // Activities of the program (free time is not one) and, while the live runs,
  // the one on now. The stored value stays the activity name.
  const [list, live, facts] = await Promise.all([
    listRead,
    !closed && nav.published ? readLive(id) : null,
    factsRead,
  ]);
  const snapshot = live?.ok ? live.snapshot : null;
  const names = (snapshot?.blocks ?? [])
    .filter((b) => b.kind !== "free")
    .map((b) => b.name.slice(0, 100));
  const active =
    snapshot?.status === "running"
      ? snapshot.blocks.find((b) => b.id === snapshot.activeBlockId)
      : undefined;
  return (
    <>
      <MeetingHeading nav={nav} facts={facts} />
      <MeetingNav id={id} moment="envivo" bare />
      {query.ok && (
        <p className="notice" role="status">
          Observación enviada.{" "}
          <Link href={`/cronograma/${id}/en-vivo`}>Volver a En vivo ›</Link>
        </p>
      )}
      {query.error && (
        <p className="notice error" role="alert">
          {errors[query.error] ?? errors.guardar}
        </p>
      )}
      {closed ? (
        <p className="notice" role="status">
          {closed}
        </p>
      ) : (
        <KeepForm action={sendObservation} className="panel stack">
          <input type="hidden" name="meetingId" value={id} />
          <div>
            <h2>Enviar una observación</h2>
            <p className="muted obs-help">
              Le llega a Coordinación y Admin. No tiene respuesta.
            </p>
          </div>
          <label className="field">
            Actividad (opcional)
            <select
              name="block"
              defaultValue={active?.name.slice(0, 100) ?? ""}
            >
              <option value="">Toda la reunión</option>
              {names.map((name, i) => (
                <option key={`${i}-${name}`} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Observación
            <textarea name="body" rows={4} maxLength={500} required />
          </label>
          <SubmitButton>Enviar observación</SubmitButton>
        </KeepForm>
      )}
      {list.kind === "loaded" && <ReceivedObservations rows={list.data} />}
    </>
  );
}
