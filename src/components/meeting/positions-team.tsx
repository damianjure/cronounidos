import { KeepForm } from "@/components/keep-form";
import { steppedAwayText } from "@/lib/staffing/model";
import { SubmitButton } from "@/components/submit-button";
import { ActionForm } from "@/components/action-form";
import { OverflowMenu } from "@/components/overflow-menu";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { wasAsked } from "@/lib/staffing/asks";
import { meetingDayLabel } from "@/lib/staffing/assign-list";
import type { PositionsBoard } from "@/lib/staffing/board";
import type { TeamCoordination } from "@/lib/staffing/coordination";
import { postLabel, type Post } from "@/lib/staffing/people-places";
import {
  askTeam,
  configurePosition,
  requestPosition,
  setLeadService,
  setParticipationLead,
} from "@/lib/staffing-actions";
import { PlacePill, adjustKey, assignKey } from "./person-sheet";
import { BackField, type Back } from "./personas-back";
import { SheetButton } from "./sheet-host";
import { TalkbackQuestion, talkbackName } from "./talkback";

/** What needs somebody first, then who has to answer, then what is settled. */
const RANK = { vacant: 0, unavailable: 1, pending: 2, unsure: 2, confirmed: 3 };
const rank = (post: Post) =>
  (post.priority === "optional" && !post.assignment ? 10 : 0) +
  RANK[post.assignment?.status ?? "vacant"];

/**
 * One team of the list: the folded row is its coverage (`head`); opening it
 * shows its posts as rows, what is missing first, and at the end the rare
 * things: who leads and adding posts.
 */
export function PositionsTeam({
  id,
  board,
  teamId,
  back,
  asking,
  open,
  head,
  content,
  coordination,
}: {
  id: string;
  board: PositionsBoard;
  teamId: string;
  back?: Back;
  /** How each pending post stands with «Preguntar». */
  asking?: Map<string, string>;
  open?: boolean;
  head: React.ReactNode;
  /** «Con canciones · Material pendiente», for whoever may see it. */
  content?: string | null;
  /** Set for whoever coordinates this team from outside (see loadCoordination). */
  coordination?: TeamCoordination;
}) {
  const { view, leadByTeam, nobodyAsked, day, talkback } = board;
  const team = view.teams.find((t) => t.id === teamId);
  if (!team) return null;
  const lead = leadByTeam.get(team.id);
  const posts = [...team.positions].sort((a, b) => rank(a) - rank(b));
  const own = team.positions.length ? board.ownService(team.id) : undefined;
  const leadText = (
    <span className="place-text">
      <strong>Quién lidera hoy</strong>
      <small>
        {lead?.chosen ? (lead.personName ?? "Ya elegido") : "Falta elegir"}
      </small>
    </span>
  );
  const vacancies = team.positions.filter(
    (p) => p.priority !== "optional" && !p.assignment,
  ).length;
  const requested = [
    ...team.positions.reduce(
      (acc, p) => acc.set(p.role, (acc.get(p.role) ?? 0) + 1),
      new Map<string, number>(),
    ),
  ];
  const asked = !nobodyAsked(team.id);
  // «Preguntar» from the meeting reaches the people directly, not through the
  // team's own question: the card must not say that nobody was asked.
  const peopleAsked = team.positions.some(
    (p) => p.assignment && wasAsked(asking?.get(p.assignment.id)),
  );
  const request = `${
    asked ? "¿Podés completar los puestos?" : "¿Podés preguntar quién puede?"
  } En ${team.name} ${vacancies === 1 ? "falta 1 puesto" : `faltan ${vacancies} puestos`}${
    day ? ` para el ${meetingDayLabel(day)}` : ""
  }.`;
  return (
    <details
      className="fold-row team-fold"
      id={`equipo-${team.id}`}
      open={open}
    >
      <summary>{head}</summary>
      <div className="fold-body">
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
                      : peopleAsked
                        ? "Ya se le preguntó a su gente"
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
        {own && !view.closed && (
          <LeadService
            meetingId={id}
            teamId={team.id}
            teamName={team.name}
            serves={own.serves}
            back={back}
          />
        )}
        {content && <p className="muted">{content}</p>}
        {!team.positions.length && (
          <p className="muted">Sin puestos definidos.</p>
        )}
        {talkback?.chosen && talkback.soundTeamId === team.id && (
          <p className="muted">Talkback: {talkbackName(talkback.chosen)}</p>
        )}
        <ul className="place-rows">
          {posts.map((p) => (
            // Mi equipo » Puestos links here with #puesto-<id>.
            <li key={p.id} id={`puesto-${p.id}`}>
              <PostRow
                post={p}
                label={postLabel(team, p)}
                asking={asking}
                canAssign={!view.closed && team.canAssign !== false}
                canAdjust={!view.closed && team.configure}
                talkback={
                  talkback?.teamId === team.id &&
                  !!p.assignment &&
                  p.assignment.personId === talkback.chosen?.id
                }
              />
            </li>
          ))}
        </ul>
        {lead && (lead.chosen || !view.closed) && (
          <div
            role="group"
            aria-label={`Quién lidera hoy en ${team.name}`}
            className="team-lead"
          >
            {!lead.canSet || view.closed ? (
              <p>{leadText}</p>
            ) : (
              <details>
                <summary>{leadText}</summary>
                {lead.candidates.length === 0 ? (
                  <p className="muted">Nadie dijo «puedo» todavía.</p>
                ) : (
                  <ul className="team-lead-list">
                    {lead.candidates.map((c) => (
                      <li key={c.id}>
                        <KeepForm action={setParticipationLead}>
                          <input type="hidden" name="meetingId" value={id} />
                          <BackField back={back} />
                          <input type="hidden" name="teamId" value={team.id} />
                          <input type="hidden" name="personId" value={c.id} />
                          <SubmitButton
                            variant={
                              c.id === lead.personId ? "default" : "outline"
                            }
                          >
                            {c.name}
                          </SubmitButton>
                        </KeepForm>
                      </li>
                    ))}
                  </ul>
                )}
              </details>
            )}
          </div>
        )}
        {talkback?.teamId === team.id && team.positions.length > 0 && (
          <TalkbackQuestion meetingId={id} talkback={talkback} back={back} />
        )}
        {team.configure && !view.closed && coordination?.responsible && (
          <div
            role="group"
            aria-label={`Pedir puestos a ${team.name}`}
            className="request-posts"
          >
            <h3>Pedir a {team.name}</h3>
            {team.roles.length > 0 ? (
              <ul className="request-posts-list">
                {team.roles.map((r) => (
                  <li key={r.id}>
                    <KeepForm action={requestPosition}>
                      <input type="hidden" name="meetingId" value={id} />
                      <BackField back={back} />
                      <input
                        type="hidden"
                        name="version"
                        value={view.version}
                      />
                      <input type="hidden" name="teamId" value={team.id} />
                      <input type="hidden" name="roleId" value={r.id} />
                      <SubmitButton variant="outline">
                        Pedir {r.name}
                      </SubmitButton>
                    </KeepForm>
                  </li>
                ))}
              </ul>
            ) : null}
            {requested.length > 0 && (
              <p className="muted">
                Ya pedidos:{" "}
                {requested.map(([name, n]) => `${name} (${n})`).join(", ")}
              </p>
            )}
            <p className="muted">
              ¿Falta uno? Pedíselo a {coordination.responsible}.
            </p>
          </div>
        )}
        {team.configure && !view.closed && (
          <details>
            <summary>
              {coordination?.responsible
                ? "Agregar puestos (excepción)"
                : "Agregar puestos"}
            </summary>
            <KeepForm action={configurePosition} className="auth-form">
              <RequiredLegend />
              <input type="hidden" name="meetingId" value={id} />
              <BackField back={back} />
              <input type="hidden" name="version" value={view.version} />
              <input type="hidden" name="teamId" value={team.id} />
              <label className="field">
                <RequiredLabel>Puesto</RequiredLabel>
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
            </KeepForm>
          </details>
        )}
      </div>
    </details>
  );
}

/** Asked once per meeting to the team's Responsable; the answer can change. */
function LeadService({
  meetingId,
  teamId,
  teamName,
  serves,
  back,
}: {
  meetingId: string;
  teamId: string;
  teamName: string;
  serves: boolean | null;
  back?: Back;
}) {
  const form = (value: "si" | "no", button: React.ReactNode) => (
    <KeepForm action={setLeadService}>
      <input type="hidden" name="meetingId" value={meetingId} />
      <BackField back={back} />
      <input type="hidden" name="teamId" value={teamId} />
      <input type="hidden" name="serves" value={value} />
      {button}
    </KeepForm>
  );
  return (
    <div
      role="group"
      aria-label={`Tu lugar en ${teamName}`}
      className="lead-service"
    >
      {serves === null ? (
        <>
          <p>
            <strong>¿Vos también vas a servir?</strong>
            <small>Es solo para esta reunión.</small>
          </p>
          {form("si", <SubmitButton variant="outline">Sí</SubmitButton>)}
          {form("no", <SubmitButton variant="outline">No</SubmitButton>)}
        </>
      ) : (
        <>
          <p>{serves ? "Vas a servir" : "No vas a servir, solo organizás"}</p>
          {form(
            serves ? "no" : "si",
            <SubmitButton variant="text">Cambiar</SubmitButton>,
          )}
        </>
      )}
    </div>
  );
}

const PRIORITY = { critical: "Crítico", required: null, optional: "Opcional" };

function PostRow({
  post,
  label,
  asking,
  canAssign,
  canAdjust,
  talkback = false,
}: {
  post: Post;
  label: string;
  asking?: Map<string, string>;
  canAssign: boolean;
  canAdjust: boolean;
  /** Their holder also does Talkback that day. */
  talkback?: boolean;
}) {
  const { assignment } = post;
  const refused = assignment?.status === "unavailable";
  const text = (
    <span className="place-text">
      <strong>{label}</strong>
      <small>
        {[
          !assignment
            ? "Sin asignar"
            : refused
              ? steppedAwayText(assignment.personName, assignment.leftTeam)
              : assignment.personName,
          talkback && "Talkback",
          PRIORITY[post.priority],
        ]
          .filter(Boolean)
          .join(" · ")}
      </small>
    </span>
  );
  return (
    <>
      {assignment ? (
        <SheetButton
          to={`persona:${assignment.personId}`}
          className="place-open"
        >
          {text}
          {!refused && (
            <PlacePill
              status={assignment.status}
              ask={asking?.get(assignment.id)}
            />
          )}
        </SheetButton>
      ) : (
        text
      )}
      {canAssign && (!assignment || refused) && (
        <SheetButton to={assignKey(post)} className="button button-outline">
          {assignment ? "Reemplazar" : "Asignar"}
        </SheetButton>
      )}
      {!assignment && (canAdjust || post.history.length > 0) && (
        <OverflowMenu label={`Más acciones de ${label}`} bare>
          {canAdjust && (
            <SheetButton to={adjustKey(post)}>Ajustar puesto</SheetButton>
          )}
          {post.history.length > 0 && (
            <SheetButton to={`historial:${post.id}`}>
              Historial de personas
            </SheetButton>
          )}
        </OverflowMenu>
      )}
    </>
  );
}
