import { KeepForm } from "@/components/keep-form";
import { removeFromTeamNote } from "@/lib/remove-from-team";
import { Fragment } from "react";
import { MemberSearch } from "@/components/area/member-search";
import { loadTeamRequestInbox } from "@/lib/team-request-inbox";
import { TeamRequestInbox } from "@/components/team-request-inbox";
import { loadTeamPersonRequests } from "@/lib/team-person-requests";
import { PersonRequestInbox } from "@/components/personas/person-request-inbox";
import { CrossTeamRequest } from "@/components/cross-team-request";
import { notFound } from "next/navigation";
import { ByWidth } from "@/components/team/by-width";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { loadNavContext } from "@/lib/nav-context";
import { areaTeamSchema, manageableTeamsSchema } from "@/lib/area-prep";
import {
  facultiesFor,
  facultyEventLine,
  facultyHelp,
  facultyHistorySchema,
} from "@/lib/member-faculties";
import { levelLabel } from "@/lib/area-roles";
import { loadFormationCandidates, loadTeamFormations } from "@/lib/formations";
import { loadTeamReadyMeetings } from "@/lib/team-ready";
import { TeamFormations } from "@/components/team/team-formations";
import { TeamAvailability } from "@/components/team/team-availability";
import { MeetingBaseForm } from "@/components/catalog/meeting-base-form";
import { REPEATED_BASE_MESSAGE } from "@/lib/repeated-meeting-base";
import { formationErrors } from "@/lib/formation-messages";
import { WEEKDAYS } from "@/lib/meeting-base-input";
import { TeamReadyList } from "@/components/team/team-ready";
import { TASKS_BLOCKED } from "./ready-warning";
import { SideForm } from "@/components/side-form";
import { SubmitButton } from "@/components/submit-button";
import { DayPicker } from "@/components/availability/day-picker";
import { ConfirmForm } from "@/components/confirm-form";
import { PersonSheetRows } from "@/components/directory/person-sheet-rows";
import { NewTeamSheet } from "@/components/directory/new-team-sheet";
import { AddPersonSheet } from "@/components/team/add-person-sheet";
import {
  PersonLink,
  type PersonLinkTarget,
} from "@/components/invitaciones/person-link";
import { InvitePersonForm } from "@/components/team/invite-person-form";
import { TeamFunctionsForm } from "@/components/directory/team-functions-form";
import { addableTeams, inviteManyTeams } from "@/lib/add-person";
import { personLabel } from "@/lib/people-label";
import {
  InvitationList,
  type InvitationRow,
  type LinkRow,
  type RosterPerson,
} from "@/components/team-invitations";
import { requestAvailability } from "@/app/(interno)/disponibilidad/actions";
import { firstAskableDay, upcomingSundays } from "@/lib/availability/dates";
import {
  emailInvitationState,
  memberLinkState,
  offerStatusesById,
} from "@/lib/invitations";
import {
  authorizeProgramTeam,
  removeAreaMember,
  saveTeamMeetingBase,
  setTeamMeetingBaseArchived,
  saveMemberFaculties,
  setTeamResponsible,
} from "../actions";
import { removeUnlinkedMember } from "./actions";
import { permissionAsker, permissionRpc } from "@/lib/permission-rpc";
import { readAll } from "@/lib/read-all";

const messages: Record<string, string> = {
  equipo: "Equipo actualizado.",
  habitual: "Reunión habitual guardada.",
  quitada: "Persona quitada del equipo.",
  facultades: "Facultades guardadas.",
  "sin-cambios": "No cambiaste ninguna facultad.",
  "equipo-creado": "Equipo creado.",
  responsable: "Propuesta enviada. Falta que la persona acepte.",
  "propuesta-retirada": "Propuesta retirada. El equipo sigue como estaba.",
  "sin-responsable":
    "Ya no es Responsable. Sigue en el equipo como Integrante.",
  autorizado: "Autorización de Coordinación actualizada.",
  formacion: "Formación guardada.",
  "formacion-quitada": "Formación quitada.",
  listo: "Listo. Al Coordinador le llegó el aviso.",
  consultada: "Consulta enviada. La respuesta aparece en Disponibilidad.",
  "ya-consultada": "Ya tenía esa consulta.",
};

const consultErrors: Record<string, string> = {
  "consulta-fechas": "Elegí una fecha que no haya pasado.",
  "consulta-permiso": "No tenés permiso para consultar a este equipo.",
  "consulta-asignada":
    "Esa persona ya está asignada en esa fecha: no hace falta consultar.",
  "consulta-nadie": "Ya tiene puesto. No hace falta preguntarle.",
  "consulta-guardar": "No se pudo consultar. Reintentá.",
};

export const metadata = { title: "Detalle del equipo" };

/** Plan 6.1: Personas (lo de siempre), Formaciones y Disponibilidad. */
type TeamTab = "personas" | "formaciones" | "disponibilidad";

/** On a computer the way back, the title and the tabs share the top row. */
function DeskTeamHeading({
  back,
  title,
  children,
}: {
  back?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="page-heading team-page-heading" data-desk-heading>
      {back && (
        <Link className="icon-button" href={back} aria-label="Volver a Equipo">
          <ChevronLeft size={18} aria-hidden="true" />
        </Link>
      )}
      <h1>{title}</h1>
      {children}
    </div>
  );
}

/** U3 · Responsable «Equipo»: people with an account, Integrante. */
export default async function AreaTeam({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const params = await searchParams;
  const [ctx, manageable] = await Promise.all([
    loadNavContext(a.client, a.orgId, a.user.id, permissionAsker(a.client)),
    a.client.rpc("list_manageable_teams", { p_org: a.orgId }),
  ]);
  // The database says which teams this person manages (Responsable, Admin, or
  // Programa for the teams it runs).
  const listed = manageableTeamsSchema.safeParse(manageable.data);
  const managed = listed.success ? listed.data : [];
  const canCreateTeams =
    Boolean(ctx?.admin) || ctx?.programLevel === "responsible";
  // Asking for availability comes back with only «equipo»: follow it when it is
  // a managed team.
  const shown = params.tab === "disponibilidad" ? params.equipo : undefined;
  const area = params.area
    ? managed.find((x) => x.teamId === params.area)
    : (managed.find((x) => x.teamId === shown) ?? managed[0]);
  // Plan 6.1: «Equipo» tiene tres pestañas; la disponibilidad del equipo llegó
  // acá desde /disponibilidad/equipo, que ahora redirige.
  const tab: TeamTab =
    params.tab === "formaciones"
      ? "formaciones"
      : params.tab === "disponibilidad"
        ? "disponibilidad"
        : "personas";
  // Las formaciones son del Responsable. `canKeep` falso no es un error: quien
  // solo administra el equipo las ve vacías y no puede guardarlas.
  const formationsRead = area ? await loadTeamFormations(a, area.teamId) : null;
  const isResponsible = Boolean(formationsRead?.canKeep);
  const formations = formationsRead?.formations ?? [];
  const teamLabel = (x: { name: string; areaKey: string | null }) =>
    x.areaKey === "program" ? "Coordinación" : x.name;
  const tabBar = (
    <nav className="section-tabs" aria-label="Secciones del equipo">
      <Link
        href={`/mi-area/equipo?area=${area?.teamId ?? ""}&tab=personas`}
        aria-current={tab === "personas" ? "page" : undefined}
      >
        Personas
      </Link>
      <Link
        href={`/mi-area/equipo?area=${area?.teamId ?? ""}&tab=formaciones`}
        aria-current={tab === "formaciones" ? "page" : undefined}
      >
        Formaciones
      </Link>
      <Link
        href={`/mi-area/equipo?area=${area?.teamId ?? ""}&tab=disponibilidad`}
        aria-current={tab === "disponibilidad" ? "page" : undefined}
      >
        Disponibilidad
      </Link>
    </nav>
  );
  const notices = (
    <>
      {params.ok && messages[params.ok] && (
        <p role="status" className="notice">
          {messages[params.ok]}
        </p>
      )}
      {params.error && (
        <p role="alert" className="notice error">
          {consultErrors[params.error] ??
            formationErrors[params.error] ??
            (params.error === "confirmar"
              ? "Confirmá el cambio para continuar."
              : params.error === "tareas"
                ? TASKS_BLOCKED
                : params.error === "faltan"
                  ? "Hay puestos pendientes: tocá «Marcar listo» de nuevo y confirmá."
                  : params.error === "dias"
                    ? "Revisá el nombre, los días y la hora de la reunión habitual."
                    : params.error === "habitual"
                      ? "No se pudo guardar la reunión habitual."
                      : params.error === "repetida"
                        ? REPEATED_BASE_MESSAGE
                        : params.error === "facultades-parcial"
                          ? "Se guardaron algunos cambios, pero no todos. Revisá cómo quedó cada facultad."
                          : params.error === "ya-acepto"
                            ? "Ya aceptó ser Responsable: no se cambió nada. Para sacarle el cargo, usá «Quitar como Responsable»."
                            : params.error === "ya-acepto-fuera"
                              ? "Ya aceptó ser Responsable: no se cambió nada. Ese equipo ya tiene Responsable y dejaste de gestionarlo; para cambiarlo, avisá a Admin."
                              : params.error === "sin-propuesta"
                                ? "Esa propuesta ya no está pendiente. No se cambió nada."
                                : "No se pudo completar el cambio.")}
        </p>
      )}
    </>
  );
  if (tab === "disponibilidad") {
    // Another team's board is never titled with this one's name.
    const own = area && (!shown || shown === area.teamId) ? area : null;
    // Consulting a team that is not managed here: name it, and leave out the
    // tabs, which would silently go back to one's own team.
    const other =
      !own && shown
        ? (
            ((await a.client.rpc("list_askable_teams", { p_org: a.orgId }))
              .data as { teamId: string; name: string }[] | null) ?? []
          ).find((x) => x.teamId === shown)
        : undefined;
    const titled = own ? teamLabel(own) : other?.name;
    const title = titled ? `Equipo · ${titled}` : "Disponibilidad del equipo";
    // La disponibilidad del equipo llegó acá desde /disponibilidad/equipo. La
    // puerta es la de la consulta de disponibilidad, no la de gestión del
    // equipo: el Coordinador también entra, aunque no administre sus personas.
    return (
      <>
        <ByWidth
          wide={
            <>
              <DeskTeamHeading
                back={area && `/mi-area?area=${area.teamId}`}
                title={title}
              >
                {area && !other && tabBar}
              </DeskTeamHeading>
              <p className="muted">«Disponible» no es una asignación.</p>
            </>
          }
          phone={
            <>
              {area && (
                <Link
                  className="back-link"
                  href={`/mi-area?area=${area.teamId}`}
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                  Equipo
                </Link>
              )}
              <div className="page-heading">
                <div>
                  <h1>{title}</h1>
                  <p className="muted">«Disponible» no es una asignación.</p>
                </div>
              </div>
              {/* Its refusals are said once, by TeamAvailability. */}
              {area && !other && tabBar}
            </>
          }
        />
        <TeamAvailability
          access={a}
          teamId={params.equipo ?? area?.teamId}
          formations={isResponsible ? formations : []}
          ok={params.ok}
          error={params.error}
          titled={Boolean(titled)}
          from={params.desde}
          day={params.dia}
          programTeamId={managed.find((x) => x.areaKey === "program")?.teamId}
        />
      </>
    );
  }
  if (!area) notFound();
  // Every read below needs only the team, so they go out in one round.
  // Invitations of this team. A failed read just leaves the panel empty: RLS
  // already limits each list to what this person may manage.
  const day = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
  const [
    result,
    teamRequests,
    personRequests,
    historyResult,
    // Plan 6.1: lo que necesitan las dos secciones nuevas. Las formaciones y el
    // «equipo listo» son del Responsable; para cualquier otra persona quedan
    // vacíos y no se dibujan.
    candidates,
    readyRead,
    accounts,
    rosterRead,
    requestsRead,
    linksRead,
    offersRead,
    rolesRead,
    functionsRead,
    teamsRead,
    proposalRead,
    askableRead,
    editsRead,
    addableRead,
  ] = await Promise.all([
    a.client.rpc("list_area_team", { p_team: area.teamId }),
    loadTeamRequestInbox(a.client, a.orgId, area.teamId),
    loadTeamPersonRequests(a.client, a.orgId, area.teamId),
    a.client.rpc("list_faculty_history", { p_team: area.teamId }),
    isResponsible ? loadFormationCandidates(a, area.teamId) : [],
    isResponsible ? loadTeamReadyMeetings(a, area.teamId) : [],
    a.client.rpc("team_invite_accounts", { p_team: area.teamId }),
    a.client
      .from("team_memberships")
      .select("person_id,people(first_name,last_name)")
      .eq("org_id", a.orgId)
      .eq("team_id", area.teamId),
    readAll(
      () =>
        a.client
          .from("directory_access_requests")
          .select(
            "id,person_id,email,status,expires_at,area_levels,requested_role,people(first_name,last_name)",
          )
          .eq("org_id", a.orgId),
      ["id"],
    ),
    a.client
      .from("member_invite_links")
      .select("id,created_at,expires_at,cancelled_at,redeemed_at,reference")
      .eq("org_id", a.orgId)
      .eq("team_id", area.teamId)
      .order("created_at", { ascending: false }),
    // F1-18: what each offer of this team became (decides «Rechazada»). A failed
    // read only leaves the plain state.
    a.client
      .from("invitation_team_offers")
      .select("request_id,link_id,status")
      .eq("org_id", a.orgId)
      .eq("team_id", area.teamId),
    a.client
      .from("roles")
      .select("id,team_id,name,active")
      .eq("org_id", a.orgId)
      .order("name"),
    a.client
      .from("team_member_roles")
      .select("person_id,role_id")
      .eq("org_id", a.orgId)
      .eq("team_id", area.teamId),
    // E16 T9: the other active teams a Responsable can ask for their people.
    a.client
      .from("teams")
      .select("id,name,active")
      .eq("org_id", a.orgId)
      .eq("active", true),
    // R-11: who was proposed as Responsable and has not answered yet.
    a.client
      .from("team_responsible_proposals")
      .select("id,user_id")
      .eq("team_id", area.teamId)
      .eq("status", "pending"),
    // Tanda 6: «Consultar» from a row, only for whoever may ask this team.
    a.client.rpc("list_askable_teams", { p_org: a.orgId }),
    permissionRpc(a.client, "can_edit_meetings", { p_org: a.orgId }),
    a.client.rpc("list_addable_teams", { p_org: a.orgId }),
  ]);
  const team = areaTeamSchema.safeParse(result.data);
  if (result.error || !team.success)
    throw new Error("No se pudo cargar el equipo.");
  const t = team.data;
  const historyRead = facultyHistorySchema.safeParse(historyResult.data);
  const history = historyRead.success ? historyRead.data : [];
  const readyMeetings = readyRead ?? [];
  const offerStatuses = offerStatusesById(
    (offersRead.error ? [] : (offersRead.data ?? [])).map((o) => ({
      id: (o.request_id ?? o.link_id) as string | null,
      status: o.status as string | null,
    })),
  );
  const fullName = (p: unknown) => {
    const x = (Array.isArray(p) ? p[0] : p) as {
      first_name?: string;
      last_name?: string;
    } | null;
    return `${x?.first_name ?? "Persona"} ${x?.last_name ?? ""}`.trim();
  };
  const invitations: InvitationRow[] = (requestsRead.data ?? [])
    .filter(
      (r) =>
        !r.requested_role &&
        ((r.area_levels as { team: string }[]) ?? []).some(
          (l) => l.team === area.teamId,
        ),
    )
    .map((r) => ({
      id: r.id as string,
      name: fullName(r.people),
      email: r.email as string | null,
      status: r.status as string,
      state: emailInvitationState(
        r as { status: string; expires_at: string | null },
        undefined,
        offerStatuses.get(r.id as string),
      ),
      until: r.expires_at ? day(r.expires_at as string) : null,
    }));
  const busy = new Set(
    (requestsRead.data ?? [])
      .filter((r) => ["pending", "sending", "needs_review"].includes(r.status))
      .map((r) => r.person_id as string),
  );
  const teamList: RosterPerson[] = (rosterRead.data ?? [])
    .map((m) => ({ id: m.person_id as string, name: fullName(m.people) }))
    .sort((x, y) => x.name.localeCompare(y.name, "es"));
  const roster = teamList.filter((p) => !busy.has(p.id));
  // Team people with no account are part of the team too: they are listed
  // without actions. If the account read fails, nobody is labelled.
  const hasAccount = new Set(
    ((accounts.data ?? []) as { person_id: string }[]).map((x) => x.person_id),
  );
  const unlinked = (accounts.data ? teamList : [])
    .filter((p) => !hasAccount.has(p.id))
    .map((p) => ({ ...p, invited: busy.has(p.id) }));
  // «Enlace para esta persona»: the database says for whom. A failed read
  // only hides the option.
  const linkable = t.canManageMembers ? unlinked.filter((p) => !p.invited) : [];
  const targetsRead = linkable.length
    ? await a.client.rpc("person_link_targets", {
        p_org: a.orgId,
        p_people: linkable.map((p) => p.id),
      })
    : null;
  const linkTargets = ((targetsRead?.data ?? []) as PersonLinkTarget[]).filter(
    (x) => x.team === area.teamId,
  );
  const addable = addableTeams(addableRead.error ? [] : addableRead.data);
  // Functions of this team, or of every team.
  const roles = (
    (rolesRead.data ?? []) as {
      id: string;
      team_id: string | null;
      name: string;
      active: boolean;
    }[]
  ).filter((r) => r.team_id === null || r.team_id === area.teamId);
  const functionsOf = (person: string) =>
    (functionsRead.data ?? [])
      .filter((f) => f.person_id === person)
      .map((f) => f.role_id as string);
  const links: LinkRow[] = (linksRead.data ?? []).map((l) => ({
    id: l.id as string,
    state: memberLinkState(
      l as never,
      undefined,
      offerStatuses.get(l.id as string),
    ),
    createdAt: day(l.created_at as string),
    until: day(l.expires_at as string),
    reference: (l.reference as string | null) ?? null,
  }));
  const otherTeams = (teamsRead.data ?? [])
    .filter((x) => x.id !== area.teamId)
    .map((x) => ({ id: x.id as string, name: x.name as string }))
    .sort((x, y) => x.name.localeCompare(y.name, "es"));
  const pendingProposal =
    ((proposalRead.data ?? []) as { id: string; user_id: string }[])[0] ?? null;
  const faculties = facultiesFor(t.isProgramTeam);
  const canAsk = ((askableRead.data ?? []) as { teamId: string }[]).some(
    (x) => x.teamId === area.teamId,
  );
  const askDays = upcomingSundays(firstAskableDay(), 4);
  // Whoever cannot open Ajustes de reuniones manages the team's own habitual
  // meetings here.
  const editsMeetings = t.canManageMembers && editsRead.data === true;
  const basesRead =
    t.canManageMembers && !editsMeetings
      ? await a.client
          .from("meeting_bases")
          .select("id,name,weekdays,start_local_time,archived_at")
          .eq("org_id", a.orgId)
          .eq("team_id", area.teamId)
          .order("name")
      : null;
  const habitual = (basesRead?.data ?? []).map((b) => ({
    id: b.id as string,
    name: b.name as string,
    weekdays: b.weekdays as number[],
    start: String(b.start_local_time).slice(0, 5),
    archived: Boolean(b.archived_at),
  }));
  const namable = [
    ...t.members.filter((m) => m.level === "collaborator"),
    ...t.candidates,
  ].sort((x, y) => x.name.localeCompare(y.name, "es"));
  // Two people with the same name: a member is told apart by their functions
  // here (or the team); somebody from outside has neither on this screen.
  const apart = (userId: string) => {
    const member = t.members.find((m) => m.userId === userId);
    if (!member) return [];
    const functions = roles
      .filter(
        (r) => member.personId && functionsOf(member.personId).includes(r.id),
      )
      .map((r) => r.name);
    return functions.length ? functions : [teamLabel(area)];
  };
  const proposedName = pendingProposal
    ? ([...t.members, ...t.candidates].find(
        (x) => x.userId === pendingProposal.user_id,
      )?.name ?? "Una persona")
    : null;
  const rows = (
    <ul className="member-list team-members">
      {t.members.map((m) => {
        const responsible = m.level === "responsible";
        const can = faculties
          .filter((f) => m.faculties.includes(f.key))
          .map((f) => f.label)
          .join(" · ");
        const who = (
          <span className="member-who">
            <strong>{m.name}</strong>
            {responsible ? (
              <span className="st">
                {area.areaKey === "program"
                  ? "Coordinador de reunión"
                  : levelLabel(m.level)}
              </span>
            ) : (
              <span className="muted">{can || "Solo participa"}</span>
            )}
          </span>
        );
        return (
          <li key={m.userId} data-name={m.name}>
            {responsible && !t.canNameResponsible ? (
              <div className="member-still">{who}</div>
            ) : (
              <details className="member-fold" name="team-member">
                <summary>{who}</summary>
                {canAsk && m.personId && m.userId !== a.user.id && (
                  <div className="member-ask">
                    <SideForm action={requestAvailability}>
                      <input type="hidden" name="teamId" value={area.teamId} />
                      <input type="hidden" name="person" value={m.personId} />
                      <fieldset>
                        <legend>Consultar si puede</legend>
                        <DayPicker
                          days={askDays}
                          today={firstAskableDay()}
                          label="Preguntar"
                        />
                      </fieldset>
                    </SideForm>
                  </div>
                )}
                {m.level === "collaborator" && (
                  <>
                    <SideForm
                      action={saveMemberFaculties}
                      savedText={messages.facultades}
                    >
                      <input type="hidden" name="team" value={area.teamId} />
                      <input type="hidden" name="user" value={m.userId} />
                      <input
                        type="hidden"
                        name="had"
                        value={faculties
                          .filter((f) => m.faculties.includes(f.key))
                          .map((f) => f.key)
                          .join(",")}
                      />
                      {t.isProgramTeam && (
                        <input type="hidden" name="program" value="1" />
                      )}
                      <fieldset>
                        <legend className="sr-only">
                          Qué puede hacer además {m.name}
                        </legend>
                        {faculties.map((f) => (
                          <label key={f.key} className="check-row">
                            <input
                              type="checkbox"
                              name="faculty"
                              value={f.key}
                              defaultChecked={m.faculties.includes(f.key)}
                            />{" "}
                            {f.label}
                          </label>
                        ))}
                      </fieldset>
                      <SubmitButton variant="outline">Guardar</SubmitButton>
                    </SideForm>
                    {t.canManageMembers && (
                      <ConfirmForm
                        action={removeAreaMember}
                        className="member-remove"
                        confirm={{
                          title: `¿Quitar a ${m.name.split(" ")[0]} del equipo?`,
                          description: removeFromTeamNote({
                            proposed: pendingProposal?.user_id === m.userId,
                          }),
                          confirmLabel: "Quitar del equipo",
                        }}
                      >
                        <input type="hidden" name="team" value={area.teamId} />
                        <input type="hidden" name="user" value={m.userId} />
                        <SubmitButton variant="outline">
                          Quitar del equipo
                        </SubmitButton>
                      </ConfirmForm>
                    )}
                  </>
                )}
                {responsible && (
                  <ConfirmForm
                    action={setTeamResponsible}
                    confirm={{
                      title: `¿Quitar a ${m.name.split(" ")[0]} como Responsable?`,
                      description:
                        "Sigue en el equipo como Integrante y deja de gestionarlo.",
                      confirmLabel: "Quitar como Responsable",
                    }}
                  >
                    <input type="hidden" name="team" value={area.teamId} />
                    <input type="hidden" name="user" value={m.userId} />
                    <SubmitButton variant="ghost" className="mi-area-ghost">
                      Quitar como Responsable
                    </SubmitButton>
                  </ConfirmForm>
                )}
              </details>
            )}
          </li>
        );
      })}
      {unlinked.map((p) => {
        const who = (
          <span className="member-who">
            <strong>{p.name}</strong>
            <span className="muted">
              {p.invited ? "Sin cuenta · invitación pendiente" : "Sin cuenta"}
            </span>
          </span>
        );
        return (
          <li key={p.id} data-name={p.name} data-account="no">
            {t.canManageMembers ? (
              <details className="member-fold" name="team-member">
                <summary>{who}</summary>
                {!p.invited && (
                  <div className="flex flex-col gap-(--space-group)">
                    <InvitePersonForm
                      team={area.teamId}
                      person={p.id}
                      secondary
                    />
                    <PersonLink
                      personName={p.name}
                      targets={linkTargets.filter((x) => x.person === p.id)}
                    />
                  </div>
                )}
                {roles.length > 0 && !functionsRead.error && (
                  <TeamFunctionsForm
                    teamId={area.teamId}
                    personId={p.id}
                    roles={roles}
                    selected={functionsOf(p.id)}
                    secondary
                  />
                )}
                <ConfirmForm
                  action={removeUnlinkedMember}
                  className="member-remove"
                  confirm={{
                    title: `¿Quitar a ${p.name.split(" ")[0]} del equipo?`,
                    description: p.invited
                      ? "Se quitan sus asignaciones futuras de este equipo. La invitación sigue: si la acepta, vuelve."
                      : "Se quitan sus asignaciones futuras de este equipo. Su historial se conserva.",
                    confirmLabel: "Quitar del equipo",
                  }}
                >
                  <input type="hidden" name="team" value={area.teamId} />
                  <input type="hidden" name="person" value={p.id} />
                  <SubmitButton variant="outline">
                    Quitar del equipo
                  </SubmitButton>
                </ConfirmForm>
              </details>
            ) : (
              <div className="member-still">{who}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
  const people = t.members.length + unlinked.length;
  const memberRows = people > 12 ? <MemberSearch>{rows}</MemberSearch> : rows;
  const teamName = teamLabel(area);
  const hasResponsible = t.members.some((m) => m.level === "responsible");
  const management = [
    ...(t.canNameResponsible
      ? [
          {
            id: "responsable",
            label: "Nombrar Responsable",
            title: "Nombrar Responsable",
            content: (
              <>
                <p className="muted">Tiene que aceptar.</p>
                <KeepForm action={setTeamResponsible} className="editor-fields">
                  <input type="hidden" name="team" value={area.teamId} />
                  <input type="hidden" name="enabled" value="on" />
                  <label className="field">
                    Persona
                    <select name="user" required defaultValue="">
                      <option value="" disabled>
                        Elegí una persona
                      </option>
                      {namable.map((c) => (
                        <option key={c.userId} value={c.userId}>
                          {personLabel(c.name, namable, apart(c.userId))}
                        </option>
                      ))}
                    </select>
                  </label>
                  <SubmitButton>Nombrar Responsable</SubmitButton>
                </KeepForm>
              </>
            ),
          },
        ]
      : []),
    ...(roster.length > 0 && otherTeams.length > 0
      ? [
          {
            id: "otro-equipo",
            label: "Pedir para otro equipo",
            title: "Pedir para otro equipo",
            content: <CrossTeamRequest people={roster} teams={otherTeams} />,
          },
        ]
      : []),
    ...(basesRead && !basesRead.error
      ? [
          {
            id: "habituales",
            label: "Reuniones habituales",
            title: "Reuniones habituales",
            content: (
              <>
                {habitual.map((b) => (
                  <details key={b.id} className="panel">
                    <summary>
                      {[
                        b.name,
                        b.weekdays.map((d) => WEEKDAYS[d]).join(", "),
                        b.start,
                        b.archived ? "Archivada" : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </summary>
                    <MeetingBaseForm
                      action={saveTeamMeetingBase}
                      base={b}
                      teamId={area.teamId}
                    />
                    <form action={setTeamMeetingBaseArchived}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="team" value={area.teamId} />
                      <input
                        type="hidden"
                        name="archived"
                        value={b.archived ? "no" : "yes"}
                      />
                      <SubmitButton variant="outline">
                        {b.archived ? "Reactivar" : "Archivar"}
                      </SubmitButton>
                    </form>
                  </details>
                ))}
                <details className="panel">
                  <summary>+ Nueva reunión habitual</summary>
                  <MeetingBaseForm
                    action={saveTeamMeetingBase}
                    teamId={area.teamId}
                  />
                </details>
              </>
            ),
          },
        ]
      : []),
    // Only matters while nobody is Responsable; stays to switch it off.
    ...(ctx?.admin &&
    !t.isProgramTeam &&
    (!hasResponsible || area.programManaged)
      ? [
          {
            id: "coordinacion",
            label: "Gestión de Coordinación",
            title: "Gestión de Coordinación",
            detail: area.programManaged ? "Activada" : "Desactivada",
            content: (
              <>
                <p className="muted">Solo aplica si no hay Responsable.</p>
                <KeepForm
                  action={authorizeProgramTeam}
                  className="editor-fields"
                >
                  <input type="hidden" name="team" value={area.teamId} />
                  <label className="check-row">
                    <input
                      type="checkbox"
                      name="enabled"
                      defaultChecked={area.programManaged}
                    />{" "}
                    Coordinación gestiona este equipo
                  </label>
                  <SubmitButton>Guardar</SubmitButton>
                </KeepForm>
              </>
            ),
          },
        ]
      : []),
    ...(history.length > 0
      ? [
          {
            id: "historial",
            label: "Historial de facultades",
            title: "Historial de facultades",
            content: (
              <ul className="member-list">
                {history.map((e, i) => (
                  <li key={i}>{facultyEventLine(e)}</li>
                ))}
              </ul>
            ),
          },
        ]
      : []),
  ];
  return (
    <>
      <ByWidth
        wide={
          <>
            <DeskTeamHeading
              back={`/mi-area?area=${area.teamId}`}
              title={`Equipo · ${teamName}`}
            >
              {tabBar}
            </DeskTeamHeading>
            {notices}
          </>
        }
        phone={
          <>
            <Link className="back-link" href={`/mi-area?area=${area.teamId}`}>
              <ChevronLeft size={18} aria-hidden="true" />
              Equipo
            </Link>
            <div className="page-heading">
              <h1>Equipo · {teamName}</h1>
            </div>
            {notices}
            {tabBar}
          </>
        }
      />
      {managed.length > 1 && (
        <nav className="filter-pills filter-pills-wrap" aria-label="Equipos">
          {managed.map((x) => (
            <Link
              key={x.teamId}
              href={`/mi-area/equipo?area=${x.teamId}&tab=${tab}`}
              aria-current={x.teamId === area.teamId ? "page" : undefined}
            >
              {teamLabel(x)}
            </Link>
          ))}
        </nav>
      )}
      {tab === "formaciones" ? (
        isResponsible ? (
          <TeamFormations
            team={area.teamId}
            teamName={teamName}
            candidates={candidates}
            formations={formations}
          />
        ) : (
          <section className="panel" aria-labelledby="formations-none">
            <h2 id="formations-none">Formaciones</h2>
            <p className="muted">Las guarda el Responsable del equipo.</p>
          </section>
        )
      ) : (
        <>
          {(teamRequests.error || (teamRequests.rows?.length ?? 0) > 0) && (
            <TeamRequestInbox {...teamRequests} />
          )}
          <PersonRequestInbox {...personRequests} />
          <section className="panel" aria-labelledby="members-title">
            <h2 id="members-title">Personas del equipo</h2>
            {people === 0 && (
              <p className="muted">Todavía no hay personas en el equipo.</p>
            )}
            <details className="page-help">
              <summary>Cómo funciona</summary>
              <p className="muted">
                Cada Integrante participa. Además le podés sumar:
              </p>
              <dl className="facts">
                {faculties.map((f) => (
                  <Fragment key={f.key}>
                    <dt>{f.label}</dt>
                    <dd>{facultyHelp(f.key)}</dd>
                  </Fragment>
                ))}
                {unlinked.length > 0 && (
                  <>
                    <dt>Sin cuenta</dt>
                    <dd>
                      Está en el equipo pero no entra a la app. Invitala desde
                      «Agregar persona».
                    </dd>
                  </>
                )}
                <dt>Cuentas</dt>
                <dd>
                  {t.canNameResponsible
                    ? "Desde acá no se crean cuentas."
                    : "No podés crear cuentas ni nombrar responsables: eso lo hace Admin."}
                </dd>
                {t.canNameResponsible && (
                  <>
                    <dt>Responsable</dt>
                    <dd>
                      Cuando acepta, pasa a manejar el equipo. Cada Integrante
                      conserva lo que puede hacer.
                    </dd>
                  </>
                )}
              </dl>
            </details>
            {memberRows}
            {addable.some((x) => x.id === area.teamId) && (
              <AddPersonSheet teams={addable} team={area.teamId} />
            )}
            {linkable.length > 1 &&
              inviteManyTeams(addableRead.data).some(
                (x) => x.id === area.teamId,
              ) && (
                <Link
                  className="button button-outline"
                  href={`/personas/invitar?equipo=${area.teamId}&desde=equipo`}
                >
                  Invitar a varios
                </Link>
              )}
          </section>
          <InvitationList invitations={invitations} links={links} />
          {isResponsible && (
            <TeamReadyList teamId={area.teamId} meetings={readyMeetings} />
          )}
          {(management.length > 0 || pendingProposal || canCreateTeams) && (
            <section className="panel" aria-labelledby="manage-title">
              <h2 id="manage-title">Gestión del equipo</h2>
              {pendingProposal && t.canNameResponsible && (
                <div className="notice" role="status">
                  <p>
                    Propuesta pendiente: <strong>{proposedName}</strong>.
                    Todavía no respondió.
                  </p>
                  <form action={setTeamResponsible}>
                    <input type="hidden" name="team" value={area.teamId} />
                    <input
                      type="hidden"
                      name="user"
                      value={pendingProposal.user_id}
                    />
                    <input type="hidden" name="retire" value="1" />
                    <SubmitButton variant="outline">
                      Retirar la propuesta
                    </SubmitButton>
                  </form>
                </div>
              )}
              {management.length > 0 && <PersonSheetRows rows={management} />}
              {canCreateTeams && <NewTeamSheet home="equipo" canRoles />}
            </section>
          )}
        </>
      )}
    </>
  );
}
