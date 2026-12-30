import { KeepForm } from "@/components/keep-form";
import { RecipientFields } from "@/components/recipient-fields";
import { StatusPill } from "@/components/status-pill";
import { SubmitButton } from "@/components/submit-button";
import {
  cancelRehearsalInvitation,
  inviteRehearsalTeam,
  withdrawRehearsalTeam,
} from "@/lib/rehearsal-actions";
import { INVITATION_LABEL, rehearsalPageMessage } from "@/lib/rehearsal";
import type { RehearsalInvitation } from "@/lib/rehearsal-meeting";
import {
  blockedText,
  sendableLabel,
  type SendableTeam,
} from "@/lib/team-reach";

/**
 * Plan 4.3 (DECISIONS 25/11/2026, «Ensayos unificados con la reunión»):
 * «Invitar a otro equipo: sección dentro de «Personas» de la reunión; mismas
 * reglas (invita el Responsable del equipo dueño o Administración, responde el
 * Responsable del invitado)». Es la sección que tenía `/ensayos/[id]`, mudada a
 * la reunión; las acciones siguen siendo los mismos RPC de la base.
 */
export function EnsayoInvitations({
  meetingId,
  ownerTeamName,
  invitations,
  teams,
  manages,
  closed,
  result,
}: {
  meetingId: string;
  ownerTeamName: string;
  invitations: RehearsalInvitation[];
  teams: SendableTeam[];
  manages: boolean;
  closed: boolean;
  result?: string | null;
}) {
  const message = rehearsalPageMessage(result);
  const invited = new Set(
    invitations
      .filter((row) => row.status === "pending" || row.status === "accepted")
      .map((row) => row.teamId),
  );
  return (
    <section
      className="panel rehearsal-teams"
      aria-labelledby="ensayo-inv-title"
    >
      <h2 id="ensayo-inv-title">Equipos invitados</h2>
      {message && (
        <p
          className={`notice${message.ok ? "" : " error"}`}
          role={message.ok ? "status" : "alert"}
        >
          {message.text}
        </p>
      )}
      {invitations.length === 0 ? (
        <p className="muted">Todavía no invitaste a otro equipo.</p>
      ) : (
        <ul className="member-list">
          {invitations.map((row) => {
            const answer =
              row.status === "accepted" && row.askedAgain
                ? "again"
                : row.status;
            const waiting = answer === "pending" || answer === "again";
            return (
              <li key={row.id}>
                <strong>{row.teamName}</strong>{" "}
                <StatusPill
                  tone={
                    answer === "accepted" ? "ok" : waiting ? "warn" : "neutral"
                  }
                  icon={
                    answer === "accepted"
                      ? "check"
                      : waiting
                        ? "clock"
                        : "alert"
                  }
                >
                  {INVITATION_LABEL[answer] ?? answer}
                </StatusPill>
                {answer === "accepted" && row.respondedByName
                  ? ` (${row.respondedByName})`
                  : ""}
                {manages && row.status === "pending" ? (
                  <form
                    action={cancelRehearsalInvitation}
                    className="inline-form"
                  >
                    <input type="hidden" name="meeting" value={meetingId} />
                    <input type="hidden" name="invitation" value={row.id} />
                    <SubmitButton variant="outline">
                      Cancelar invitación
                    </SubmitButton>
                  </form>
                ) : null}
                {manages && !closed && row.status === "accepted" ? (
                  <details className="fold-form">
                    <summary>Retirar equipo</summary>
                    <KeepForm
                      action={withdrawRehearsalTeam}
                      className="auth-form"
                    >
                      <input type="hidden" name="meeting" value={meetingId} />
                      <input type="hidden" name="invitation" value={row.id} />
                      <p>
                        Deja de ver el ensayo y pierde sus puestos y tareas. Se
                        avisa a sus personas.
                      </p>
                      <label>
                        <input
                          type="checkbox"
                          name="confirm"
                          value="yes"
                          required
                        />{" "}
                        Entiendo que para volver hay que invitarlo de nuevo
                      </label>
                      <SubmitButton variant="danger">
                        Retirar equipo
                      </SubmitButton>
                    </KeepForm>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {manages && !closed ? (
        <KeepForm action={inviteRehearsalTeam} className="inline-form">
          <input type="hidden" name="meeting" value={meetingId} />
          <RecipientFields
            name="team"
            label="Invitar otro equipo"
            placeholder="Elegí un equipo"
            submit="Invitar"
            options={teams
              .filter((team) => !invited.has(team.id))
              .map((team) => ({
                value: team.id,
                label: sendableLabel(team),
                blocked: blockedText(team, "la invitación"),
              }))}
          />
        </KeepForm>
      ) : null}
      <p className="muted">
        Lo ven solo {ownerTeamName} y los equipos que acepten.
      </p>
    </section>
  );
}
