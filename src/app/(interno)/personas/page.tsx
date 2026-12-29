import Link from "next/link";
import { UserPlus } from "lucide-react";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import {
  canRemoveFromRoster,
  functionsLocked,
  teamListPermissions,
  teamPermissions,
} from "@/lib/team-permissions";
import { PersonCreatePanel } from "@/components/directory/person-create-panel";
import { loadPendingProposals, proposalKey } from "@/lib/remove-from-team";
import { TeamMemberManage } from "@/components/directory/team-member-manage";
import {
  DirectoryForm,
  DirectoryNotice,
} from "@/components/directory/directory-form";
import { TeamPanels } from "@/components/directory/team-panels";
import { AddMembers } from "@/components/directory/add-members";
import { notFound, redirect } from "next/navigation";
import { DirectoryView } from "@/components/directory/directory-view";
import {
  accountLabel,
  directoryRoleLabel,
  type DirectoryAccount,
} from "@/lib/directory-presentation";
import { requireAccess } from "@/lib/auth";
import { loadNavContext } from "@/lib/nav-context";
import { ProgramInvitations } from "@/components/program-invitations";
import { PersonasTabs } from "@/components/personas/personas-tabs";
import { NewTeamSheet } from "@/components/directory/new-team-sheet";
import { PersonasNotices, ROLE_IN_USE } from "@/components/personas/notices";
import { PorAprobar } from "@/components/personas/por-aprobar";
import { PedidosDeAlta } from "@/components/personas/pedidos-de-alta";
import { loadTeamPersonRequests } from "@/lib/team-person-requests";
import { Invitaciones } from "@/components/personas/invitaciones";
import { DeleteForm } from "@/components/directory/delete-form";
import { z } from "zod";
import { TeamMemberRows } from "@/components/directory/team-member-rows";
import { ResponsibleControl } from "@/components/directory/responsible-control";
import { loadPorAprobar } from "@/lib/por-aprobar";
import {
  fichaPath,
  personasTabs,
  resolvePersonasView,
} from "@/lib/personas-tabs";
import {
  accessOptions,
  canInviteProgramAccess,
  type ProgramInviteTeam,
} from "@/lib/program-invites";
import { SubmitButton } from "@/components/submit-button";
import { addTeamMember, setTeamResponsibleForPerson } from "./actions";
import { permissionAsker, permissionRpc } from "@/lib/permission-rpc";
import { readAll } from "@/lib/read-all";

type Person = {
  id: string;
  first_name: string;
  last_name: string;
  active: boolean;
};
type Team = ProgramInviteTeam;
type Role = {
  id: string;
  team_id: string | null;
  name: string;
  active: boolean;
};
type Membership = { id: string; team_id: string; person_id: string };

export const metadata = { title: "Personas y equipos" };

const namingInfo = z.object({
  canName: z.boolean(),
  accounts: z.array(z.string()).optional(),
});

export default async function People({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    ok?: string;
    view?: string;
    team?: string;
    person?: string;
    section?: string;
  }>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const [
    functionsResult,
    peopleResult,
    teamsResult,
    rolesResult,
    membersResult,
    assignResult,
    editResult,
    adminResult,
    contactsResult,
    contactsPermission,
    referencesResult,
    allowed,
    ownProfile,
    params,
  ] = await Promise.all([
    readAll(
      () =>
        a.client
          .from("team_member_roles")
          .select("team_id,person_id,role_id")
          .eq("org_id", a.orgId),
      ["team_id", "person_id", "role_id"],
    ),
    readAll(
      () =>
        a.client
          .from("people")
          .select("id,first_name,last_name,active")
          .eq("org_id", a.orgId)
          .order("first_name"),
      ["id"],
    ),
    readAll(
      () =>
        a.client
          .from("teams")
          .select("id,name,active,area_key,program_managed")
          .eq("org_id", a.orgId)
          .order("name"),
      ["id"],
    ),
    readAll(
      () =>
        a.client
          .from("roles")
          .select("id,team_id,name,active")
          .eq("org_id", a.orgId)
          .order("name"),
      ["id"],
    ),
    readAll(
      () =>
        a.client
          .from("team_memberships")
          .select("id,team_id,person_id")
          .eq("org_id", a.orgId),
      ["id"],
    ),
    permissionRpc(a.client, "has_permission", {
      p_org: a.orgId,
      p_permission: "assign",
      p_team: null,
    }),
    permissionRpc(a.client, "has_permission", {
      p_org: a.orgId,
      p_permission: "edit_roles",
      p_team: null,
    }),
    permissionRpc(a.client, "has_permission", {
      p_org: a.orgId,
      p_permission: "administer",
      p_team: null,
    }),
    readAll(
      () =>
        a.client
          .from("person_contacts")
          .select("person_id,email,phone")
          .eq("org_id", a.orgId),
      ["person_id"],
    ),
    permissionRpc(a.client, "has_permission", {
      p_org: a.orgId,
      p_permission: "manage_contacts",
      p_team: null,
    }),
    a.client.rpc("directory_team_references", { p_org: a.orgId }),
    a.client.rpc("can_view_people", { p_org: a.orgId }),
    a.client
      .from("profiles")
      .select("person_id")
      .eq("org_id", a.orgId)
      .eq("user_id", a.user.id)
      .maybeSingle(),
    searchParams,
  ]);
  if (
    functionsResult.error ||
    peopleResult.error ||
    teamsResult.error ||
    rolesResult.error ||
    membersResult.error ||
    assignResult.error ||
    editResult.error ||
    adminResult.error ||
    contactsPermission.error ||
    ownProfile.error ||
    // directory_team_references raises Forbidden for whoever cannot see people:
    // that is «no access» (the unified 404 below), not a failed load.
    (allowed.data && referencesResult.error)
  )
    throw new Error("No se pudo cargar el directorio.");
  if (allowed.error)
    throw new Error("No se pudo comprobar el acceso a Personas.");
  const contacts = contactsResult.error
    ? []
    : ((contactsResult.data ?? []) as {
        person_id: string;
        email: string | null;
        phone: string | null;
      }[]);
  const mayEditContacts =
    !contactsResult.error && Boolean(contactsPermission.data);
  const people = (peopleResult.data ?? []) as Person[];
  const teams = (teamsResult.data ?? []) as Team[];
  const roles = (rolesResult.data ?? []) as Role[];
  const members = (membersResult.data ?? []) as Membership[];
  const references = (referencesResult.data ?? []) as {
    person_id: string;
    label: string;
  }[];
  const functions = functionsResult.data ?? [];
  const canAdmin = Boolean(adminResult.data);
  // Colabora, Solo ve and Consulta can be left without any tab: then the page
  // does not exist for them, rather than showing an empty list. A tab that a
  // person cannot use is not shown.
  const tabs = personasTabs({ canViewPeople: Boolean(allowed.data), canAdmin });
  const view = resolvePersonasView(params.view, tabs);
  if (!view) notFound();
  // Old «?person=» links open the ficha of that person.
  if (params.person && /^[0-9a-f-]{36}$/.test(params.person))
    redirect(fichaPath(params.person, params.person));
  // ADM-8: the three remaining reads do not depend on each other.
  const [
    permissions,
    listPermissions,
    nav,
    accessResult,
    generalRolesResult,
    proposals,
    personRequests,
    porAprobar,
    naming,
    readable,
  ] = await Promise.all([
    teamPermissions(
      teams,
      // Editing is asked team by team: a global «edit_roles» may come from a
      // faculty that only reaches Programa and its teams.
      { assign: Boolean(assignResult.data), edit: canAdmin },
      (teamId, permission) =>
        permission === "edit_roles"
          ? a.client.rpc("can_edit_roles_in", {
              p_org: a.orgId,
              p_team: teamId,
            })
          : permissionRpc(a.client, "has_permission", {
              p_org: a.orgId,
              p_permission: permission,
              p_team: teamId,
            }),
    ),
    teamListPermissions(teams, false, (teamId) =>
      a.client.rpc("can_edit_team_list", { p_org: a.orgId, p_team: teamId }),
    ),
    loadNavContext(a.client, a.orgId, a.user.id, permissionAsker(a.client)),
    canAdmin
      ? readAll(
          () =>
            a.client
              .from("memberships")
              .select("status,profiles(person_id,approved_at)")
              .eq("org_id", a.orgId),
          ["id"],
        )
      : null,
    a.client.rpc("can_edit_roles_in", { p_org: a.orgId, p_team: null }),
    view === "equipos"
      ? loadPendingProposals(a.client, a.orgId)
      : new Set<string>(),
    view === "personas" && assignResult.data
      ? loadTeamPersonRequests(a.client, a.orgId, null)
      : null,
    canAdmin ? loadPorAprobar(a.client, a.orgId, a.user.id) : null,
    view === "equipos"
      ? Promise.all(
          teams.map(async (t) => {
            const { data } = await a.client.rpc("responsible_naming_info", {
              p_team: t.id,
            });
            return [t.id, namingInfo.safeParse(data)] as const;
          }),
        )
      : [],
    // Which teams this account reads in full (null: the whole church). Of the
    // others only a few rows arrive, and counting them would be wrong. A failed
    // answer leaves the figure out.
    view === "equipos"
      ? Promise.all(
          [null, ...teams.map((t) => t.id)].map(async (team) => {
            const { data } = await permissionRpc(a.client, "has_permission", {
              p_org: a.orgId,
              p_permission: "read_people",
              p_team: team,
            });
            return data === true ? [team] : [];
          }),
        )
      : [],
  ]);
  // The same rules as the database: functions go by «read_people» on the team
  // (policy of `roles`); people, by that permission for the whole church or by
  // belonging to the active team (private.can_view_directory_person).
  const reads = new Set(readable.flat());
  const ownTeams = new Set(nav?.areas.map((area) => area.teamId));
  const readsMembers = (team: Team) =>
    reads.has(null) || (team.active && ownTeams.has(team.id));
  if (generalRolesResult.error)
    throw new Error("No se pudieron verificar los permisos del equipo.");
  const mayEditGeneralRoles = Boolean(generalRolesResult.data);
  const mayAssign = Boolean(assignResult.data);
  const mayEditTeams = Boolean(editResult.data);
  const can = (teamId: string, permission: "assign" | "edit") =>
    Boolean(permissions.find((entry) => entry.id === teamId)?.[permission]);
  // The roster (add and remove people) follows the database's own rule.
  const canList = (teamId: string) =>
    Boolean(listPermissions.find((entry) => entry.id === teamId)?.list);
  // Only the Responsable de Programa gets this panel; the database decides
  // again (private.user_may_invite) when an invitation is created.
  const invitePanel = canInviteProgramAccess(nav) ? (
    <ProgramInvitations
      people={people
        .filter((p) => p.active)
        .map((p) => ({ id: p.id, name: `${p.first_name} ${p.last_name}` }))}
      options={accessOptions(teams)}
    />
  ) : null;
  // Account metadata is consulted only after a server-side admin check. Never
  // fetch Auth identities or emails to decorate a directory visible to leaders.
  const accountRows: { personId: string | null; account: DirectoryAccount }[] =
    [];
  if (accessResult) {
    const { data, error } = accessResult;
    if (error)
      throw new Error("No se pudieron verificar los estados de acceso.");
    for (const m of data ?? []) {
      const profile = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
      accountRows.push({
        personId: profile?.person_id ?? null,
        account: { status: m.status, approved: Boolean(profile?.approved_at) },
      });
    }
  }
  // ADM-5: look-ups by id instead of a scan per person and per team.
  const teamIdSet = new Set(teams.map((t) => t.id));
  const roleName = new Map(roles.map((r) => [r.id, r.name]));
  const contactOf = new Map(contacts.map((c) => [c.person_id, c]));
  const teamsOfPerson = new Map<string, string[]>();
  const memberKeys = new Set<string>();
  const teamHasVisiblePerson = new Set<string>();
  const personIdSet = new Set(people.map((p) => p.id));
  for (const m of members) {
    memberKeys.add(`${m.team_id}:${m.person_id}`);
    if (personIdSet.has(m.person_id)) teamHasVisiblePerson.add(m.team_id);
    if (teamIdSet.has(m.team_id))
      teamsOfPerson.set(m.person_id, [
        ...(teamsOfPerson.get(m.person_id) ?? []),
        m.team_id,
      ]);
  }
  const functionsOfPerson = new Map<string, typeof functions>();
  for (const f of functions)
    functionsOfPerson.set(f.person_id, [
      ...(functionsOfPerson.get(f.person_id) ?? []),
      f,
    ]);
  const referencesOfPerson = new Map<string, typeof references>();
  for (const r of references)
    referencesOfPerson.set(r.person_id, [
      ...(referencesOfPerson.get(r.person_id) ?? []),
      r,
    ]);
  const accountsOfPerson = new Map<string, typeof accountRows>();
  for (const r of accountRows)
    if (r.personId)
      accountsOfPerson.set(r.personId, [
        ...(accountsOfPerson.get(r.personId) ?? []),
        r,
      ]);
  // «Hacer responsable» in the member sheet: the database says, per team, whether
  // this viewer may name (Administración; Programa only where there is no
  // Responsable) and which members have an account to propose to.
  const namingByTeam = new Map<
    string,
    { canName: boolean; accounts: Set<string> }
  >();
  for (const [teamId, parsed] of naming)
    if (parsed.success)
      namingByTeam.set(teamId, {
        canName: parsed.data.canName,
        accounts: new Set(parsed.data.accounts ?? []),
      });
  const responsibles: Record<string, string> = {};
  for (const team of teams) {
    const lead = references.find(
      (r) => r.label === `Responsable · ${team.name}`,
    );
    const person = lead && people.find((p) => p.id === lead.person_id);
    if (person)
      responsibles[team.id] = `${person.first_name} ${person.last_name}`;
  }
  // Coordinación asks the Responsable for a new person of their team; who may
  // add directly (Administración, or the team's own roster rule) just creates.
  const requestTeams =
    !canAdmin && canInviteProgramAccess(nav)
      ? Object.fromEntries(
          teams
            .filter(
              (t) =>
                t.active &&
                t.area_key !== "program" &&
                !canList(t.id) &&
                t.id in responsibles,
            )
            .map((t) => [t.id, responsibles[t.id]!]),
        )
      : {};
  const showDirectory = view === "personas" || view === "equipos";
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Personas y equipos</h1>
        </div>
        {view === "personas" && mayAssign && (
          <div className="directory-add">
            <PersonCreatePanel
              label="Agregar persona"
              icon={<UserPlus size={20} aria-hidden="true" />}
              teams={teams}
              roles={roles}
              canContact={mayEditContacts}
              canAdmin={canAdmin}
              canPrivate={canAdmin}
              requestTeams={requestTeams}
              people={people.map((person) => ({
                id: person.id,
                name: `${person.first_name} ${person.last_name}`,
                email: contactOf.get(person.id)?.email ?? null,
              }))}
            />
          </div>
        )}
      </div>
      {view === "personas" && mayAssign && (
        <Link className="button button-outline" href="/personas/cargar">
          Cargar varias
        </Link>
      )}
      {view === "equipos" && (mayEditTeams || mayEditGeneralRoles) && (
        <Link className="button button-outline" href="/personas/roles">
          Cargar varias funciones
        </Link>
      )}
      <PersonasTabs
        tabs={tabs}
        current={view}
        pending={porAprobar?.count ?? null}
      />
      <PersonasNotices
        // With a team open, its «Roles» say it: never two notices for one thing.
        error={
          params.error === "rol-uso" && params.team ? undefined : params.error
        }
        ok={params.ok}
      />
      {view === "personas" && personRequests && (
        <PedidosDeAlta {...personRequests} responsibles={responsibles} />
      )}
      {view === "por-aprobar" && porAprobar && (
        <PorAprobar data={porAprobar} orgId={a.orgId} />
      )}
      {view === "invitaciones" && canAdmin && (
        <Invitaciones
          client={a.client}
          orgId={a.orgId}
          invite={
            mayAssign ? (
              <PersonCreatePanel
                label="Invitar a alguien"
                teams={teams}
                roles={roles}
                canContact={mayEditContacts}
                canAdmin={canAdmin}
                canPrivate={canAdmin}
                people={people.map((person) => ({
                  id: person.id,
                  name: `${person.first_name} ${person.last_name}`,
                  email: contactOf.get(person.id)?.email ?? null,
                }))}
              />
            ) : null
          }
        />
      )}
      {showDirectory && (
        <>
          <DirectoryNotice />
          {invitePanel}
          {contactsResult.error && (
            <p className="notice error" role="alert">
              No se pudieron cargar los contactos. Por ahora no se pueden
              editar. Reintentá.
            </p>
          )}
          <DirectoryView
            storageScope={`${a.orgId}:${a.user.id}`}
            key={`${view}:${params.team ?? ""}`}
            initialView={view === "equipos" ? "equipos" : "personas"}
            selectedTeam={params.team ?? null}
            people={people.map((person) => ({
              id: person.id,
              name: `${person.first_name} ${person.last_name}`,
              active: person.active,
              teamIds: teamsOfPerson.get(person.id) ?? [],
              roles: [
                ...new Set(
                  (functionsOfPerson.get(person.id) ?? [])
                    .map((f) => roleName.get(f.role_id))
                    .filter((n): n is string => Boolean(n)),
                ),
                ...(referencesOfPerson.get(person.id) ?? []).map((reference) =>
                  directoryRoleLabel(reference.label),
                ),
              ],
              contact: (() => {
                const contact = contactOf.get(person.id);
                // Without that permission a missing row can just be hidden.
                return contact || mayEditContacts ? (
                  <p className="directory-contact">
                    {[contact?.email, contact?.phone]
                      .filter(Boolean)
                      .join(" · ") || "Sin correo ni teléfono"}
                  </p>
                ) : null;
              })(),
              account: canAdmin
                ? accountLabel(
                    (accountsOfPerson.get(person.id) ?? []).map(
                      (r) => r.account,
                    ),
                  )
                : null,
            }))}
            teams={teams.map((team) => ({
              id: team.id,
              name: team.name,
              active: team.active,
              members: readsMembers(team)
                ? members.filter(
                    (m) =>
                      m.team_id === team.id &&
                      people.some((p) => p.id === m.person_id),
                  ).length
                : null,
              roles: reads.has(team.id)
                ? roles.filter((r) => r.team_id === team.id).length
                : null,
              lead: people
                .filter((p) =>
                  (referencesOfPerson.get(p.id) ?? []).some(
                    (r) => r.label === `Responsable · ${team.name}`,
                  ),
                )
                .map((p) => `${p.first_name} ${p.last_name}`)
                .join(", "),
              detail: (
                <TeamPanels
                  key={params.section === "roles" ? "roles" : "members"}
                  initialTab={params.section === "roles" ? "roles" : "members"}
                  management={
                    <>
                      {can(team.id, "edit") && (
                        <details>
                          <summary>Gestionar equipo</summary>
                          <details>
                            <summary>Editar equipo</summary>
                            <DirectoryForm kind="teams" item={team} />
                          </details>
                          <DeleteForm kind="teams" id={team.id} />
                        </details>
                      )}
                    </>
                  }
                  members={
                    <section className="directory-team-section">
                      <h3>Integrantes</h3>
                      <TeamMemberRows
                        team={team.name}
                        items={members
                          .filter((entry) => entry.team_id === team.id)
                          .flatMap((entry) => {
                            const person = people.find(
                              (p) => p.id === entry.person_id,
                            );
                            if (!person) return [];
                            const name = `${person.first_name} ${person.last_name}`;
                            const mine = functions.filter(
                              (f) =>
                                f.team_id === team.id &&
                                f.person_id === person.id,
                            );
                            const naming = namingByTeam.get(team.id);
                            const isResponsible = (
                              referencesOfPerson.get(person.id) ?? []
                            ).some(
                              (r) => r.label === `Responsable · ${team.name}`,
                            );
                            const responsibleControl = naming?.canName ? (
                              <ResponsibleControl
                                teamId={team.id}
                                personId={person.id}
                                teamName={team.name}
                                isResponsible={isResponsible}
                                hasAccount={naming.accounts.has(person.id)}
                                proposed={proposals.has(
                                  proposalKey(team.id, person.id),
                                )}
                              />
                            ) : null;
                            return [
                              {
                                id: entry.id,
                                personId: person.id,
                                name,
                                initials: `${person.first_name[0] ?? ""}${person.last_name[0] ?? ""}`,
                                functions: [
                                  ...new Set(
                                    mine
                                      .map(
                                        (f) =>
                                          roles.find((r) => r.id === f.role_id)
                                            ?.name,
                                      )
                                      .filter((n): n is string => Boolean(n)),
                                  ),
                                ].join(" · "),
                                responsible: isResponsible,
                                inactive: !person.active,
                                manage:
                                  can(team.id, "assign") || canList(team.id) ? (
                                    <TeamMemberManage
                                      teamId={team.id}
                                      personId={person.id}
                                      entryId={entry.id}
                                      roles={roles.filter(
                                        (r) =>
                                          r.team_id === null ||
                                          r.team_id === team.id,
                                      )}
                                      selected={mine.map((f) => f.role_id)}
                                      canAssign={can(team.id, "assign")}
                                      canList={canRemoveFromRoster({
                                        canList: canList(team.id),
                                        canAssign: can(team.id, "assign"),
                                        canAdmin,
                                        isResponsible,
                                      })}
                                      functionsLocked={functionsLocked({
                                        isResponsible,
                                        isSelf:
                                          ownProfile.data?.person_id ===
                                          person.id,
                                        canAdmin,
                                      })}
                                      proposed={proposals.has(
                                        proposalKey(team.id, person.id),
                                      )}
                                      responsibleControl={responsibleControl}
                                    />
                                  ) : (
                                    responsibleControl
                                  ),
                              },
                            ];
                          })}
                      />
                      {!teamHasVisiblePerson.has(team.id) && (
                        <p className="muted">
                          Sin integrantes visibles para tu cuenta.
                        </p>
                      )}
                      {canList(team.id) && (
                        <AddMembers
                          teamId={team.id}
                          teamName={team.name}
                          people={people.map((p) => ({
                            id: p.id,
                            name: `${p.first_name} ${p.last_name}`,
                            active: p.active,
                            member: memberKeys.has(`${team.id}:${p.id}`),
                          }))}
                        >
                          <details>
                            <summary>Agregar integrante</summary>
                            <form
                              action={addTeamMember}
                              className="editor-fields"
                            >
                              <RequiredLegend />
                              <input
                                type="hidden"
                                name="teamId"
                                value={team.id}
                              />
                              <label className="field">
                                <RequiredLabel>
                                  Persona para agregar
                                </RequiredLabel>
                                <select
                                  name="personId"
                                  required
                                  defaultValue=""
                                >
                                  <option value="" disabled>
                                    Elegí una persona
                                  </option>
                                  {people
                                    .filter(
                                      (p) =>
                                        p.active &&
                                        !memberKeys.has(`${team.id}:${p.id}`),
                                    )
                                    .map((p) => (
                                      <option key={p.id} value={p.id}>
                                        {p.first_name} {p.last_name}
                                      </option>
                                    ))}
                                </select>
                              </label>
                              <SubmitButton>Agregar al equipo</SubmitButton>
                            </form>
                          </details>
                        </AddMembers>
                      )}
                    </section>
                  }
                  roles={
                    <section className="directory-team-section">
                      {params.error === "rol-uso" && (
                        <p role="alert" className="notice error">
                          {ROLE_IN_USE}
                        </p>
                      )}
                      <h3>Funciones del equipo</h3>
                      <ul className="directory-list">
                        {roles
                          .filter((role) => role.team_id === team.id)
                          .map((role) => (
                            <li key={role.id} className="directory-team-member">
                              <span>
                                <strong>{role.name}</strong>
                                {!role.active && (
                                  <small className="muted">
                                    Función inactiva
                                  </small>
                                )}
                              </span>
                              {can(team.id, "edit") && (
                                <details>
                                  <summary>Gestionar función</summary>
                                  <details>
                                    <summary>Editar función</summary>
                                    <DirectoryForm
                                      kind="roles"
                                      item={role}
                                      teamId={team.id}
                                    />
                                  </details>
                                  <DeleteForm
                                    kind="roles"
                                    id={role.id}
                                    teamId={team.id}
                                  />
                                </details>
                              )}
                            </li>
                          ))}
                      </ul>
                      {!roles.some((r) => r.team_id === team.id) && (
                        <p className="muted">
                          {reads.has(null) || reads.has(team.id)
                            ? "Sin funciones definidas."
                            : "No podés ver las funciones de este equipo."}
                        </p>
                      )}
                      {can(team.id, "edit") && (
                        <details>
                          <summary>Agregar función</summary>
                          <DirectoryForm kind="roles" teamId={team.id} />
                        </details>
                      )}
                    </section>
                  }
                />
              ),
            }))}
            addPerson={null}
            addTeam={
              mayEditTeams ? (
                <NewTeamSheet home="personas" canRoles={mayEditGeneralRoles} />
              ) : null
            }
            generalRoles={
              <>
                {roles.some((role) => role.team_id === null) && (
                  <section>
                    <h3>Funciones generales</h3>
                    <ul className="directory-list">
                      {roles
                        .filter((role) => role.team_id === null)
                        .map((role) => (
                          <li key={role.id}>
                            <strong>{role.name}</strong>
                            {!role.active && " (inactiva)"}
                            {mayEditGeneralRoles && (
                              <details>
                                <summary>Gestionar función general</summary>
                                <details>
                                  <summary>Editar función</summary>
                                  <DirectoryForm
                                    kind="roles"
                                    item={role}
                                    teamId={null}
                                  />
                                </details>
                                <DeleteForm kind="roles" id={role.id} />
                              </details>
                            )}
                          </li>
                        ))}
                    </ul>
                  </section>
                )}
                {mayEditGeneralRoles && (
                  <details>
                    <summary>Agregar función general</summary>
                    <DirectoryForm kind="roles" teamId={null} />
                  </details>
                )}
              </>
            }
          />
        </>
      )}
    </>
  );
}
