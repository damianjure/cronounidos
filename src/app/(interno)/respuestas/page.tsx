import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { AvailabilityQueries } from "@/components/availability/availability-queries";
import { ConfirmTab } from "@/components/respuestas/confirm-tab";
import { FeedbackView } from "@/components/respuestas/feedback-view";
import { InvitationOffers } from "@/components/invitation-offers";
import { InvitationResults } from "@/components/invitation-results";
import { RequestRows } from "@/components/request-rows";
import { RehearsalInvites } from "@/components/rehearsal-invites";
import { ResponsibleProposals } from "@/components/responsible-proposals";
import { requestsIn } from "@/lib/entre-equipos";
import { requestList } from "@/lib/music/repertoire";
import { loadInvitations } from "@/lib/my-invitations";
import { RespuestasHeader } from "@/components/respuestas/respuestas-header";
import {
  confirmarPending,
  firstTabWithPending,
  loadConfirmar,
  loadDisponibilidadPending,
  loadFeedbackPending,
  parseTab,
  type RespuestasTab,
  type TabCounts,
} from "@/lib/respuestas";

export const metadata = { title: "Responder" };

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
    notice?: string;
    ok?: string;
    error?: string;
    oferta?: string;
    responsable?: string;
    ensayo?: string;
  }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  if (query.meeting && !z.uuid().safeParse(query.meeting).success) notFound();
  const [confirmar, disponibilidad, feedback, invitations, requestsRead] =
    await Promise.all([
      loadConfirmar(access.client, access.orgId, access.user.id, query.meeting),
      loadDisponibilidadPending(access.client),
      loadFeedbackPending(access.client, access.orgId),
      loadInvitations(access.client, access.user.id),
      access.client.rpc("list_requests"),
    ]);
  // The same «Me piden» rows Inicio asks about; they are answered in Pedidos.
  const parsedRequests = requestList.safeParse(requestsRead.data);
  const requestsFailed = !!requestsRead.error || !parsedRequests.success;
  const requests =
    !requestsFailed && parsedRequests.success
      ? requestsIn(parsedRequests.data, "me-piden")
      : [];
  const counts: TabCounts = {
    confirmar:
      confirmarPending(confirmar.meetings, confirmar.proposals) +
      invitations.count +
      requests.length,
    ...(disponibilidad === null ? {} : { disponibilidad }),
    ...(feedback === null ? {} : { feedback }),
  };
  // A tab whose read failed says so: never «Estás al día» over an unknown.
  const confirmarFailed =
    confirmar.failed ||
    confirmar.proposalsFailed ||
    invitations.failed ||
    requestsFailed;
  const unread: RespuestasTab | null = confirmarFailed
    ? "confirmar"
    : disponibilidad === null
      ? "disponibilidad"
      : feedback === null
        ? "feedback"
        : null;
  const current = parseTab(query.tab) ?? firstTabWithPending(counts) ?? unread;
  const ownName = confirmar.meetings.find((m) => m.own.length)?.own[0]
    ?.personName;
  return (
    <>
      <RespuestasHeader
        current={current}
        counts={confirmarFailed ? { ...counts, confirmar: undefined } : counts}
        incomplete={unread !== null}
      />
      <InvitationResults query={query} />
      {confirmar.proposalsFailed && (
        <p role="alert" className="notice error">
          No pudimos cargar tus propuestas de reemplazo. Volvé a intentar.
        </p>
      )}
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
          {invitations.failed && (
            <p role="alert" className="notice error">
              No pudimos cargar todas tus invitaciones. Volvé a intentar.
            </p>
          )}
          <ResponsibleProposals
            proposals={invitations.proposals}
            volver="avisos"
          />
          {invitations.offers && (
            <InvitationOffers
              offers={invitations.offers}
              accepted={invitations.accepted}
              volver="avisos"
            />
          )}
          <RehearsalInvites invites={invitations.rehearsals} volver="avisos" />
          {requestsFailed && (
            <p role="alert" className="notice error">
              No pudimos cargar tus pedidos. Volvé a intentar.
            </p>
          )}
          {requests.length > 0 && (
            <section
              className="avisos-requests"
              aria-labelledby="requests-title"
            >
              <h2 id="requests-title">Pedidos para responder</h2>
              <RequestRows requests={requests} />
            </section>
          )}
          <ConfirmTab
            meetings={confirmar.meetings}
            proposals={confirmar.proposals}
            ownPersonId={confirmar.ownPersonId}
            ownName={ownName ?? ""}
            noticeId={
              z.uuid().safeParse(query.notice).success
                ? query.notice
                : undefined
            }
            noticeMeetingId={query.meeting}
            failed={confirmar.failed}
            asked={
              confirmar.proposalsFailed ||
              invitations.count > 0 ||
              invitations.failed ||
              requests.length > 0 ||
              requestsFailed
            }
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
