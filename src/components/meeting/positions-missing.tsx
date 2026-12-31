import { steppedAwayText } from "@/lib/staffing/model";
import Link from "next/link";
import { markTeamReady } from "@/app/(interno)/mi-area/equipo/actions";
import { tasksBlock } from "@/app/(interno)/mi-area/equipo/ready-warning";
import { PositionActions } from "@/components/editor/position-actions";
import { UseFormation } from "@/components/formations/use-formation";
import { StatusPill } from "@/components/status-pill";
import { ByWidth, WideWrap } from "@/components/team/by-width";
import {
  TeamBand,
  TeamPosts,
  type DeskPostRow,
} from "@/components/team/team-desk";
import { SubmitButton } from "@/components/submit-button";
import { shortDayLabelYear } from "@/lib/home-emphasis";
import { argentinaDate } from "@/lib/schedule-list";
import { meetingDayLabel } from "@/lib/staffing/assign-list";
import { loadPositionsBoard, type ApprovedAccess } from "@/lib/staffing/board";
import { loadCoordination } from "@/lib/staffing/coordination";
import { canUseFormation, loadTeamFormations } from "@/lib/formations";
import { overlapNotice } from "@/lib/staffing/personas-messages";
import { teamBoard } from "@/lib/staffing/team-positions";
import { loadMissingTasks, loadTeamReady } from "@/lib/team-ready";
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
  teamName = "",
  member = false,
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
  /** The team's name as the programme writes it. */
  teamName?: string;
  /** Whether the reader belongs to the team. */
  member?: boolean;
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
  // Replaced in the draft: the published version still names who cannot.
  const proposed = (board?.blockPeople ?? []).filter(
    (a) => a.teamId === teamId && !!a.replaces?.length,
  );
  const covered =
    !!card &&
    dropped.length === 0 &&
    proposed.length === 0 &&
    card.coverage.total > 0 &&
    card.coverage.confirmed === card.coverage.total;
  const readyState =
    covered && responsible
      ? (await loadTeamReady(access, meeting.id))?.find(
          (t) => t.teamId === teamId,
        )?.state
      : undefined;
  // Necesaria tasks keep blocking (09/12/2026); the action checks it again.
  const missingTasks =
    readyState && readyState !== "ready"
      ? ((await loadMissingTasks(access, meeting.id, teamId)).missing ?? 0)
      : 0;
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
  // One element per post, whichever layout draws it.
  const actions = new Map<string, React.ReactNode>();
  const action = (p: Post) => {
    if (!actions.has(p.id)) actions.set(p.id, assignment(p));
    return actions.get(p.id);
  };
  const assignment = (p: Post) =>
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
        card.coverage.color === "yellow" &&
          card.coverage.criticalMissing &&
          "falta confirmar un puesto crítico",
        droppedCount,
      ]
        .filter(Boolean)
        .join(" · ")
    : droppedCount || "";
  // Red is for what is broken: somebody cannot, or a function nobody covers.
  // Answers that have not arrived yet are not a problem.
  const problem =
    dropped.length > 0 ||
    !!card?.unresolved.some((p) => p.assignment || p.priority !== "optional");
  const activity = (id: string) =>
    `/cronograma/${meeting.id}/personas?actividad=${id}#respuestas`;
  const row = (p: Post, state: DeskPostRow["state"]): DeskPostRow => ({
    key: p.id,
    anchor: `puesto-${p.id}`,
    person: p.assignment?.personName ?? null,
    role: name(p),
    state,
    action: state === "ok" ? undefined : action(p),
  });
  const deskRows: DeskPostRow[] = [
    ...(card?.confirmed ?? []).map((p) => row(p, "ok")),
    ...(card?.waiting ?? []).map((p) => ({
      ...row(p, p.assignment?.status === "unsure" ? "unsure" : "wait"),
      tour: "waiting-posts",
    })),
    ...(card?.unresolved ?? []).map((p) => ({
      ...row(
        p,
        p.assignment ? "bad" : p.priority === "optional" ? "optional" : "empty",
      ),
      detail: p.assignment?.leftTeam
        ? steppedAwayText(p.assignment.personName, p.assignment.leftTeam)
        : undefined,
      tour: "open-posts",
    })),
    ...dropped.map((a) => ({
      key: a.id,
      person: a.personName,
      role: a.roleName,
      state: "bad" as const,
      detail: a.leftTeam
        ? steppedAwayText(a.personName, a.leftTeam)
        : undefined,
      action: board?.view.closed ? undefined : (
        <Link className="button button-outline" href={activity(a.id)}>
          Reemplazar
        </Link>
      ),
    })),
    ...proposed.map((a) => ({
      key: a.id,
      person: a.personName,
      role: a.roleName,
      state: "new" as const,
      detail: `Reemplaza a ${a.replaces?.map((old) => old.personName).join(", ")} · falta que Coordinación publique`,
      action: (
        <Link className="button button-outline" href={activity(a.id)}>
          Ver
        </Link>
      ),
    })),
  ];
  const formation = useFormation && card && (
    <UseFormation
      teamId={teamId}
      meeting={meeting}
      formations={formations}
      freeRoles={card.unresolved.map((p) => p.role)}
    />
  );
  const ready =
    covered &&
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
      <form action={markTeamReady} className="team-ready-form stack-compact">
        <input type="hidden" name="team" value={teamId} />
        <input type="hidden" name="meeting" value={meeting.id} />
        <input type="hidden" name="back" value="equipo" />
        <SubmitButton
          pendingText="Marcando…"
          disabled={missingTasks > 0}
          aria-describedby={missingTasks > 0 ? "team-blocked" : undefined}
        >
          Marcar equipo listo
        </SubmitButton>
        {missingTasks > 0 && (
          <p className="muted" id="team-blocked">
            {tasksBlock(missingTasks)}
          </p>
        )}
      </form>
    ));
  const { confirmed = 0, total = 0 } = card?.coverage ?? {};
  const waiting = card?.waiting.length ?? 0;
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
      <section
        className="panel ink-card team-meeting"
        aria-labelledby="team-meeting"
      >
        <div className="team-meeting-head phone-only">
          <h2 id="team-meeting">{meeting.title}</h2>
          <p className="muted">
            {shortDayLabelYear(
              meeting.date,
              argentinaDate(new Date()).slice(0, 4),
            )}
            {board?.startTime && ` · ${board.startTime}`}
          </p>
        </div>
        {card && (
          <>
            <p className="team-progress-line phone-only">
              {total ? (
                <strong>
                  {confirmed} de {total}{" "}
                  {confirmed === 1 || total === 1 ? "confirmó" : "confirmaron"}
                </strong>
              ) : (
                <span className="muted">Sin puestos requeridos</span>
              )}
              {waiting > 0 && (
                <span className="muted">
                  {waiting === 1
                    ? "Falta 1 respuesta"
                    : `Faltan ${waiting} respuestas`}
                </span>
              )}
            </p>
            {total > 0 && (
              <div
                className="home-progress team-progress phone-only"
                role="progressbar"
                aria-label="Puestos confirmados"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={confirmed}
              >
                <span style={{ width: `${(confirmed / total) * 100}%` }} />
              </div>
            )}
          </>
        )}
        {board && !card && (
          <p className="muted">Sin puestos en esta reunión.</p>
        )}
        {counts && (
          <p
            className={problem ? "st st-wrap" : "muted"}
            data-tone={problem ? "bad" : undefined}
          >
            {counts}
          </p>
        )}
        {failed && (
          <p className="notice error" role="alert">
            No se pudieron cargar los puestos. Reintentá.
          </p>
        )}
        {picker && (
          <details className="team-change">
            <summary className="button button-outline">Cambiar</summary>
            {picker}
          </details>
        )}
        <TeamBand
          meeting={meeting.id}
          team={teamName}
          member={member}
          confirmed={card ? confirmed : null}
          total={total}
        />
      </section>
      <WideWrap className="team-desk-posts">
        <ByWidth
          wide={
            <>
              {card && (
                <>
                  <h2 className="section-heading">Puestos</h2>
                  {deskRows.length ? (
                    <TeamPosts rows={deskRows} />
                  ) : (
                    <p className="muted">Sin puestos en esta reunión.</p>
                  )}
                  {formation}
                  {ready}
                </>
              )}
            </>
          }
          phone={
            <>
              {(!!card?.unresolved.length ||
                dropped.length > 0 ||
                proposed.length > 0) && (
                <>
                  <h2 className="section-heading">Por resolver</h2>
                  <section className="panel" data-tour="open-posts">
                    <ul className="member-list team-posts">
                      {card?.unresolved.map((p) => (
                        <li key={p.id} id={`puesto-${p.id}`}>
                          <span>
                            <strong>{name(p)}</strong>
                            <small>
                              {p.assignment
                                ? steppedAwayText(
                                    p.assignment.personName,
                                    p.assignment.leftTeam,
                                  )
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
                            <small>
                              {steppedAwayText(a.personName, a.leftTeam)}
                            </small>
                          </span>
                          {!board?.view.closed && (
                            <Link
                              className="button button-outline"
                              href={`/cronograma/${meeting.id}/personas?actividad=${a.id}#respuestas`}
                            >
                              Reemplazar
                            </Link>
                          )}
                        </li>
                      ))}
                      {proposed.map((a) => (
                        <li key={a.id}>
                          <span>
                            <strong>{a.roleName}</strong>
                            <small>
                              {a.personName} reemplaza a{" "}
                              {a.replaces
                                ?.map((old) => old.personName)
                                .join(", ")}{" "}
                              · falta que Coordinación publique
                            </small>
                          </span>
                          <Link
                            className="button button-outline"
                            href={`/cronograma/${meeting.id}/personas?actividad=${a.id}#respuestas`}
                          >
                            Ver
                          </Link>
                        </li>
                      ))}
                    </ul>
                    {formation}
                  </section>
                </>
              )}
              {!!card?.waiting.length && (
                <>
                  <h2 className="section-heading">
                    Falta responder<span className="muted"> · {waiting}</span>
                  </h2>
                  <section className="panel" data-tour="waiting-posts">
                    <ul className="member-list team-posts">
                      {card.waiting.map((p) => (
                        <li key={p.id} id={`puesto-${p.id}`}>
                          <span>
                            <strong>{name(p)}</strong>
                            <small>{p.assignment?.personName}</small>
                            {/* The section already says «not answered»: the pill is
                        only for who did answer that they do not know yet. */}
                            {p.assignment?.status === "unsure" && (
                              <StatusPill tone="warn" icon="clock">
                                Dijo «Aún no lo sé»
                              </StatusPill>
                            )}
                          </span>
                          {action(p)}
                        </li>
                      ))}
                    </ul>
                  </section>
                </>
              )}
              {ready}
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
          }
        />
      </WideWrap>
    </>
  );
}
