import Link from "next/link";
import { markTeamReady } from "@/app/(interno)/mi-area/equipo/actions";
import { PositionActions } from "@/components/editor/position-actions";
import { UseFormation } from "@/components/formations/use-formation";
import { StatusPill } from "@/components/status-pill";
import { SubmitButton } from "@/components/submit-button";
import { dateLabel } from "@/lib/date-label";
import { meetingDayLabel } from "@/lib/staffing/assign-list";
import { loadPositionsBoard, type ApprovedAccess } from "@/lib/staffing/board";
import { loadCoordination } from "@/lib/staffing/coordination";
import { coverageStateLabel } from "@/lib/staffing/coverage";
import { canUseFormation, loadTeamFormations } from "@/lib/formations";
import { overlapNotice } from "@/lib/staffing/personas-messages";
import { teamBoard } from "@/lib/staffing/team-positions";
import { loadTeamReady } from "@/lib/team-ready";
import { PositionAssign } from "./positions-assign";

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * The top of «Equipo»: the meeting, how many are confirmed and what is missing,
 * with assignment on the spot. Whoever cannot staff it only sees the meeting.
 */
export async function PositionsMissing({
  access,
  meeting,
  teamId,
  responsible,
  picker,
  assigned,
  busyPerson,
}: {
  access: ApprovedAccess;
  meeting: { id: string; title: string; date: string; status: string };
  teamId: string;
  /** Only the Responsable marks the team ready. */
  responsible: boolean;
  /** The team and meeting selects, behind «Cambiar». */
  picker: React.ReactNode;
  /** The post just assigned from this screen. */
  assigned?: string;
  /** Person just assigned who is also in another meeting at that time. */
  busyPerson?: string;
}) {
  let board: Awaited<ReturnType<typeof loadPositionsBoard>> = null;
  let failed = false;
  try {
    board = await loadPositionsBoard(access, meeting.id, meeting.date);
  } catch {
    failed = true;
  }
  const card = board ? teamBoard(board.view, teamId) : null;
  const coordination =
    board && card
      ? (await loadCoordination(access, board.view)).get(teamId)
      : undefined;
  // Parts of the programme whose person of this team said they cannot.
  const dropped = (board?.blockPeople ?? []).filter(
    (a) => a.teamId === teamId && a.status === "unavailable",
  );
  const covered =
    !!card &&
    dropped.length === 0 &&
    card.coverage.total > 0 &&
    card.coverage.confirmed === card.coverage.total;
  const readyState =
    covered && responsible
      ? (await loadTeamReady(access, meeting.id))?.find(
          (t) => t.teamId === teamId,
        )?.state
      : undefined;
  // «Usar una formación»: only read when the button could show.
  const formations =
    responsible && card && !card.closed && card.unresolved.length > 0
      ? ((await loadTeamFormations(access, teamId))?.formations ?? [])
      : [];
  const useFormation =
    !!card &&
    canUseFormation({
      responsible,
      formations,
      uncovered: card.unresolved.length,
      closed: card.closed,
    });
  const busy =
    busyPerson && board ? overlapNotice(board.overlaps, busyPerson) : null;
  const just = card?.team.positions.find((p) => p.id === assigned);
  type Post = NonNullable<typeof card>["unresolved"][number];
  const name = (p: Post) =>
    `${p.role}${p.index > 1 ? ` ${p.index}` : ""}${p.priority === "optional" ? " (opcional)" : ""}`;
  const action = (p: Post) =>
    !card || card.closed || !board || card.team.canAssign === false ? null : (
      <PositionActions
        title={`${p.role} ${p.index}`}
        assignLabel={p.assignment ? "Reemplazar" : "Asignar"}
        assignSubtitle={
          board.day
            ? `${card.team.name} · ${meetingDayLabel(board.day)}`
            : card.team.name
        }
        assign={
          <PositionAssign
            id={meeting.id}
            board={board}
            team={card.team}
            position={p}
            back="equipo"
            backTeam={teamId}
            published={meeting.status === "published"}
            coordination={coordination}
          />
        }
      />
    );
  const droppedCount =
    dropped.length &&
    `${plural(dropped.length, "parte", "partes")} del programa por resolver`;
  const counts = card
    ? [
        card.unresolved.length &&
          `${plural(card.unresolved.length, "puesto", "puestos")} por resolver`,
        card.waiting.length &&
          (card.unresolved.length
            ? `${card.waiting.length} sin respuesta`
            : plural(
                card.waiting.length,
                "espera respuesta",
                "esperan respuesta",
              )),
        card.coverage.color === "yellow" &&
          card.coverage.criticalMissing &&
          "falta confirmar un puesto crítico",
        droppedCount,
      ]
        .filter(Boolean)
        .join(" · ")
    : droppedCount || "";
  return (
    <>
      {busy && (
        <p role="status" className="notice">
          {busy}
        </p>
      )}
      {just?.assignment && (
        <p role="status" className="notice">
          <strong>
            {just.assignment.personName} quedó en {name(just)}.
          </strong>{" "}
          {just.assignment.status === "confirmed"
            ? "Queda confirmado."
            : "Falta que confirme."}
        </p>
      )}
      <section className="panel team-meeting" aria-labelledby="team-meeting">
        <h2 id="team-meeting">{meeting.title}</h2>
        <p className="muted">
          {dateLabel(meeting.date)}
          {board?.startTime && ` · ${board.startTime}`}
        </p>
        {card && (
          <>
            <p className="coverage-badge" data-coverage={card.coverage.color}>
              {card.coverage.total
                ? `${card.coverage.confirmed} de ${card.coverage.total} confirmados`
                : "Sin puestos requeridos"}
              <span className="sr-only">
                {" "}
                · {coverageStateLabel(card.coverage)}
              </span>
            </p>
          </>
        )}
        {board && !card && (
          <p className="muted">Sin puestos en esta reunión.</p>
        )}
        {counts && <p className="muted">{counts}</p>}
        {failed && (
          <p className="notice error" role="alert">
            No pudimos cargar los puestos. Probá de nuevo en un rato.
          </p>
        )}
        {picker && (
          <details className="team-change">
            <summary>Cambiar</summary>
            {picker}
          </details>
        )}
      </section>
      {(!!card?.unresolved.length || dropped.length > 0) && (
        <>
          <h2 className="section-heading">Por resolver</h2>
          <section className="panel">
            <ul className="member-list team-posts">
              {card?.unresolved.map((p) => (
                <li key={p.id} id={`puesto-${p.id}`}>
                  <span>
                    <strong>{name(p)}</strong>
                    <small>
                      {p.assignment
                        ? `${p.assignment.personName} no puede`
                        : "Sin asignar"}
                    </small>
                  </span>
                  {action(p)}
                </li>
              ))}
              {dropped.map((a) => (
                <li key={a.id}>
                  <span>
                    <strong>{a.roleName}</strong>
                    <small>{a.personName} no puede</small>
                  </span>
                  {!board?.view.closed && (
                    <Link
                      className="button button-outline"
                      href={`/cronograma/${meeting.id}/personas#responsables-actividades`}
                    >
                      Reemplazar
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            {useFormation && card && (
              <UseFormation
                teamId={teamId}
                meeting={meeting}
                formations={formations}
                freeRoles={card.unresolved.map((p) => p.role)}
              />
            )}
          </section>
        </>
      )}
      {!!card?.waiting.length && (
        <>
          <h2 className="section-heading">Esperando respuesta</h2>
          <section className="panel">
            <ul className="member-list team-posts">
              {card.waiting.map((p) => (
                <li key={p.id} id={`puesto-${p.id}`}>
                  <span>
                    <strong>{name(p)}</strong>
                    <small>{p.assignment?.personName}</small>
                  </span>
                  <span className="team-post-waiting">
                    <StatusPill tone="neutral" icon="clock">
                      {p.assignment?.status === "unsure"
                        ? "Aún no sabe"
                        : "Por confirmar"}
                    </StatusPill>
                    {action(p)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      {covered &&
        responsible &&
        !card.closed &&
        readyState !== undefined &&
        (readyState === "ready" ? (
          <p className="team-ready-form">
            <StatusPill tone="ok" icon="check">
              Equipo listo
            </StatusPill>
          </p>
        ) : (
          <form action={markTeamReady} className="team-ready-form">
            <input type="hidden" name="team" value={teamId} />
            <input type="hidden" name="meeting" value={meeting.id} />
            <input type="hidden" name="back" value="equipo" />
            <SubmitButton pendingText="Marcando…">
              Marcar equipo listo
            </SubmitButton>
          </form>
        ))}
      {!!card?.confirmed.length && (
        <details className="panel team-confirmed">
          <summary>
            <strong>Confirmados</strong>{" "}
            <span className="muted">
              {plural(card.confirmed.length, "persona", "personas")}
            </span>
          </summary>
          <ul className="member-list team-posts">
            {card.confirmed.map((p) => (
              <li key={p.id} id={`puesto-${p.id}`}>
                <span>
                  <strong>{name(p)}</strong>
                  <small>{p.assignment?.personName}</small>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
