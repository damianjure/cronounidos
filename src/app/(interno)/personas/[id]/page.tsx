import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import {
  functionsLocked,
  teamListPermissions,
  teamPermissions,
} from "@/lib/team-permissions";
import { ContactForm } from "@/components/directory/contact-form";
import { DirectoryForm } from "@/components/directory/directory-form";
import { DeleteForm } from "@/components/directory/delete-form";
import { warm } from "@/components/meeting/warm-tabs";
import { AccessBlock, loadAccess } from "@/components/personas/access-block";
import {
  PersonTeams,
  type PersonAccount,
} from "@/components/personas/person-teams";
import {
  PersonPrivateBlock,
  PersonWithoutAccount,
} from "@/components/personas/person-private";
import { PersonasNotices } from "@/components/personas/notices";
import {
  PersonLink,
  type PersonLinkTarget,
} from "@/components/invitaciones/person-link";
import { InvitationList, type LinkRow } from "@/components/team-invitations";
import { memberLinkState } from "@/lib/invitations";
import { personInvitationLine } from "@/lib/person-invitation";
import { readPersonPrivate } from "@/lib/person-private";
import { fichaPath, withFlag } from "@/lib/personas-tabs";
import { accountLabel } from "@/lib/directory-presentation";
import { PersonSheetRows } from "@/components/directory/person-sheet-rows";
import { permissionRpc } from "@/lib/permission-rpc";
import { loadPendingProposals, proposalKey } from "@/lib/remove-from-team";

export const metadata = { title: "Ficha de persona" };

// The long explanations of the sheet, once and folded. Suspending and deleting
// are only explained where the account controls are shown.
function SheetHelp({
  account,
  privateData,
  invited = false,
}: {
  account: boolean;
  /** Whether the birthday is shown, alone or with the note. */
  privateData?: "birthday" | "both";
  invited?: boolean;
}) {
  return (
    <details className="page-help">
      <summary>Cómo funciona</summary>
      <dl className="facts">
        <dt>Funciones</dt>
        <dd>Dicen qué hace en el equipo y no dan permisos.</dd>
        {privateData === "both" && (
          <>
            <dt>Cumpleaños y nota</dt>
            <dd>
              Los ven y corrigen Admin, el Coordinador de reunión y los
              Responsables de sus equipos. La persona no ve la nota. Si carga su
              cumpleaños en Mi cuenta, vale ese y el año lo ve solo Admin.
            </dd>
          </>
        )}
        {privateData === "birthday" && (
          <>
            <dt>Cumpleaños</dt>
            <dd>Si lo cargás en Mi cuenta, vale ese.</dd>
          </>
        )}
        {invited && (
          <>
            <dt>Invitación</dt>
            <dd>
              Que figure enviada no asegura que el correo haya llegado. Renovar
              no manda otro correo.
            </dd>
          </>
        )}
        {account && (
          <>
            <dt>Suspender</dt>
            <dd>
              Sus asignaciones futuras quedan para revisión y no cuentan como
              confirmadas. Se avisa a los Responsables y a Coordinación.
            </dd>
            <dt>Eliminar cuenta</dt>
            <dd>
              No podrá ingresar y se borran correo, teléfono, fecha de
              nacimiento, foto y nombre de la cuenta. Si también está en otra
              organización, solo sale de esta.
            </dd>
          </>
        )}
      </dl>
    </details>
  );
}

// One ficha per person, with three blocks: Contacto, Equipos y rol, Acceso.
// An account that is not linked to a person yet opens by its user id
// («?cuenta=1») and shows only «Acceso». Who sees what is decided by the same
// reads as the people list; every action is checked again by its own function.
export default async function Ficha({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const query = await searchParams;
  const rpc = (permission: string, team: string | null = null) =>
    permissionRpc(a.client, "has_permission", {
      p_org: a.orgId,
      p_permission: permission,
      p_team: team,
    });
  const asAccount = query.cuenta === "1";
  // Asked next to the permission, not after it: the database already limits
  // each read to what this viewer may see, and nothing is drawn without it.
  const readSheet = () =>
    Promise.all([
      a.client
        .from("people")
        .select("id,first_name,last_name,active")
        .eq("org_id", a.orgId)
        .eq("id", id)
        .maybeSingle(),
      a.client
        .from("teams")
        .select("id,name,active,area_key")
        .eq("org_id", a.orgId)
        .order("name"),
      a.client
        .from("roles")
        .select("id,team_id,name,active")
        .eq("org_id", a.orgId)
        .order("name"),
      a.client
        .from("team_memberships")
        .select("id,team_id,person_id")
        .eq("org_id", a.orgId)
        .eq("person_id", id),
      a.client
        .from("team_member_roles")
        .select("team_id,person_id,role_id")
        .eq("org_id", a.orgId)
        .eq("person_id", id),
      a.client
        .from("person_contacts")
        .select("email,phone")
        .eq("org_id", a.orgId)
        .eq("person_id", id)
        .maybeSingle(),
      rpc("assign"),
      rpc("edit_roles"),
      rpc("manage_contacts"),
      readPersonPrivate(a.client, a.orgId, id),
    ]);
  const sheetRead = asAccount ? null : readSheet();
  if (sheetRead) warm(sheetRead);
  const [viewResult, adminResult] = await Promise.all([
    a.client.rpc("can_view_people", { p_org: a.orgId }),
    rpc("administer"),
  ]);
  if (viewResult.error || adminResult.error)
    throw new Error("No se pudo comprobar el acceso a Personas.");
  const canAdmin = Boolean(adminResult.data);
  const canView = Boolean(viewResult.data);
  const flags = <PersonasNotices error={query.error} ok={query.ok} />;
  const back = (
    <Link className="back-link" href="/personas?view=personas">
      <ChevronLeft size={18} aria-hidden="true" />
      Personas
    </Link>
  );

  if (!sheetRead) {
    if (!canAdmin) notFound();
    const [linked, member] = await Promise.all([
      a.client
        .from("profiles")
        .select("person_id")
        .eq("org_id", a.orgId)
        .eq("user_id", id)
        .maybeSingle(),
      // Through the membership: an unlinked profile has no organization yet.
      a.client
        .from("memberships")
        .select("status,rejected_at,profiles(display_name)")
        .eq("org_id", a.orgId)
        .eq("user_id", id)
        .maybeSingle(),
    ]);
    if (linked.error) throw new Error("No se pudo cargar la ficha.");
    // Linked meanwhile: the ficha of the person, keeping the notice.
    if (linked.data?.person_id) {
      const flag = query.error
        ? `error=${query.error}`
        : query.ok
          ? `ok=${query.ok}`
          : "";
      const path = fichaPath(linked.data.person_id, id);
      redirect(flag ? withFlag(path, flag) : path);
    }
    const typed = (
      member.data?.profiles as unknown as { display_name: string | null } | null
    )?.display_name?.trim();
    const name = typed === "Nueva cuenta" ? undefined : typed;
    return (
      <>
        {back}
        <div className="page-heading">
          <div>
            <h1>{name || "Cuenta sin persona vinculada"}</h1>
            {name && (
              <p className="muted">
                {member.data?.status === "pending" || member.data?.rejected_at
                  ? "Entró sin invitación"
                  : "Sin persona vinculada"}
              </p>
            )}
          </div>
        </div>
        {flags}
        <AccessBlock
          client={a.client}
          orgId={a.orgId}
          viewerId={a.user.id}
          userId={id}
          returnTo={fichaPath(null, id)}
        />
        <SheetHelp account />
      </>
    );
  }

  if (!canView && !canAdmin) notFound();
  // The account of this person (Admin only): never read for anyone else.
  const readAccount = async () => {
    if (!canAdmin) return null;
    const profiles = await a.client
      .from("profiles")
      .select("user_id,approved_at")
      .eq("org_id", a.orgId)
      .eq("person_id", id);
    if (profiles.error) throw new Error("No se pudo cargar la ficha.");
    const ids = (profiles.data ?? []).map((p) => p.user_id as string);
    if (!ids.length) return null;
    const accounts = await a.client
      .from("memberships")
      .select("user_id,status,rejected_at")
      .eq("org_id", a.orgId)
      .in("user_id", ids)
      .neq("status", "deleted");
    if (accounts.error) throw new Error("No se pudo cargar la ficha.");
    const first = accounts.data?.[0];
    if (!first) return null;
    return {
      userId: first.user_id as string,
      status: first.status as string,
      rejected: Boolean(first.rejected_at),
      approved: Boolean(
        profiles.data?.find((p) => p.user_id === first.user_id)?.approved_at,
      ),
    };
  };
  const accountRead = readAccount();
  const accessRead = accountRead.then(
    (found) => found && loadAccess(a.client, a.orgId, found.userId),
  );
  // «Enlace para esta persona» (Admin, record without account): who it may be
  // made for, and the ones still open. A failed read only hides them.
  const linksRead = accountRead.then(async (found) =>
    canAdmin && !found
      ? Promise.all([
          a.client.rpc("person_link_targets", {
            p_org: a.orgId,
            p_people: [id],
          }),
          a.client
            .from("member_invite_links")
            .select(
              "id,created_at,expires_at,cancelled_at,redeemed_at,reference",
            )
            .eq("org_id", a.orgId)
            .eq("person_id", id)
            .order("created_at", { ascending: false }),
        ])
      : ([null, null] as const),
  );
  for (const read of [accountRead, accessRead, linksRead]) warm(read);
  const [
    personResult,
    teamsResult,
    rolesResult,
    membersResult,
    functionsResult,
    contactResult,
    assignResult,
    editResult,
    contactsPermission,
    privateRead,
  ] = await sheetRead;
  if (
    personResult.error ||
    teamsResult.error ||
    rolesResult.error ||
    membersResult.error ||
    functionsResult.error ||
    assignResult.error ||
    editResult.error ||
    contactsPermission.error
  )
    throw new Error("No se pudo cargar la ficha.");
  const person = personResult.data;
  if (!person) notFound();
  const teams = teamsResult.data ?? [];
  const roles = rolesResult.data ?? [];
  const memberships = membersResult.data ?? [];
  const functions = functionsResult.data ?? [];
  const contact = contactResult.error ? null : contactResult.data;
  const mayAssign = Boolean(assignResult.data);
  const mayEditContacts = Boolean(contactsPermission.data);
  // Four independent questions about the same person: one round.
  const [permissions, listPermissions, [referencesResult, ownResult], account] =
    await Promise.all([
      teamPermissions(
        teams,
        { assign: mayAssign, edit: Boolean(editResult.data) },
        (teamId, permission) => rpc(permission, teamId),
      ),
      // The team list (add and remove this person) follows the database's own
      // rule. «Asignar» of the organization does not answer it: a faculty's
      // derived «asignar» is not a roster right, so ask per team.
      teamListPermissions(teams, false, (teamId) =>
        a.client.rpc("can_edit_team_list", { p_org: a.orgId, p_team: teamId }),
      ),
      // Who leads which team, for the functions only that person or
      // Administración change. Administración needs neither read.
      canAdmin
        ? [null, null]
        : Promise.all([
            a.client.rpc("directory_team_references", { p_org: a.orgId }),
            a.client
              .from("profiles")
              .select("person_id")
              .eq("org_id", a.orgId)
              .eq("user_id", a.user.id)
              .maybeSingle(),
          ]),
      accountRead,
    ]);
  const canAssign = (teamId: string) =>
    Boolean(permissions.find((entry) => entry.id === teamId)?.assign);
  const canEditList = (teamId: string) =>
    Boolean(listPermissions.find((entry) => entry.id === teamId)?.list);
  if (referencesResult?.error || ownResult?.error)
    throw new Error("No se pudo cargar la ficha.");
  const leads = new Set(
    ((referencesResult?.data ?? []) as { person_id: string; label: string }[])
      .filter((r) => r.person_id === person.id)
      .map((r) => r.label),
  );
  const locked = (teamId: string) =>
    functionsLocked({
      isResponsible: leads.has(
        `Responsable · ${teams.find((t) => t.id === teamId)?.name}`,
      ),
      isSelf: ownResult?.data?.person_id === person.id,
      canAdmin,
    });
  const [[targetsRead, personLinksRead], access, proposals] = await Promise.all(
    [
      linksRead,
      accessRead,
      memberships.some((m) => canEditList(m.team_id))
        ? loadPendingProposals(a.client, a.orgId)
        : new Set<string>(),
    ],
  );
  // The account's role in each team (Admin only: nobody else can read it).
  const roleRows = access?.[3];
  if (roleRows?.error) throw new Error("No se pudo cargar la ficha.");
  const teamAccount: PersonAccount | null = account && {
    userId: account.userId,
    editable: account.status === "approved",
    roles: Object.fromEntries(
      (roleRows?.data ?? []).map((r) => [r.team_id, r.level]),
    ),
  };
  const linkTargets = (targetsRead?.data ?? []) as PersonLinkTarget[];
  const day = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
  const openLinks: LinkRow[] = (personLinksRead?.data ?? [])
    .map((l) => ({
      id: l.id as string,
      state: memberLinkState(l),
      createdAt: day(l.created_at as string),
      until: day(l.expires_at as string),
      reference: l.reference as string | null,
    }))
    .filter((l) => l.state === "pending");
  // Whoever is not in the audience gets no section. When the read fails nobody
  // knows, so only who surely is in it is told.
  const sheet = privateRead.state === "ready" ? privateRead.data : null;
  const privateFailed =
    privateRead.state === "failed" &&
    (canAdmin ||
      mayEditContacts ||
      Boolean(contact) ||
      memberships.some((m) => canEditList(m.team_id)));
  const invitation =
    sheet &&
    personInvitationLine(sheet.invitation, {
      linkListed: openLinks.length > 0,
    });
  // With an approved account the ficha is the unified one: roles live in
  // «Equipos» and «Eliminar persona» sits next to «Eliminar cuenta».
  const unified = account?.status === "approved";
  const deletePerson = <DeleteForm kind="people" id={person.id} bare />;
  const name = `${person.first_name} ${person.last_name}`;
  return (
    <>
      {back}
      <div className="page-heading">
        <div>
          <h1>{name}</h1>
          <p className="muted">
            {person.active ? "Activa" : "Inactiva"}
            {canAdmin && ` · ${accountLabel(account ? [account] : [])}`}
          </p>
        </div>
      </div>
      {flags}
      {(contact || mayEditContacts || mayAssign) && (
        <section className="panel personas-block" aria-label="Contacto">
          <h2>Contacto</h2>
          {contact && (
            <dl className="facts">
              <dt>Correo</dt>
              <dd>{contact.email ?? "Sin cargar"}</dd>
              <dt>Teléfono</dt>
              <dd>{contact.phone ?? "Sin cargar"}</dd>
            </dl>
          )}
          <PersonSheetRows
            rows={[
              ...(mayEditContacts
                ? [
                    {
                      id: "contacto",
                      label: "Editar contacto",
                      title: "Editar contacto",
                      content: (
                        <ContactForm
                          key={person.id}
                          personId={person.id}
                          email={contact?.email ?? null}
                          phone={contact?.phone ?? null}
                        />
                      ),
                    },
                  ]
                : []),
              ...(mayAssign
                ? [
                    {
                      id: "persona",
                      label: "Editar persona",
                      title: "Editar persona",
                      content: (
                        <DirectoryForm
                          kind="people"
                          item={person}
                          canDeactivate={canAdmin}
                        />
                      ),
                    },
                    // Only Administración deletes a person.
                    ...(unified || !canAdmin
                      ? []
                      : [
                          {
                            id: "eliminar",
                            label: "Eliminar persona",
                            title: "Eliminar persona",
                            danger: true,
                            content: deletePerson,
                          },
                        ]),
                  ]
                : []),
            ]}
          />
        </section>
      )}
      {(sheet || privateFailed) && (
        <PersonPrivateBlock
          key={person.id}
          personId={person.id}
          firstName={person.first_name}
          data={sheet}
        />
      )}
      <PersonTeams
        personId={person.id}
        teams={teams}
        roles={roles}
        memberships={memberships}
        functions={functions}
        canAssign={canAssign}
        canEditList={canEditList}
        functionsLocked={locked}
        proposedIn={(teamId) => proposals.has(proposalKey(teamId, person.id))}
        account={teamAccount}
      />
      {canAdmin && account ? (
        <AccessBlock
          client={a.client}
          orgId={a.orgId}
          viewerId={a.user.id}
          userId={account.userId}
          returnTo={fichaPath(person.id, account.userId)}
          deletePerson={unified && mayAssign ? deletePerson : undefined}
          read={access ? Promise.resolve(access) : undefined}
        />
      ) : (
        (canAdmin || invitation) && (
          <PersonWithoutAccount line={invitation}>
            {canAdmin && <PersonLink personName={name} targets={linkTargets} />}
          </PersonWithoutAccount>
        )
      )}
      <InvitationList invitations={[]} links={openLinks} />
      <SheetHelp
        account={canAdmin && Boolean(account)}
        privateData={sheet ? (sheet.own ? "birthday" : "both") : undefined}
        invited={Boolean(invitation?.manage)}
      />
    </>
  );
}
