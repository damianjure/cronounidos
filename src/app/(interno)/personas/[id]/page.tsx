import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { teamPermissions } from "@/lib/team-permissions";
import { ContactForm } from "@/components/directory/contact-form";
import { DirectoryForm } from "@/components/directory/directory-form";
import { DeleteForm } from "@/components/directory/delete-form";
import { TeamFunctionsForm } from "@/components/directory/team-functions-form";
import { AccessBlock } from "@/components/personas/access-block";
import { PersonasNotices } from "@/components/personas/notices";
import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { fichaPath, withFlag } from "@/lib/personas-tabs";
import { accountLabel } from "@/lib/directory-presentation";
import { PersonSheetRows } from "@/components/directory/person-sheet-rows";
import { addTeamMember, removeTeamMember } from "../actions";

export const metadata = { title: "Ficha de persona" };

const REMOVE_FROM_TEAM_NOTE =
  "Se quitan sus asignaciones futuras de este equipo y se avisa al Responsable y a Coordinación. Conserva su cuenta y sus otros equipos.";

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
    a.client.rpc("has_permission", {
      p_org: a.orgId,
      p_permission: permission,
      p_team: team,
    });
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
    <Link className="button button-outline" href="/personas?view=personas">
      Volver a personas
    </Link>
  );

  if (query.cuenta === "1") {
    if (!canAdmin) notFound();
    const linked = await a.client
      .from("profiles")
      .select("person_id")
      .eq("org_id", a.orgId)
      .eq("user_id", id)
      .maybeSingle();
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
    return (
      <>
        <div className="page-heading">
          <h1>Cuenta sin persona vinculada</h1>
          {back}
        </div>
        {flags}
        <AccessBlock
          client={a.client}
          orgId={a.orgId}
          viewerId={a.user.id}
          userId={id}
          returnTo={fichaPath(null, id)}
        />
      </>
    );
  }

  if (!canView && !canAdmin) notFound();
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
  ] = await Promise.all([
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
  ]);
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
  const permissions = await teamPermissions(
    teams,
    { assign: mayAssign, edit: Boolean(editResult.data) },
    (teamId, permission) => rpc(permission, teamId),
  );
  const canAssign = (teamId: string) =>
    Boolean(permissions.find((entry) => entry.id === teamId)?.assign);
  const teamOf = new Map(teams.map((t) => [t.id, t]));
  const memberOf = new Set(memberships.map((m) => m.team_id));
  const joinable = teams.filter(
    (t) => t.active && !memberOf.has(t.id) && canAssign(t.id),
  );
  // The account of this person (Admin only): never read for anyone else.
  let account: { userId: string; status: string; approved: boolean } | null =
    null;
  if (canAdmin) {
    const profiles = await a.client
      .from("profiles")
      .select("user_id,approved_at")
      .eq("org_id", a.orgId)
      .eq("person_id", id);
    if (profiles.error) throw new Error("No se pudo cargar la ficha.");
    const ids = (profiles.data ?? []).map((p) => p.user_id as string);
    const accounts = ids.length
      ? await a.client
          .from("memberships")
          .select("user_id,status")
          .eq("org_id", a.orgId)
          .in("user_id", ids)
          .neq("status", "deleted")
      : { data: [], error: null };
    if (accounts.error) throw new Error("No se pudo cargar la ficha.");
    const first = accounts.data?.[0];
    if (first)
      account = {
        userId: first.user_id as string,
        status: first.status as string,
        approved: Boolean(
          profiles.data?.find((p) => p.user_id === first.user_id)?.approved_at,
        ),
      };
  }
  const name = `${person.first_name} ${person.last_name}`;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{name}</h1>
          <p className="muted">
            {person.active ? "Persona activa" : "Persona inactiva"}
            {canAdmin &&
              ` · ${accountLabel(account ? [{ status: account.status, approved: account.approved }] : [])}`}
          </p>
        </div>
        {back}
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
                      content: <DirectoryForm kind="people" item={person} />,
                    },
                    {
                      id: "eliminar",
                      label: "Eliminar persona",
                      title: "Eliminar persona",
                      danger: true,
                      content: <DeleteForm kind="people" id={person.id} bare />,
                    },
                  ]
                : []),
            ]}
          />
        </section>
      )}
      <section className="panel personas-block" aria-label="Equipos y rol">
        <h2>Equipos y rol</h2>
        <p className="muted">El rol no da permisos.</p>
        {(memberships.length > 0 || joinable.length > 0) && (
          <PersonSheetRows
            rows={[
              ...memberships.flatMap((entry) => {
                const team = teamOf.get(entry.team_id);
                if (!team) return [];
                const mine = functions.filter((f) => f.team_id === team.id);
                return [
                  {
                    id: `equipo-${entry.id}`,
                    label: team.name,
                    detail:
                      mine
                        .map((f) => roles.find((r) => r.id === f.role_id)?.name)
                        .filter(Boolean)
                        .join(" · ") || "Integrante sin funciones habituales",
                    title: team.name,
                    content: canAssign(team.id) ? (
                      <>
                        <TeamFunctionsForm
                          teamId={team.id}
                          personId={person.id}
                          roles={roles.filter(
                            (r) => r.team_id === null || r.team_id === team.id,
                          )}
                          selected={mine.map((f) => f.role_id)}
                        />
                        <ConfirmForm
                          action={removeTeamMember}
                          confirm={{
                            title: "¿Quitar del equipo?",
                            description: REMOVE_FROM_TEAM_NOTE,
                            confirmLabel: "Quitar del equipo",
                          }}
                        >
                          <input type="hidden" name="id" value={entry.id} />
                          <input type="hidden" name="teamId" value={team.id} />
                          <SubmitButton variant="ghost">
                            Quitar del equipo
                          </SubmitButton>
                          <p className="muted">{REMOVE_FROM_TEAM_NOTE}</p>
                        </ConfirmForm>
                        <p>
                          <Link href={`/personas?view=equipos&team=${team.id}`}>
                            Ver el equipo
                          </Link>
                        </p>
                      </>
                    ) : undefined,
                  },
                ];
              }),
              ...(joinable.length > 0
                ? [
                    {
                      id: "agregar-equipo",
                      label: "Agregar a un equipo",
                      title: "Agregar a un equipo",
                      content: (
                        <form action={addTeamMember} className="editor-fields">
                          <input
                            type="hidden"
                            name="personId"
                            value={person.id}
                          />
                          <label className="field">
                            Equipo
                            <select name="teamId" required defaultValue="">
                              <option value="" disabled>
                                Elegí un equipo
                              </option>
                              {joinable.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <SubmitButton>Agregar al equipo</SubmitButton>
                        </form>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )}
        {!memberships.length && <p className="muted">Sin equipo visible.</p>}
      </section>
      {canAdmin &&
        (account ? (
          <AccessBlock
            client={a.client}
            orgId={a.orgId}
            viewerId={a.user.id}
            userId={account.userId}
            returnTo={fichaPath(person.id, account.userId)}
          />
        ) : (
          <section className="panel personas-block" aria-label="Acceso">
            <h2>Acceso</h2>
            <p className="muted">Sin cuenta vinculada.</p>
          </section>
        ))}
    </>
  );
}
