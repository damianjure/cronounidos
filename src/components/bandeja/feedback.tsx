import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { FeedbackForm } from "@/components/feedback-form";
import { RetryNotice } from "@/components/retry-notice";
import { dateTimeLabel } from "@/lib/date-label";
import {
  feedbackLabels,
  mentionOptions,
  mentionedFeedbackRows,
} from "@/lib/feedback/model";
import type { BandejaFeedbackSent } from "@/lib/bandeja-load";
import { permissionRpc } from "@/lib/permission-rpc";

/**
 * One open feedback request, answered in place and folded: the form the old
 * «Respuestas › Feedback» tab had. R-20: it offers only the teams that worked
 * in its own meeting.
 */
export async function FeedbackCard({
  client,
  request,
}: {
  client: SupabaseClient;
  request: { id: string; title: string; dueAt: string };
}) {
  const read = await client.rpc("feedback_request_mention_options", {
    p_request: request.id,
  });
  const parsed = mentionOptions.safeParse(read.data);
  // F17: null = the read failed, said next to the form (never blocks it).
  const teams = parsed.success && !read.error ? parsed.data : null;
  return (
    <details className="panel feedback-fold">
      <summary>Feedback · {request.title}</summary>
      <section
        className="feedback-card"
        aria-label={`Feedback de ${request.title}`}
      >
        <h2>{request.title}</h2>
        <p className="muted">
          Disponible desde{" "}
          {dateTimeLabel(request.dueAt, "America/Argentina/Buenos_Aires")}
        </p>
        {teams === null && (
          <RetryNotice text="No pudimos cargar los equipos para avisar." />
        )}
        <FeedbackForm requestId={request.id} teams={teams ?? []} />
        <p className="muted">
          Lo leen Admin y vos; si avisás a un equipo o a su responsable, también
          ellos. Una vez enviada no se puede editar, pero la podés volver a leer
          acá.
        </p>
      </section>
    </details>
  );
}

/** What the fold needs, so the page can ask for it with its own reads. */
export const loadFeedbackHistory = (client: SupabaseClient, orgId: string) =>
  Promise.all([
    client.rpc("my_mentioned_feedback", { p_org: orgId }),
    permissionRpc(client, "has_permission", {
      p_org: orgId,
      p_permission: "administer",
      p_team: null,
    }),
  ]);

/**
 * What was already sent and where the person was mentioned, folded at the foot
 * of «Responder»; for Admin, the link to the feedback panel.
 */
export async function FeedbackHistory({
  client,
  orgId,
  sent,
  anchor,
  read = loadFeedbackHistory(client, orgId),
}: {
  client: SupabaseClient;
  orgId: string;
  read?: ReturnType<typeof loadFeedbackHistory>;
  sent: BandejaFeedbackSent[];
  /** Carry the `#feedback` anchor: no open request has taken it. */
  anchor: boolean;
}) {
  const [mentionedResult, admin] = await read;
  const mentioned = mentionedFeedbackRows.safeParse(mentionedResult.data);
  const mentionedFailed = Boolean(mentionedResult.error) || !mentioned.success;
  const isAdmin = !admin.error && !!admin.data;
  const mentions = mentioned.success ? mentioned.data : [];
  if (!sent.length && !mentionedFailed && !mentions.length && !isAdmin)
    return null;
  return (
    <details className="panel" id={anchor ? "feedback" : undefined}>
      <summary>Tu feedback</summary>
      {isAdmin && (
        <p className="page-action">
          <Link className="button button-outline" href="/feedback/admin">
            Panel de feedback
          </Link>
        </p>
      )}
      {sent.length > 0 && (
        <section aria-labelledby="sent-title">
          <h2 id="sent-title">Enviadas</h2>
          {sent.map((request) => (
            <section
              key={request.id}
              className="panel feedback-card"
              aria-label={`Feedback de ${request.title}`}
            >
              <h3>{request.title}</h3>
              <p role="status">Respuesta enviada</p>
              {request.category && (
                <p className="muted">
                  {feedbackLabels[
                    request.category as keyof typeof feedbackLabels
                  ] ?? request.category}
                </p>
              )}
              {request.comment ? (
                <blockquote className="feedback-own">
                  {request.comment}
                </blockquote>
              ) : (
                <p className="muted">Sin comentario.</p>
              )}
              <p className="muted">No se puede editar.</p>
            </section>
          ))}
        </section>
      )}
      {mentionedFailed && (
        <section aria-labelledby="mentioned">
          <h2 id="mentioned">Te mencionaron</h2>
          <RetryNotice text="No pudimos cargar dónde te mencionaron." />
        </section>
      )}
      {!mentionedFailed && mentions.length > 0 && (
        <section aria-labelledby="mentioned">
          <h2 id="mentioned">Te mencionaron</h2>
          <ul className="stack" style={{ listStyle: "none", padding: 0 }}>
            {mentions.map((f) => (
              <li key={f.requestId}>
                <strong>{f.title}</strong> · {feedbackLabels[f.category]} ·{" "}
                {f.author}
                {f.comment && <p>{f.comment}</p>}
                <p className="muted">
                  {f.via === "responsible"
                    ? "Te mencionaron como Responsable."
                    : "Mencionaron a tu equipo y trabajaste en esa reunión."}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </details>
  );
}
