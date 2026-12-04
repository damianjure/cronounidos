import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { AvailabilityQueries } from "@/components/availability/availability-queries";
import { ConfirmTab } from "@/components/respuestas/confirm-tab";
import { FeedbackView } from "@/components/respuestas/feedback-view";
import { RespuestasHeader } from "@/components/respuestas/respuestas-header";
import {
  confirmarPending,
  firstTabWithPending,
  loadConfirmar,
  loadDisponibilidadPending,
  loadFeedbackPending,
  parseTab,
  type TabCounts,
} from "@/lib/respuestas";

export const metadata = { title: "Avisos" };

const confirmErrors: Record<string, string> = {
  conflicto:
    "Alguien cambió esta respuesta recién. Revisala y volvé a guardar.",
  motivo: "El motivo puede tener hasta 300 caracteres.",
};

const availabilityErrors: Record<string, string> = {
  asignada:
    "Ya te asignaron en esa fecha. Hablá con quien asigna para cambiar tu respuesta.",
  noconsultada: "Esa fecha ya no está en tus consultas.",
  permiso: "No tenés permiso para responder esa consulta.",
};

/**
 * «Respuestas»: Confirmar, Disponibilidad and Feedback in one screen. The
 * number on each tab is what still waits for an answer; opening without a tab
 * lands on the first one that has something, or says «Estás al día».
 */
// «Respuesta guardada» when the card just answered holds a single assignment.
function savedLabel(
  meetings: { meetingId: string; own: unknown[] }[],
  meetingId: string | undefined,
) {
  const answered = meetings.find((m) => m.meetingId === meetingId);
  return answered?.own.length === 1
    ? "Respuesta guardada."
    : "Respuestas guardadas.";
}

export default async function Respuestas({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    meeting?: string;
    ok?: string;
    error?: string;
  }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  if (query.meeting && !z.uuid().safeParse(query.meeting).success) notFound();
  const [confirmar, disponibilidad, feedback] = await Promise.all([
    loadConfirmar(access.client, access.orgId, access.user.id, query.meeting),
    loadDisponibilidadPending(access.client),
    loadFeedbackPending(access.client, access.orgId),
  ]);
  const counts: TabCounts = {
    confirmar: confirmarPending(confirmar.meetings, confirmar.proposals),
    ...(disponibilidad === null ? {} : { disponibilidad }),
    ...(feedback === null ? {} : { feedback }),
  };
  const current = parseTab(query.tab) ?? firstTabWithPending(counts);
  const ownName = confirmar.meetings.find((m) => m.own.length)?.own[0]
    ?.personName;
  return (
    <>
      <RespuestasHeader current={current} counts={counts} />
      {current === null && (
        <section className="panel empty">
          <h2>Estás al día</h2>
          <p className="muted">Nada para responder.</p>
          <p className="muted">
            Cuando te asignen o te pregunten algo, lo ves acá.
          </p>
        </section>
      )}
      {current === "confirmar" && (
        <>
          {query.error && (
            <p role="alert" className="notice error">
              {confirmErrors[query.error] ??
                "No se pudo guardar. Probá de nuevo."}
            </p>
          )}
          {query.ok && (
            <p role="status" className="notice">
              {savedLabel(confirmar.meetings, query.meeting)}
            </p>
          )}
          <ConfirmTab
            meetings={confirmar.meetings}
            proposals={confirmar.proposals}
            ownPersonId={confirmar.ownPersonId}
            ownName={ownName ?? ""}
            failed={confirmar.failed}
          />
        </>
      )}
      {current === "disponibilidad" && (
        <>
          {query.error && (
            <p role="alert" className="notice error">
              {availabilityErrors[query.error] ??
                "No se pudo guardar. Probá de nuevo."}
            </p>
          )}
          {query.ok && (
            <p role="status" className="notice">
              Respuesta guardada.
            </p>
          )}
          <AvailabilityQueries client={access.client} />
        </>
      )}
      {current === "feedback" && (
        <FeedbackView
          access={access}
          query={{ ok: query.ok, error: query.error }}
        />
      )}
    </>
  );
}
