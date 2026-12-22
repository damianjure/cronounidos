import { StatusPill } from "@/components/status-pill";
import { SubmitButton } from "@/components/submit-button";
import {
  cancelRehearsalInvitation,
  inviteRehearsalTeam,
  withdrawRehearsalTeam,
} from "@/lib/rehearsal-actions";
import { INVITATION_LABEL, rehearsalPageMessage } from "@/lib/rehearsal";
import type { RehearsalInvitation } from "@/lib/rehearsal-meeting";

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
  teams: { id: string; name: string }[];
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
                    <form action={withdrawRehearsalTeam} className="auth-form">
                      <input type="hidden" name="meeting" value={meetingId} />
                      <input type="hidden" name="invitation" value={row.id} />
                      <p>
                        {row.teamName} deja de ver el ensayo, sus asignaciones y
                        tareas de este ensayo dejan de contar, y se avisa a su
                        Responsable y a las personas asignadas. Queda registrado
                        quién lo retiró y cuándo; para volver a sumarlo hay que
                        invitarlo y que acepte de nuevo.
                      </p>
                      <label>
                        <input
                          type="checkbox"
                          name="confirm"
                          value="yes"
                          required
                        />{" "}
                        Entiendo y quiero retirar al equipo
                      </label>
                      <SubmitButton variant="danger">
                        Retirar equipo
                      </SubmitButton>
                    </form>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {manages && !closed ? (
        <form action={inviteRehearsalTeam} className="inline-form">
          <input type="hidden" name="meeting" value={meetingId} />
          <label>
            Invitar otro equipo
            <select name="team" required defaultValue="">
              <option value="" disabled>
                Elegí un equipo
              </option>
              {teams
                .filter((team) => !invited.has(team.id))
                .map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
            </select>
          </label>
          <SubmitButton>Invitar</SubmitButton>
        </form>
      ) : null}
      <p className="muted">
        Es privado: lo ven {ownerTeamName} y los equipos que acepten. Responde
        el Responsable del equipo invitado.
      </p>
    </section>
  );
}
