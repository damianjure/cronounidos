import Link from "next/link";
import { PositionActions } from "@/components/editor/position-actions";
import { ActionForm } from "@/components/action-form";
import { AssignmentNoteForm } from "@/components/confirmations/assignment-note-form";
import { SubmitButton } from "@/components/submit-button";
import type { TeamCoordination } from "@/lib/staffing/coordination";
import { Field } from "@/components/ui/field";
import {
  RequiredLabel,
  RequiredLegend,
  RequiredMark,
} from "@/components/ui/required";
import { confirmationLabels } from "@/lib/confirmations/model";
import { meetingDayLabel } from "@/lib/staffing/assign-list";
import type { PositionsBoard } from "@/lib/staffing/board";
import { positionState, type TallyKey } from "@/lib/staffing/positions-summary";
import {
  adjustPosition,
  askTeam,
  configurePosition,
  setParticipationLead,
  staffPosition,
} from "@/lib/staffing-actions";
import { teamTone } from "@/lib/team-tone";
import { AssignPicker } from "./assign-picker";
import { BackField, type Back } from "./personas-back";
import { TeamFaces } from "./team-faces";

const labels = confirmationLabels;
const priorityLabels = {
  critical: "Crítico",
  required: "Requerido",
  optional: "Opcional",
};

/**
 * One team's posts: who holds each, assign and replace in the same row, add or
 * adjust posts, and the participation lead. `only` keeps the posts of one
 * answer state (the numbers of the summary filter the list).
 */
export function PositionsTeam({
  id,
  board,
  teamId,
  back,
  only,
  style,
  expanded,
  head,
  published,
  coordination,
  assigning,
}: {
  id: string;
  board: PositionsBoard;
  teamId: string;
  back?: Back;
  only?: TallyKey | null;
  style?: React.CSSProperties;
  /** Personas screen: whether this team's row starts open (default: yes). */
  expanded?: boolean;
  /** Personas screen (08/12/2026): the folded row is the team's coverage. */
  head?: React.ReactNode;
  /** A published meeting notifies the person as soon as they are assigned. */
  published?: boolean;
  /** Set for whoever coordinates this team from outside (see loadCoordination). */
  coordination?: TeamCoordination;
  /** The assignment a notice points at: its post opens ready to replace. */
  assigning?: string;
}) {
  const { view, leadByTeam, assignGroups, nobodyAsked, day } = board;
  const team = view.teams.find((t) => t.id === teamId);
  if (!team) return null;
  const lead = leadByTeam.get(team.id);
  const positions = only
    ? team.positions.filter((p) => positionState(p) === only)
    : team.positions;
  // Same count as the coverage bar: optional posts are left out.
  const required = team.positions.filter((p) => p.priority !== "optional");
  const confirmed = required.filter(
    (p) => p.assignment?.status === "confirmed",
  ).length;
  // Collapsed once a team is fully confirmed, unless a filter is active.
  const open =
    back !== "personas" ||
    Boolean(only) ||
    expanded !== false ||
    team.positions.some((p) => p.assignment?.id === assigning);
  const vacancies = team.positions.filter(
    (p) => p.priority !== "optional" && !p.assignment,
  ).length;
  const asked = !nobodyAsked(team.id);
  const request = `${
    asked ? "¿Podés completar los puestos?" : "¿Podés preguntar quién puede?"
  } En ${team.name} ${vacancies === 1 ? "falta 1 puesto" : `faltan ${vacancies} puestos`}${
    day ? ` para el ${meetingDayLabel(day)}` : ""
  }.`;
  return (
    <section className="panel" id={`equipo-${team.id}`} style={style}>
      <details className="team-accordion" open={open}>
        {head ? (
          <summary className="team-head">{head}</summary>
        ) : (
          <summary>
            {back === "personas" && (
              <span
                className="team-tone-dot"
                data-team={teamTone(team.id)}
                aria-hidden="true"
              />
            )}
            <h2>{team.name}</h2>
            {required.length > 0 && (
              <span className="muted">
                {confirmed} de {required.length} confirmados
              </span>
            )}
          </summary>
        )}
        {back !== "personas" && required.length > 0 && (
          <p className="muted">
            {confirmed} de {required.length} puestos requeridos confirmados
          </p>
        )}
        {/* The faces belong to the unified Personas screen; the old Puestos route
          (which does not pass `back`) is on its way out and stays as it was. */}
        {back === "personas" && !head && (
          <TeamFaces positions={team.positions} />
        )}
        {coordination && !view.closed && (
          <div className="coordination-note">
            {coordination.responsible === null ? (
              <p className="muted">Sin responsable: lo manejás vos.</p>
            ) : (
              <>
                <p className="muted">
                  Responsable: {coordination.responsible} ·{" "}
                  {board.unchecked(team.id)
                    ? "No pudimos comprobar si preguntó"
                    : asked
                      ? "Ya preguntó"
                      : "No preguntó todavía"}
                </p>
                {coordination.canAsk && vacancies > 0 && (
                  <ActionForm action={askTeam}>
                    <input type="hidden" name="meetingId" value={id} />
                    <BackField back={back} />
                    <input type="hidden" name="teamId" value={team.id} />
                    <input type="hidden" name="body" value={request} />
                    <SubmitButton variant="outline">
                      {asked ? "Pedirle que complete" : "Pedirle que pregunte"}
                    </SubmitButton>
                  </ActionForm>
                )}
              </>
            )}
          </div>
        )}
        {lead && (
          <div
            role="group"
            aria-label={`Responsable de participación de ${team.name}`}
          >
            {lead.chosen ? (
              <p>
                Responsable de participación:{" "}
                <strong>{lead.personName ?? "ya elegido"}</strong>
              </p>
            ) : view.closed ? null : (
              <p>
                <span className="pill">Falta elegir responsable</span>
              </p>
            )}
            {lead.canSet && !view.closed && (
              <form action={setParticipationLead} className="auth-form">
                <input type="hidden" name="meetingId" value={id} />
                <BackField back={back} />
                <input type="hidden" name="teamId" value={team.id} />
                <label className="field">
                  Responsable de participación
                  <select name="personId" defaultValue={lead.personId ?? ""}>
                    <option value="">Sin elegir</option>
                    {lead.candidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {!lead.chosen && (
                    <small className="muted">
                      Se elige entre quienes dijeron «puedo». No impide
                      publicar.
                    </small>
                  )}
                </label>
                <SubmitButton variant="outline">Guardar</SubmitButton>
              </form>
            )}
          </div>
        )}
        {team.configure && !view.closed && (
          <details>
            <summary>Agregar puestos</summary>
            <form action={configurePosition} className="auth-form">
              <RequiredLegend />
              <input type="hidden" name="meetingId" value={id} />
              <BackField back={back} />
              <input type="hidden" name="version" value={view.version} />
              <input type="hidden" name="teamId" value={team.id} />
              <label className="field">
                <RequiredLabel>Rol</RequiredLabel>
                <select name="roleId" required>
                  {team.roles.map((r) => (
                    <option value={r.id} key={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Prioridad
                <select name="priority" defaultValue="required">
                  <option value="critical">Crítico</option>
                  <option value="required">Requerido</option>
                  <option value="optional">Opcional</option>
                </select>
                <small>
                  Crítico: cuenta para la cobertura y el verde exige que esté
                  confirmado. Requerido: cuenta para la cobertura. Opcional:
                  suma, pero no cuenta para la cobertura.
                </small>
              </label>
              <label className="field">
                <RequiredLabel>Cantidad</RequiredLabel>
                <input
                  name="quantity"
                  type="number"
                  min="1"
                  max="20"
                  defaultValue="1"
                  required
                />
              </label>
              <SubmitButton>Agregar puestos</SubmitButton>
            </form>
          </details>
        )}
        {!team.positions.length && (
          <p className="muted">Sin puestos definidos.</p>
        )}
        {only && team.positions.length > 0 && !positions.length && (
          <p className="muted">Ningún puesto de este equipo en ese estado.</p>
        )}
        <ul className="position-list">
          {positions.map((p) => (
            // Mi equipo » Puestos links here with #puesto-<id>.
            <li key={p.id} id={`puesto-${p.id}`}>
              <article
                className="position-card"
                aria-label={`${p.role} #${p.index}`}
              >
                <div className="position-head">
                  <h3>
                    {p.role} #{p.index}
                  </h3>
                  <span className="pill" data-priority={p.priority}>
                    <span aria-hidden="true">
                      {p.priority === "critical"
                        ? "◆"
                        : p.priority === "required"
                          ? "●"
                          : "○"}
                    </span>{" "}
                    {priorityLabels[p.priority]}
                  </span>
                </div>
                {/* A vacant post is just its «+ Asignar» button. */}
                {(p.assignment || view.closed) && (
                  <p className="position-holder">
                    {p.assignment ? p.assignment.personName : "Sin asignar"}
                    <span
                      className="pill"
                      data-state={p.assignment?.status ?? "vacant"}
                    >
                      {p.assignment?.status === "confirmed" && (
                        <span aria-hidden="true">✓ </span>
                      )}
                      {p.assignment ? labels[p.assignment.status] : "Vacante"}
                    </span>
                  </p>
                )}
                {p.assignment?.note && (
                  <p className="muted">Nota: {p.assignment.note}</p>
                )}
                {p.assignment && !view.closed && (
                  <AssignmentNoteForm
                    meetingId={id}
                    assignmentId={p.assignment.id}
                    note={p.assignment.note}
                    back={back ?? "personas"}
                  />
                )}
                <PositionActions
                  open={Boolean(assigning) && p.assignment?.id === assigning}
                  title={`${p.role} #${p.index}`}
                  assignLabel={p.assignment ? "Reemplazar" : "Asignar"}
                  vacant={!p.assignment}
                  assignSubtitle={
                    day ? `${team.name} · ${meetingDayLabel(day)}` : team.name
                  }
                  adjust={
                    team.configure && !view.closed ? (
                      <form action={adjustPosition} className="auth-form">
                        <input name="meetingId" type="hidden" value={id} />
                        <BackField back={back} />
                        <input name="positionId" type="hidden" value={p.id} />
                        <input
                          name="version"
                          type="hidden"
                          value={view.version}
                        />
                        <label className="field">
                          Prioridad
                          <select name="priority" defaultValue={p.priority}>
                            <option value="critical">Crítico</option>
                            <option value="required">Requerido</option>
                            <option value="optional">Opcional</option>
                          </select>
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            name="ack"
                            value="yes"
                            required
                          />{" "}
                          Confirmo el cambio operativo.
                          <RequiredMark />
                        </label>
                        <SubmitButton name="operation" value="priority">
                          Cambiar prioridad
                        </SubmitButton>
                        {!p.history.length && (
                          <SubmitButton
                            name="operation"
                            value="remove"
                            variant="outline"
                          >
                            Eliminar puesto sin historial
                          </SubmitButton>
                        )}
                      </form>
                    ) : undefined
                  }
                  assign={
                    !view.closed ? (
                      <ActionForm action={staffPosition} className="auth-form">
                        <input type="hidden" name="meetingId" value={id} />
                        <BackField back={back} />
                        <input
                          type="hidden"
                          name="version"
                          value={view.version}
                        />
                        <input type="hidden" name="positionId" value={p.id} />
                        <input
                          type="hidden"
                          name="expected"
                          value={p.assignment?.id ?? ""}
                        />
                        <input
                          type="hidden"
                          name="status"
                          value={p.assignment?.status ?? ""}
                        />
                        <input
                          type="hidden"
                          name="respondedAt"
                          value={p.assignment?.respondedAt ?? ""}
                        />
                        {published && (
                          <p className="muted">
                            La reunión está publicada: se le avisa al asignar.
                          </p>
                        )}
                        {coordination?.responsible && (
                          <p>
                            <strong>{team.name} tiene responsable.</strong>{" "}
                            Asignás como excepción.
                          </p>
                        )}
                        {day && nobodyAsked(team.id) && (
                          <div className="assign-ask">
                            <p>
                              Todavía no se preguntó quién puede el{" "}
                              {meetingDayLabel(day)}.
                            </p>
                            <Link
                              href={`/mi-area/equipo?tab=disponibilidad&equipo=${team.id}`}
                            >
                              Preguntar quién puede
                            </Link>
                          </div>
                        )}
                        <AssignPicker
                          groups={assignGroups(team.id, p.id)}
                          unchecked={board.unchecked(team.id)}
                          idPrefix={p.id}
                        />
                        {/* Without the day (assigning without reading the
                          meeting) absences are unknown: keep the reason at
                          hand, or the database could only refuse. */}
                        {!day && (
                          <Field
                            id={`motivo-${p.id}`}
                            label="Motivo, si la persona marcó que no está disponible ese día"
                            hint="Queda registrado para Coordinación. Entre 3 y 300 caracteres."
                          >
                            {(attrs) => (
                              <input
                                name="unavailableReason"
                                maxLength={300}
                                {...attrs}
                              />
                            )}
                          </Field>
                        )}
                      </ActionForm>
                    ) : undefined
                  }
                  history={
                    p.history.length ? (
                      <ul>
                        {p.history.map((h, i) => (
                          <li key={i}>
                            {h.personName} · {labels[h.status]}
                            {h.replaced ? " · Reemplazado" : ""}
                            {h.replaced && h.replacementName && (
                              <>
                                {" por "}
                                {h.replacementPersonId ? (
                                  <Link
                                    href={`/personas/${h.replacementPersonId}`}
                                  >
                                    {h.replacementName}
                                  </Link>
                                ) : (
                                  h.replacementName
                                )}
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : undefined
                  }
                />
              </article>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
