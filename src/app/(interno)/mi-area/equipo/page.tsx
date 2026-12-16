import { Fragment } from "react";
import { MemberSearch } from "@/components/area/member-search";
import { loadTeamRequestInbox } from "@/lib/team-request-inbox";
import { TeamRequestInbox } from "@/components/team-request-inbox";
import { loadTeamPersonRequests } from "@/lib/team-person-requests";
import { PersonRequestInbox } from "@/components/personas/person-request-inbox";
import { CrossTeamRequest } from "@/components/cross-team-request";
import { notFound } from "next/navigation";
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
import { KeepForm } from "@/components/keep-form";
import { WEEKDAYS } from "@/lib/meeting-base-input";
import { TeamReadyList } from "@/components/team/team-ready";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmForm } from "@/components/confirm-form";
import { PersonSheetRows } from "@/components/directory/person-sheet-rows";
import { SheetMenu } from "@/components/ui/sheet-menu";
import {
  InvitationList,
  InviteByEmail,
  InviteLink,
  type InvitationRow,
  type LinkRow,
  type RosterPerson,
} from "@/components/team-invitations";
import { requestAvailability } from "@/app/(interno)/disponibilidad/actions";
import { upcomingSundays } from "@/lib/availability/dates";
import { shortDateLabel } from "@/lib/date-label";
import { argentinaDate } from "@/lib/schedule-list";
import {
  emailInvitationState,
  memberLinkState,
  offerStatusesById,
} from "@/lib/invitations";
import {
  authorizeProgramTeam,
  createProgramTeam,
  removeAreaMember,
  saveTeamMeetingBase,
  setTeamMeetingBaseArchived,
  saveAreaMember,
  saveMemberFaculties,
  setTeamResponsible,
} from "../actions";
import { removeUnlinkedMember } from "./actions";
import { permissionAsker, permissionRpc } from "@/lib/permission-rpc";

const messages: Record<string, string> = {
  equipo: "Equipo actualizado.",
  habitual: "Reunión habitual guardada.",
  quitada: "Persona quitada del equipo.",
  facultades: "Facultades guardadas.",
  "sin-cambios": "No cambiaste ninguna facultad.",
  "equipo-creado": "Equipo creado.",
  responsable:
    "Listo. Si nombraste a alguien, la persona tiene que aceptar antes de que el equipo pase a ser autónomo; hasta entonces sigue como estaba.",
  "propuesta-retirada": "Propuesta retirada. El equipo sigue como estaba.",
  "sin-responsable":
    "Ya no es Responsable. Sigue en el equipo como Integrante.",
  autorizado: "Autorización de Coordinación actualizada.",
  formacion: "Formación guardada.",
  "formacion-quitada": "Formación quitada.",
  listo: "Listo. Al Coordinador le llegó el aviso.",
  consultada: "Consulta enviada. La respuesta aparece en Disponibilidad.",
  "ya-consultada": "Ya tenía la consulta de ese día.",
};

const consultErrors: Record<string, string> = {
  "consulta-fechas": "Elegí una fecha que no haya pasado.",
  "consulta-permiso": "No tenés permiso para consultar a este equipo.",
  "consulta-asignada":
    "Esa persona ya está asignada en esa fecha: no hace falta consultar.",
  "consulta-guardar": "No se pudo consultar. Intentá de nuevo.",
};

export const metadata = { title: "Detalle del equipo" };

/** Plan 6.1: Personas (lo de siempre), Formaciones y Disponibilidad. */
type TeamTab = "personas" | "formaciones" | "disponibilidad";

/** U3 · Responsable «Equipo»: people with an account, Integrante. */
export default async function AreaTeam({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const params = await searchParams;
  const ctx = await loadNavContext(
    a.client,
    a.orgId,
    a.user.id,
    permissionAsker(a.client),
  );
  // The database says which teams this person manages (Responsable, Admin, or
  // Programa for the teams it runs).
  const listed = manageableTeamsSchema.safeParse(
    (await a.client.rpc("list_manageable_teams", { p_org: a.orgId })).data,
  );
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
    <nav className="admin-tabs" aria-label="Secciones del equipo">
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
              : params.error === "faltan"
                ? "Faltan puestos por confirmar: tocá «Marcar listo» de nuevo y confirmá."
                : params.error === "dias"
                  ? "Revisá el nombre, los días y la hora de la reunión habitual."
                  : params.error === "habitual"
                    ? "No se pudo guardar la reunión habitual."
                    : params.error === "repetida"
                      ? REPEATED_BASE_MESSAGE
                      : params.error === "facultades-parcial"
                        ? "Se guardaron algunos cambios, pero no todos. Revisá cómo quedó cada facultad."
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
    // La disponibilidad del equipo llegó acá desde /disponibilidad/equipo. La
    // puerta es la de la consulta de disponibilidad, no la de gestión del
    // equipo: el Coordinador también entra, aunque no administre sus personas.
    return (
      <>
        {area && (
          <Link className="back-link" href={`/mi-area?area=${area.teamId}`}>
            <ChevronLeft size={18} aria-hidden="true" />
            Equipo
          </Link>
        )}
        <div className="page-heading">
          <div>
            <h1>
              {titled ? `Equipo · ${titled}` : "Disponibilidad del equipo"}
            </h1>
            <p className="muted">«Disponible» no es una asignación.</p>
          </div>
        </div>
        {/* Its refusals are said once, by TeamAvailability. */}
        {area && !other && tabBar}
        <TeamAvailability
          access={a}
          teamId={params.equipo ?? area?.teamId}
          formations={isResponsible ? formations : []}
          ok={params.ok}
          error={params.error}
          titled={Boolean(titled)}
          from={params.desde}
          programTeamId={managed.find((x) => x.areaKey === "program")?.teamId}
        />
      </>
    );
  }
  if (!area) notFound();
  const result = await a.client.rpc("list_area_team", { p_team: area.teamId });
  const team = areaTeamSchema.safeParse(result.data);
  if (result.error || !team.success)
    throw new Error("No se pudo cargar el equipo.");
  const teamRequests = await loadTeamRequestInbox(
    a.client,
    a.orgId,
    area.teamId,
  );
  const personRequests = await loadTeamPersonRequests(
    a.client,
    a.orgId,
    area.teamId,
  );
  const t = team.data;
  const historyRead = facultyHistorySchema.safeParse(
    (await a.client.rpc("list_faculty_history", { p_team: area.teamId })).data,
  );
  const history = historyRead.success ? historyRead.data : [];
  // Plan 6.1: lo que necesitan las dos secciones nuevas. Las formaciones y el
  // «equipo listo» son del Responsable; para cualquier otra persona quedan
  // vacíos y no se dibujan.
  const candidates = isResponsible
    ? await loadFormationCandidates(a, area.teamId)
    : [];
  const readyMeetings = isResponsible
    ? ((await loadTeamReadyMeetings(a, area.teamId)) ?? [])
    : [];
  // Invitations of this team. A failed read just leaves the panel empty: RLS
  // already limits each list to what this person may manage.
  const day = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
  const [rosterRead, requestsRead, linksRead, offersRead] = await Promise.all([
    a.client
      .from("team_memberships")
      .select("person_id,people(first_name,last_name)")
      .eq("org_id", a.orgId)
      .eq("team_id", area.teamId),
    a.client
      .from("directory_access_requests")
      .select(
        "id,person_id,email,status,expires_at,area_levels,requested_role,people(first_name,last_name)",
      )
      .eq("org_id", a.orgId),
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
  ]);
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
  const roster: RosterPerson[] = (rosterRead.data ?? [])
    .filter((m) => !busy.has(m.person_id as string))
    .map((m) => ({ id: m.person_id as string, name: fullName(m.people) }))
    .sort((x, y) => x.name.localeCompare(y.name, "es"));
  // No email invitation for whoever already has an account: a member of this
  // team has nothing to receive, and an outside account is added directly by
  // whoever can. If the read fails, everyone stays listed.
  const accounts = await a.client.rpc("team_invite_accounts", {
    p_team: area.teamId,
  });
  const withAccount = new Set(
    ((accounts.data ?? []) as { person_id: string; is_member: boolean }[])
      .filter((x) => x.is_member || t.canManageMembers)
      .map((x) => x.person_id),
  );
  const invitable = roster.filter((p) => !withAccount.has(p.id));
  // Team people with no account are part of the team too: they are listed
  // without actions. If the account read fails, nobody is labelled.
  const hasAccount = new Set(
    ((accounts.data ?? []) as { person_id: string }[]).map((x) => x.person_id),
  );
  const unlinked = (accounts.data ? (rosterRead.data ?? []) : [])
    .filter((m) => !hasAccount.has(m.person_id as string))
    .map((m) => ({
      id: m.person_id as string,
      name: fullName(m.people),
      invited: busy.has(m.person_id as string),
    }))
    .sort((x, y) => x.name.localeCompare(y.name, "es"));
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
  // E16 T9: the other active teams a Responsable can ask for their people.
  const otherTeams = (
    (
      await a.client
        .from("teams")
        .select("id,name,active")
        .eq("org_id", a.orgId)
        .eq("active", true)
    ).data ?? []
  )
    .filter((x) => x.id !== area.teamId)
    .map((x) => ({ id: x.id as string, name: x.name as string }))
    .sort((x, y) => x.name.localeCompare(y.name, "es"));
  // R-11: who was proposed as Responsable and has not answered yet.
  const proposalRead = await a.client
    .from("team_responsible_proposals")
    .select("id,user_id")
    .eq("team_id", area.teamId)
    .eq("status", "pending");
  const pendingProposal =
    ((proposalRead.data ?? []) as { id: string; user_id: string }[])[0] ?? null;
  const faculties = facultiesFor(t.isProgramTeam);
  // Tanda 6: «Consultar» from a row, only for whoever may ask this team.
  const askableRead = await a.client.rpc("list_askable_teams", {
    p_org: a.orgId,
  });
  const canAsk = ((askableRead.data ?? []) as { teamId: string }[]).some(
    (x) => x.teamId === area.teamId,
  );
  const askDays = upcomingSundays(argentinaDate(), 3);
  // Whoever cannot open Ajustes de reuniones manages the team's own habitual
  // meetings here.
  const editsMeetings = t.canManageMembers
    ? (await permissionRpc(a.client, "can_edit_meetings", { p_org: a.orgId }))
        .data === true
    : false;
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
              <span className="pill">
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
                    <form action={requestAvailability}>
                      <input type="hidden" name="teamId" value={area.teamId} />
                      <input type="hidden" name="person" value={m.personId} />
                      <fieldset>
                        <legend>Consultar si puede el domingo</legend>
                        <div className="team-pills">
                          {askDays.map((d) => (
                            <SubmitButton
                              key={d}
                              variant="outline"
                              name="dates"
                              value={d}
                              pendingText="Consultando…"
                            >
                              {shortDateLabel(d)}
                            </SubmitButton>
                          ))}
                        </div>
                      </fieldset>
                    </form>
                    {/* Its own form: Enter here must not send a Sunday too. */}
                    <details className="page-help">
                      <summary>Otra fecha</summary>
                      <form action={requestAvailability}>
                        <input
                          type="hidden"
                          name="teamId"
                          value={area.teamId}
                        />
                        <input type="hidden" name="person" value={m.personId} />
                        <label className="field">
                          Fecha
                          <input
                            type="date"
                            name="extra"
                            min={argentinaDate()}
                            required
                          />
                        </label>
                        <SubmitButton
                          variant="outline"
                          pendingText="Consultando…"
                        >
                          Consultar
                        </SubmitButton>
                      </form>
                    </details>
                  </div>
                )}
                {m.level === "collaborator" && (
                  <>
                    <form action={saveMemberFaculties}>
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
                    </form>
                    {t.canManageMembers && (
                      <ConfirmForm
                        action={removeAreaMember}
                        className="member-remove"
                        confirm={{
                          title: `¿Quitar a ${m.name.split(" ")[0]} del equipo?`,
                          description:
                            "Pierde el acceso y se quitan sus asignaciones futuras de este equipo. Su historial se conserva.",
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
                      confirmLabel: "Quitar",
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
                <ConfirmForm
                  action={removeUnlinkedMember}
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
  const addOptions = [
    ...(t.canManageMembers && t.candidates.length > 0
      ? [
          {
            id: "cuenta",
            label: "Ya tiene cuenta",
            content: (
              <form action={saveAreaMember} className="editor-fields">
                <input type="hidden" name="team" value={area.teamId} />
                <label className="field">
                  Persona
                  <select name="user" required defaultValue="">
                    <option value="" disabled>
                      Elegí una persona
                    </option>
                    {t.candidates.map((c) => (
                      <option key={c.userId} value={c.userId}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <input type="hidden" name="level" value="collaborator" />
                <SubmitButton>Sumar al equipo</SubmitButton>
              </form>
            ),
          },
        ]
      : []),
    {
      id: "correo",
      label: "Invitar por correo",
      content: (
        <InviteByEmail
          team={area.teamId}
          teamName={teamName}
          roster={roster}
          invitable={invitable}
        />
      ),
    },
    {
      id: "enlace",
      label: "Enlace o QR",
      content: <InviteLink team={area.teamId} teamName={teamName} />,
    },
  ];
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
                <form action={setTeamResponsible} className="editor-fields">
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
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <SubmitButton>Nombrar Responsable</SubmitButton>
                </form>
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
                <form action={authorizeProgramTeam} className="editor-fields">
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
                </form>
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
    ...(canCreateTeams
      ? [
          {
            id: "crear",
            label: "Crear un equipo",
            title: "Crear un equipo",
            content: (
              <KeepForm action={createProgramTeam} className="editor-fields">
                <label className="field">
                  Nombre del equipo
                  <input name="name" required maxLength={60} />
                </label>
                <SubmitButton>Crear equipo</SubmitButton>
              </KeepForm>
            ),
          },
        ]
      : []),
  ];
  return (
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
      {managed.length > 1 && (
        <nav aria-label="Equipos">
          <ul className="team-pills">
            {managed.map((x) => (
              <li key={x.teamId}>
                <Link
                  href={`/mi-area/equipo?area=${x.teamId}&tab=${tab}`}
                  aria-current={x.teamId === area.teamId ? "page" : undefined}
                >
                  {teamLabel(x)}
                </Link>
              </li>
            ))}
          </ul>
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
                      Al aceptar, el equipo se gestiona solo y cada Integrante
                      conserva lo que puede hacer.
                    </dd>
                  </>
                )}
              </dl>
            </details>
            {memberRows}
            <SheetMenu label="Agregar persona" options={addOptions} />
          </section>
          <InvitationList invitations={invitations} links={links} />
          {isResponsible && (
            <TeamReadyList teamId={area.teamId} meetings={readyMeetings} />
          )}
          {(management.length > 0 || pendingProposal) && (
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
              <PersonSheetRows rows={management} />
            </section>
          )}
        </>
      )}
    </>
  );
}
