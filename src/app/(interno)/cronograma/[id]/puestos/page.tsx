import { PositionActions } from "@/components/editor/position-actions";
import { isUuid } from "@/lib/is-uuid";
import {
  RequiredLabel,
  RequiredLegend,
  RequiredMark,
} from "@/components/ui/required";
import Link from "next/link";
import { dateTimeLabel } from "@/lib/date-label";
import { unavailableOn } from "@/lib/availability/model";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import {
  staffing,
  conflicts,
  blockStaffing,
  staffingMessages,
} from "@/lib/staffing/model";
import {
  MAX_NOTE,
  confirmationLabels,
  isWaiting,
} from "@/lib/confirmations/model";
import { AssignmentNoteForm } from "@/components/confirmations/assignment-note-form";
import { ActionForm } from "@/components/action-form";
import { coverageProgress, type MatrixRow } from "@/lib/staffing/coverage";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { OverflowMenu } from "@/components/overflow-menu";
import { SubmitButton } from "@/components/submit-button";
import { Field } from "@/components/ui/field";
import {
  configurePosition,
  staffPosition,
  justifyConflict,
  adjustPosition,
  replaceBlockPerson,
  setParticipationLead,
  liveReplacement,
  retryAvailabilityLink,
} from "./actions";
const labels = confirmationLabels;
const priorityLabels = {
  critical: "Crítico",
  required: "Requerido",
  optional: "Opcional",
};
// The colour always comes with these words.
const coverageStateLabel = (c: ReturnType<typeof coverageProgress>): string =>
  c.color === "gray"
    ? "Sin puestos requeridos"
    : c.color === "red"
      ? "Cobertura baja"
      : c.color === "green"
        ? "Cobertura completa"
        : c.criticalMissing
          ? "Falta confirmar un puesto crítico"
          : "Cobertura parcial";
type ParticipationLead = {
  teamId: string;
  personId: string | null;
  personName: string | null;
  chosen: boolean;
  canSet: boolean;
  candidates: { id: string; name: string }[];
};
export const metadata = { title: "Puestos" };

export default async function Positions({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string; disp?: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const { data, error } = await access.client.rpc("get_meeting_staffing", {
    p_meeting: id,
  });
  if (error) {
    if (error.message.includes("Forbidden")) notFound();
    throw new Error("No se pudieron consultar los puestos.");
  }
  const view = staffing.parse(data);
  // CRONO-10: everything below that needs only the meeting id goes in one
  // round; the checks keep their original order afterwards.
  const [
    query,
    conflictResult,
    blockResult,
    leadResult,
    linkStatus,
    replacementsResult,
    meetingRow,
  ] = await Promise.all([
    searchParams,
    access.client.rpc("get_staffing_conflicts", { p_meeting: id }),
    access.client.rpc("get_block_staffing", { p_meeting: id }),
    // E17 T11: Responsable de participación por equipo. Si la lectura falla, la
    // pantalla sigue sin esa parte (no bloquea nada).
    access.client.rpc("participation_leads", { p_meeting: id }),
    // E18 T10: respuestas de disponibilidad del día que no se vincularon.
    access.client.rpc("availability_link_status", { p_meeting: id }),
    // E18 T8: pedidos de reemplazo de la reunión (la política de lectura filtra).
    access.client
      .from("live_replacements")
      .select(
        "id,team_id,position_id,assignment_id,original_person_id,status,reason,proposed_person_id,manual,requested_at",
      )
      .eq("meeting_id", id)
      .in("status", ["needed", "proposed", "accepted"])
      .order("requested_at"),
    // Same day the database checks: draft, else published, else the meeting row.
    access.client
      .from("meetings")
      .select("date,draft_revision_id,published_revision_id")
      .eq("id", id)
      .maybeSingle(),
  ]);
  if (conflictResult.error)
    throw new Error("No se pudieron verificar los solapamientos.");
  const overlaps = conflicts.parse(conflictResult.data);
  if (blockResult.error)
    throw new Error("No se pudieron consultar los responsables.");
  const blockPeople = blockStaffing.parse(blockResult.data);
  const leadByTeam = new Map(
    (Array.isArray(leadResult.data)
      ? (leadResult.data as ParticipationLead[])
      : []
    ).map((l) => [l.teamId, l]),
  );
  const unlinkedAvailability = Array.isArray(linkStatus.data)
    ? Number(
        (linkStatus.data[0] as { pending?: number } | undefined)?.pending ?? 0,
      )
    : 0;
  const replacements = replacementsResult.data ?? [];
  const staffNames = new Map(
    view.teams.flatMap((t) => t.people.map((x) => [x.id, x.name] as const)),
  );
  const positionLabel = new Map(
    view.teams.flatMap((t) =>
      t.positions.map((x) => [x.id, `${x.role} ${x.index}`] as const),
    ),
  );
  const revisionId =
    meetingRow.data?.draft_revision_id ??
    meetingRow.data?.published_revision_id;
  const revision = revisionId
    ? await access.client
        .from("meeting_revisions")
        .select("local_date")
        .eq("id", revisionId)
        .maybeSingle()
    : null;
  const day: string | undefined =
    revision?.data?.local_date ?? meetingRow.data?.date ?? undefined;
  // V2 · etapa 4: quienes dijeron «puedo» para esta fecha van primero. Solo lo
  // ve quien puede consultar al equipo; si la lectura falla, queda el orden de
  // siempre.
  const canSaid = new Set<string>();
  const [away] = await Promise.all([
    day
      ? access.client
          .from("person_unavailability")
          .select("person_id,starts_on,ends_on")
          .lte("starts_on", day)
          .gte("ends_on", day)
      : { data: [], error: null },
    day
      ? Promise.all(
          view.teams.map(async (t) => {
            const r = await access.client.rpc("team_availability", {
              p_team: t.id,
              p_dates: [day],
            });
            if (!Array.isArray(r.data)) return;
            for (const x of r.data as { person_id: string; answer: string }[])
              if (x.answer === "can") canSaid.add(x.person_id);
          }),
        )
      : null,
  ]);
  if (away.error) throw new Error("No se pudo consultar la disponibilidad.");
  const unavailable = day
    ? unavailableOn(away.data ?? [], day)
    : new Set<string>();
  const rank = (id: string) =>
    unavailable.has(id) ? 2 : canSaid.has(id) ? 0 : 1;
  const byAvailability = <T extends { id: string }>(people: T[]) =>
    [...people].sort((a, b) => rank(a.id) - rank(b.id));
  const personLabel = (p: { id: string; name: string }) =>
    unavailable.has(p.id)
      ? `${p.name} · no disponible ese día`
      : canSaid.has(p.id)
        ? `${p.name} · disponible`
        : p.name;
  let unscopedPeople: { id: string; name: string }[] = [];
  if (blockPeople.some((a) => a.teamId === null)) {
    const people = await access.client
      .from("people")
      .select("id,first_name,last_name")
      .eq("org_id", access.orgId)
      .eq("active", true)
      .order("first_name");
    if (people.error)
      throw new Error("No se pudieron consultar las personas autorizadas.");
    unscopedPeople = (people.data ?? []).map((p) => ({
      id: p.id,
      name: `${p.first_name} ${p.last_name}`,
    }));
  }
  const coverage = coverageProgress(
    view.teams.flatMap((team): MatrixRow[] =>
      team.positions.map((p) => ({
        meetingId: id,
        teamId: team.id,
        teamName: team.name,
        roleId: p.id,
        roleName: p.role,
        priority: p.priority,
        status: p.assignment?.status ?? null,
      })),
    ),
  );
  // Coverage counts required posts only. When there are none but activity
  // leaders still wait for an answer, say it so both read as one picture.
  const pendingLeaders = blockPeople.filter((a) => isWaiting(a.status)).length;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Puestos</h1>
          <p className="muted">{view.title}</p>
        </div>
        <OverflowMenu label="Más opciones de puestos">
          <Link href={`/cronograma/${id}/participantes`}>Participantes</Link>
          <Link href={`/confirmaciones?meeting=${id}`}>Ver respuestas</Link>
        </OverflowMenu>
      </div>
      <MeetingNav id={id} moment="preparar" sub="personas" />
      <section
        className="coverage-summary"
        data-state={coverage.color}
        aria-label="Cobertura de puestos"
      >
        <p>
          <strong>
            {coverage.confirmed} de {coverage.total}
          </strong>{" "}
          puestos requeridos confirmados
        </p>
        <div className="coverage-bar" aria-hidden="true">
          <span style={{ width: `${coverage.percent}%` }} />
        </div>
        <p className="coverage-state">{coverageStateLabel(coverage)}</p>
        {coverage.total === 0 && pendingLeaders > 0 && (
          <p>
            {pendingLeaders === 1
              ? "1 responsable de actividad por confirmar"
              : `${pendingLeaders} responsables de actividades por confirmar`}
            . <Link href="#responsables-actividades">Ver responsables</Link>
          </p>
        )}
      </section>
      <details className="page-help">
        <summary>Cómo se actualizan los puestos y su cobertura</summary>
        <p>
          Los puestos y su cobertura son operativos: se actualizan
          inmediatamente. No modifican las actividades publicadas. Cada
          reemplazo comienza pendiente y conserva el historial anterior.
        </p>
      </details>
      {query.error && (
        <p role="alert" className="error">
          {staffingMessages[query.error] ?? staffingMessages.guardar}
        </p>
      )}
      {query.ok && <p role="status">Cambios guardados.</p>}
      {query.disp === "ok" && <p role="status">Disponibilidad actualizada.</p>}
      {unlinkedAvailability > 0 && !view.closed && (
        <div className="notice" role="status">
          <p>
            Hay {unlinkedAvailability} respuesta
            {unlinkedAvailability === 1 ? "" : "s"} de disponibilidad de este
            día sin cargar en la reunión. Podés seguir trabajando; al publicar
            se te va a advertir.
          </p>
          <form action={retryAvailabilityLink}>
            <input name="meetingId" type="hidden" value={id} />
            <SubmitButton>Reintentar carga</SubmitButton>
          </form>
        </div>
      )}
      {view.closed && (
        <p className="notice">
          <strong>Reunión cerrada · solo lectura.</strong> Se muestran las
          asignaciones finales; ya no admiten cambios.
        </p>
      )}
      {(replacements.length > 0 || !view.closed) && (
        <section className="panel" id="reemplazos">
          <h2>Reemplazos durante la reunión</h2>
          <p>
            Si alguien no puede seguir, el puesto queda sin cubrir hasta que una
            persona concreta acepta. Una propuesta por vez; si la persona no
            tiene cuenta, registrá el reemplazo a mano.
          </p>
          {!replacements.length && <p>Sin pedidos de reemplazo abiertos.</p>}
          <ul className="member-list">
            {replacements.map((r) => (
              <li key={r.id}>
                <h3>
                  {positionLabel.get(r.position_id) ?? "Puesto"} ·{" "}
                  {r.status === "needed"
                    ? "Necesita reemplazo"
                    : r.status === "proposed"
                      ? "Propuesta pendiente"
                      : r.manual
                        ? "Reemplazo registrado a mano"
                        : "Reemplazo aceptado"}
                </h3>
                <p>
                  Persona original:{" "}
                  {staffNames.get(r.original_person_id) ?? "—"}
                  {r.proposed_person_id
                    ? ` · Reemplazo: ${staffNames.get(r.proposed_person_id) ?? "—"}`
                    : ""}
                  {r.reason ? ` · Motivo: ${r.reason}` : ""}
                </p>
                {!view.closed && (
                  <div className="row-actions">
                    {r.status === "needed" && (
                      <>
                        <form action={liveReplacement} className="auth-form">
                          <input name="meetingId" type="hidden" value={id} />
                          <input
                            name="operation"
                            type="hidden"
                            value="propose"
                          />
                          <input name="target" type="hidden" value={r.id} />
                          <label className="field">
                            <span>Proponer a</span>
                            <select name="personId" required defaultValue="">
                              <option value="" disabled>
                                Elegí una persona
                              </option>
                              {(
                                view.teams
                                  .find((t) => t.id === r.team_id)
                                  ?.people.filter(
                                    (x) => x.id !== r.original_person_id,
                                  ) ?? []
                              ).map((x) => (
                                <option key={x.id} value={x.id}>
                                  {x.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <SubmitButton>Proponer</SubmitButton>
                        </form>
                        <form action={liveReplacement} className="auth-form">
                          <input name="meetingId" type="hidden" value={id} />
                          <input
                            name="operation"
                            type="hidden"
                            value="record"
                          />
                          <input name="target" type="hidden" value={r.id} />
                          <label className="field">
                            <span>Registrar a mano (sin cuenta)</span>
                            <select name="personId" required defaultValue="">
                              <option value="" disabled>
                                Elegí una persona
                              </option>
                              {(
                                view.teams
                                  .find((t) => t.id === r.team_id)
                                  ?.people.filter(
                                    (x) => x.id !== r.original_person_id,
                                  ) ?? []
                              ).map((x) => (
                                <option key={x.id} value={x.id}>
                                  {x.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <SubmitButton>Registrar</SubmitButton>
                        </form>
                      </>
                    )}
                    {r.status === "proposed" && (
                      <form action={liveReplacement} className="auth-form">
                        <input name="meetingId" type="hidden" value={id} />
                        <input name="operation" type="hidden" value="cancel" />
                        <input name="target" type="hidden" value={r.id} />
                        <SubmitButton>Cancelar propuesta</SubmitButton>
                      </form>
                    )}
                    <form action={liveReplacement} className="auth-form">
                      <input name="meetingId" type="hidden" value={id} />
                      <input name="operation" type="hidden" value="return" />
                      <input name="target" type="hidden" value={r.id} />
                      <SubmitButton>
                        {r.status === "accepted"
                          ? "La persona original vuelve"
                          : "Ya no necesita reemplazo"}
                      </SubmitButton>
                    </form>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {!view.closed && (
            <details className="fold-form">
              <summary>Pedir reemplazo de un puesto</summary>
              <form action={liveReplacement} className="auth-form">
                <input name="meetingId" type="hidden" value={id} />
                <input name="operation" type="hidden" value="request" />
                <label className="field">
                  <span>Puesto</span>
                  <select name="target" required defaultValue="">
                    <option value="" disabled>
                      Elegí un puesto asignado
                    </option>
                    {view.teams.flatMap((t) =>
                      t.positions
                        .filter(
                          (x) =>
                            x.assignment &&
                            x.assignment.status !== "unavailable",
                        )
                        .map((x) => (
                          <option key={x.id} value={x.assignment!.id}>
                            {t.name} · {x.role} {x.index} ·{" "}
                            {x.assignment!.personName}
                          </option>
                        )),
                    )}
                  </select>
                </label>
                <label className="field">
                  <span>Motivo (opcional)</span>
                  <input name="reason" maxLength={300} />
                </label>
                <SubmitButton>Necesita reemplazo</SubmitButton>
              </form>
            </details>
          )}
        </section>
      )}
      <section className="panel">
        <h2>Solapamientos</h2>
        {view.closed ? (
          <p>
            Solapamientos de las asignaciones finales. La reunión cerrada ya no
            admite cambios.
          </p>
        ) : (
          <p>
            Se compara el borrador de esta reunión con los planes vigentes de
            otras reuniones. Para resolver: reprogramá desde el cronograma,
            reemplazá la persona o registrá una excepción con motivo.
          </p>
        )}
        {!overlaps.length && <p>Sin solapamientos detectados.</p>}
        <ul className="member-list">
          {overlaps.map((c) => (
            <li key={c.fingerprint}>
              <h3>{c.personName}</h3>
              <p>{c.description}</p>
              <p>
                {dateTimeLabel(c.startsAt, "America/Argentina/Buenos_Aires")} —{" "}
                {dateTimeLabel(c.endsAt, "America/Argentina/Buenos_Aires")}
              </p>
              {c.justification ? (
                <p>Excepción registrada: {c.justification}</p>
              ) : c.canExcept && !view.closed ? (
                <details className="fold-form">
                  <summary>Registrar excepción con motivo</summary>
                  <ActionForm action={justifyConflict} className="auth-form">
                    <RequiredLegend />
                    <input name="meetingId" type="hidden" value={id} />
                    <input
                      name="fingerprint"
                      type="hidden"
                      value={c.fingerprint}
                    />
                    <label className="field">
                      <RequiredLabel>Motivo de excepción</RequiredLabel>
                      <textarea
                        name="reason"
                        minLength={10}
                        maxLength={2000}
                        required
                      />
                    </label>
                    <SubmitButton>Registrar excepción</SubmitButton>
                  </ActionForm>
                </details>
              ) : (
                <p className="notice">
                  Requiere revisión por un responsable con acceso a ambas
                  asignaciones.
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section
        className="panel"
        id="responsables-actividades"
        style={{ marginTop: 24 }}
      >
        <h2>Responsables de actividades</h2>
        {view.closed ? (
          <p>
            Responsables finales de cada actividad. La reunión cerrada ya no
            admite reemplazos.
          </p>
        ) : (
          <p>
            Los reemplazos de actividades se guardan en el borrador. La persona
            publicada y su respuesta se conservan hasta que el Coordinador de
            reunión publique los cambios.
          </p>
        )}
        <ul className="member-list">
          {blockPeople.map((a) => (
            <li key={a.id}>
              <h3>
                {a.personName} · {a.roleName}
              </h3>
              <p>{labels[a.status]}</p>
              {a.note && <p className="muted">Nota: {a.note}</p>}
              {!view.closed && (
                <AssignmentNoteForm
                  meetingId={id}
                  assignmentId={a.id}
                  note={a.note}
                  back="puestos"
                />
              )}
              {!view.closed && (
                <details>
                  <summary>Proponer reemplazo en borrador</summary>
                  <ActionForm action={replaceBlockPerson} className="auth-form">
                    <RequiredLegend />
                    <input name="meetingId" type="hidden" value={id} />
                    <input name="assignmentId" type="hidden" value={a.id} />
                    <input name="version" type="hidden" value={view.version} />
                    <label className="field">
                      <RequiredLabel>Nueva persona</RequiredLabel>
                      <select name="personId" defaultValue="" required>
                        <option value="" disabled>
                          Elegir persona
                        </option>
                        {[
                          ...new Map(
                            (a.teamId === null
                              ? unscopedPeople
                              : view.teams
                                  .filter((t) => t.id === a.teamId)
                                  .flatMap((t) => t.people)
                            ).map((p) => [p.id, p]),
                          ).values(),
                        ]
                          .filter((p) => p.id !== a.personId)
                          .sort(
                            (x, y) =>
                              Number(unavailable.has(x.id)) -
                              Number(unavailable.has(y.id)),
                          )
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {personLabel(p)}
                            </option>
                          ))}
                      </select>
                    </label>
                    <Field
                      id={`motivo-${a.id}`}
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
                    <label>
                      <input type="checkbox" name="ack" value="yes" required />{" "}
                      Confirmo el reemplazo en borrador; no transfiere
                      confirmación.
                      <RequiredMark />
                    </label>
                    <SubmitButton>Proponer reemplazo</SubmitButton>
                  </ActionForm>
                </details>
              )}
            </li>
          ))}
        </ul>
      </section>
      {view.teams.map((team) => (
        <section className="panel" key={team.id} style={{ marginTop: 24 }}>
          <h2>{team.name}</h2>
          {(() => {
            const lead = leadByTeam.get(team.id);
            if (!lead) return null;
            return (
              <div aria-label={`Responsable de participación de ${team.name}`}>
                {lead.chosen ? (
                  <p>
                    Responsable de participación:{" "}
                    <strong>{lead.personName ?? "ya elegido"}</strong>
                  </p>
                ) : view.closed ? null : (
                  <p>
                    <span className="pill">Falta elegir responsable</span>{" "}
                    <span className="muted">
                      No impide publicar. Se elige entre quienes dijeron
                      «puedo».
                    </span>
                  </p>
                )}
                {lead.canSet && !view.closed && (
                  <form action={setParticipationLead} className="auth-form">
                    <input type="hidden" name="meetingId" value={id} />
                    <input type="hidden" name="teamId" value={team.id} />
                    <label className="field">
                      Responsable de participación
                      <select
                        name="personId"
                        defaultValue={lead.personId ?? ""}
                      >
                        <option value="">Sin elegir</option>
                        {lead.candidates.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <SubmitButton variant="outline">Guardar</SubmitButton>
                  </form>
                )}
              </div>
            );
          })()}
          {team.configure && !view.closed && (
            <details>
              <summary>Agregar puestos</summary>
              <form action={configurePosition} className="auth-form">
                <RequiredLegend />
                <input type="hidden" name="meetingId" value={id} />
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
          <ul className="position-list">
            {team.positions.map((p) => (
              <li key={p.id}>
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
                  <p className="position-holder">
                    {p.assignment ? p.assignment.personName : "Sin asignar"}
                    <span
                      className="pill"
                      data-state={p.assignment?.status ?? "vacant"}
                    >
                      {p.assignment ? labels[p.assignment.status] : "Vacante"}
                    </span>
                  </p>
                  {p.assignment?.note && (
                    <p className="muted">Nota: {p.assignment.note}</p>
                  )}
                  {p.assignment && !view.closed && (
                    <AssignmentNoteForm
                      meetingId={id}
                      assignmentId={p.assignment.id}
                      note={p.assignment.note}
                      back="puestos"
                    />
                  )}
                  <PositionActions
                    title={`${p.role} #${p.index}`}
                    assignLabel={p.assignment ? "Reemplazar" : "Asignar"}
                    adjust={
                      team.configure && !view.closed ? (
                        <form action={adjustPosition} className="auth-form">
                          <input name="meetingId" type="hidden" value={id} />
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
                        <ActionForm
                          action={staffPosition}
                          className="auth-form"
                        >
                          <RequiredLegend />
                          <input type="hidden" name="meetingId" value={id} />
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
                          <label className="field">
                            <RequiredLabel>Persona del equipo</RequiredLabel>
                            <select name="personId" required defaultValue="">
                              <option value="" disabled>
                                Elegir persona
                              </option>
                              {byAvailability(team.people)
                                .filter(
                                  (pe) => pe.id !== p.assignment?.personId,
                                )
                                .map((pe) => (
                                  <option value={pe.id} key={pe.id}>
                                    {personLabel(pe)}
                                  </option>
                                ))}
                            </select>
                          </label>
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
                          <label className="field">
                            Nota para la persona (opcional)
                            <textarea
                              name="note"
                              rows={2}
                              maxLength={MAX_NOTE}
                              placeholder="Por ejemplo: llegá a las 9:30 para probar la señal"
                            />
                          </label>
                          <label>
                            <input
                              type="checkbox"
                              name="ack"
                              value="yes"
                              required
                            />{" "}
                            Confirmo la asignación en pendiente
                            {p.assignment
                              ? " y el reemplazo de la persona actual"
                              : ""}
                            .
                            <RequiredMark />
                          </label>
                          <SubmitButton>Guardar asignación</SubmitButton>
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
        </section>
      ))}
    </>
  );
}
