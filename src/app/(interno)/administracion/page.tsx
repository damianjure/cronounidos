import { nameCollisions } from "@/lib/account-labels";
import { loadTeamRequestInbox } from "@/lib/team-request-inbox";
import { TeamRequestInbox } from "@/components/team-request-inbox";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { initials } from "@/lib/avatar";
import { avatarUrls } from "@/lib/profile-photo";
import { birthdayLabel } from "@/lib/profile";
import Link from "next/link";
import {
  DirectoryRequestControls,
  InvitationActions,
} from "@/components/directory/access-forms";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import {
  DELIVERY_NOTE,
  emailInvitationState,
  stateLabel,
} from "@/lib/invitations";
import { InvitationHistory } from "@/components/invitation-history";
import { historyRows } from "@/lib/invitation-history";
import { ApproveRoleFields } from "@/components/admin/approve-role-fields";
import { AdminTabs, AdminViews } from "@/components/admin/admin-tabs";
import {
  approveMember,
  linkPerson,
  suspendMember,
  grantPermission,
  revokePermission,
} from "./actions";
export const metadata = { title: "Administración" };

export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const { data: allowed, error: permError } = await a.client.rpc(
    "has_permission",
    { p_org: a.orgId, p_permission: "administer", p_team: null },
  );
  if (permError) throw new Error("No se pudieron verificar los permisos.");
  if (!allowed) notFound();
  const requestsResult = await a.client
    .from("directory_access_requests")
    .select(
      "id,person_id,email,requested_role,special_role,area_levels,team_id,status,user_id,people(first_name,last_name)",
    )
    .eq("org_id", a.orgId)
    .order("id");
  if (requestsResult.error)
    throw new Error(
      "No se pudieron consultar las solicitudes de acceso del directorio.",
    );
  const accessRequests = requestsResult.data ?? [];
  // Expiry and how each invitation was decided. Decoration: a failed read just
  // hides these lines (and a database without the columns yet keeps working).
  const inviteExtrasResult = await a.client
    .from("directory_access_requests")
    .select("id,approved_via,approved_at,expires_at")
    .eq("org_id", a.orgId);
  const invitationExtras = new Map(
    (inviteExtrasResult.error ? [] : (inviteExtrasResult.data ?? [])).map(
      (r) => [
        r.id as string,
        r as {
          approved_via: string | null;
          approved_at: string | null;
          expires_at: string | null;
        },
      ],
    ),
  );
  const dayLabel = (iso: string) =>
    iso.slice(0, 10).split("-").reverse().join("/");
  const { data, error } = await a.client
    .from("memberships")
    .select("id,user_id,status,profiles(display_name,email)")
    .eq("org_id", a.orgId)
    .eq("status", "pending");
  if (error) throw new Error("No se pudieron consultar las solicitudes.");
  // Phone, birthday and photo of the people asking for access. Decoration: a
  // failed read (or a database without these columns yet) just hides them.
  const extrasResult = await a.client
    .from("profiles")
    .select("user_id,phone,birth_date,avatar_path")
    .in(
      "user_id",
      (data ?? []).map((m) => m.user_id),
    );
  const extras = new Map(
    (extrasResult.error ? [] : (extrasResult.data ?? [])).map((p) => [
      p.user_id as string,
      p as {
        phone: string | null;
        birth_date: string | null;
        avatar_path: string | null;
      },
    ]),
  );
  const photos = await avatarUrls(
    a.client,
    [...extras.values()].map((e) => e.avatar_path),
  );
  const { data: teams, error: teamsError } = await a.client
    .from("teams")
    .select("id,name,active")
    .eq("org_id", a.orgId);
  if (teamsError) throw new Error("No se pudieron consultar los equipos.");
  // Archived teams keep their name for old requests and grants, but cannot be
  // chosen in a new approval or permission.
  const activeTeams = (teams ?? []).filter((t) => t.active);
  const [
    { data: members, error: membersError },
    { data: people, error: peopleError },
    { data: grants, error: grantsError },
  ] = await Promise.all([
    a.client
      .from("memberships")
      .select("user_id,status,profiles(display_name,person_id,email)")
      .eq("org_id", a.orgId)
      .not("status", "in", "(pending,deleted)"),
    a.client
      .from("people")
      .select("id,first_name,last_name")
      .eq("org_id", a.orgId),
    a.client
      .from("permission_grants")
      .select("id,subject_user_id,permission,team_id,source")
      .eq("org_id", a.orgId),
  ]);
  if (membersError || peopleError || grantsError)
    throw new Error("No se pudieron cargar los accesos.");
  const teamRequests = await loadTeamRequestInbox(a.client, a.orgId, null);
  // E16: invitation history (a failed read shows the empty state, never blocks).
  const history = historyRows.safeParse(
    (await a.client.rpc("invitation_history", { p_org: a.orgId })).data ?? [],
  );
  const params = await searchParams;
  // On a phone the page shows one task at a time; on desktop every section stays.
  const views = ["solicitudes", "cuentas", "invitar"] as const;
  type View = (typeof views)[number];
  const view: View = views.includes(params.vista as View)
    ? (params.vista as View)
    : "solicitudes";
  const section = (name: View) => ({
    className: "admin-view",
    "data-view": name,
    "data-active": view === name,
  });
  // Two accounts may share a visible name: the e-mail tells them apart.
  const sharedName = nameCollisions(
    (members ?? []).map((m) => ({
      name: (m.profiles as unknown as { display_name: string | null } | null)
        ?.display_name,
    })),
  );
  const pendingMembers = (data ?? []).filter(
    (m) =>
      !accessRequests.some(
        (r) => r.user_id === m.user_id && r.status !== "approved",
      ),
  );
  const pendingCount =
    pendingMembers.length +
    teamRequests.rows.length +
    accessRequests.filter((r) => ["pending", "needs_review"].includes(r.status))
      .length;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Accesos al equipo</h1>
          <p className="muted">Aprobá cuentas y asigná permisos iniciales.</p>
        </div>
      </div>
      <AdminTabs current="accesos" />
      <AdminViews
        current={view}
        pending={pendingCount}
        accounts={members?.length ?? 0}
      />
      {/* An empty inbox says nothing the account requests below do not, and
          would push them down: it appears only with rows or an error. */}
      {(teamRequests.error || teamRequests.rows.length > 0) && (
        <div {...section("solicitudes")}>
          <TeamRequestInbox {...teamRequests} />
        </div>
      )}
      {params.error === "derivado" ? (
        <p role="alert" className="notice error">
          Ese permiso viene del cargo de área de la persona. Cambialo en su
          ficha, no acá.
        </p>
      ) : params.error === "ultimo-admin" ? (
        <p role="alert" className="notice error">
          No se puede quitar el último permiso de administración: dejá a otra
          persona aprobada como administradora y volvé a intentar.
        </p>
      ) : (
        params.error && (
          <p role="alert" className="notice error">
            No se completó la operación ({params.error}). Revisá los datos y la
            configuración.
            {["membresia", "membresia-huerfana"].includes(params.error) &&
              " No se pudo verificar la membresía. La cuenta de Auth se conservó por seguridad: revisá su membresía en Supabase antes de reintentar. No elimines una cuenta preexistente."}
          </p>
        )
      )}
      {params.ok && (
        <p role="status" className="notice">
          Operación completada.
        </p>
      )}
      <div className="grid">
        <div {...section("solicitudes")}>
          <section className="panel">
            <h2>Solicitudes pendientes</h2>
            <p className="muted">
              Aprobar da acceso a la aplicación y agrega los permisos del perfil
              elegido; no quita permisos anteriores. No te pone en ningún
              equipo: eso se asigna aparte.
            </p>
            <ul className="member-list">
              {pendingMembers.map((m) => {
                const name =
                  (m.profiles as unknown as { display_name: string } | null)
                    ?.display_name || m.user_id;
                const extra = extras.get(m.user_id);
                return (
                  <li key={m.id}>
                    <div className="profile-summary">
                      <Avatar
                        url={photos.get(extra?.avatar_path ?? "")}
                        initials={initials("", "", name)}
                      />
                      <div>
                        <strong>{name}</strong>
                        <span className="muted">
                          {(m.profiles as unknown as { email: string | null })
                            ?.email || "Correo no disponible"}
                          {extra?.phone ? ` · ${extra.phone}` : ""}
                        </span>
                        {extra?.birth_date && (
                          <span className="muted">
                            Cumpleaños: {birthdayLabel(extra.birth_date)}
                          </span>
                        )}
                      </div>
                    </div>
                    <form action={approveMember}>
                      <input type="hidden" name="orgId" value={a.orgId} />
                      <input type="hidden" name="userId" value={m.user_id} />
                      <ApproveRoleFields teams={activeTeams} />
                      <SubmitButton>Aprobar acceso</SubmitButton>
                    </form>
                  </li>
                );
              })}
            </ul>
            {!data?.length && (
              <p className="muted">No hay solicitudes pendientes.</p>
            )}
          </section>
        </div>
        <div {...section("invitar")}>
          <section className="panel auth-form">
            <h2>Invitar a alguien</h2>
            <p className="muted">
              Se invita desde Personas: primero la persona en el directorio
              («Agregar persona») y después su acceso, en un solo lugar. Quien
              recibe una invitación entra directo; sin invitación, la cuenta
              queda pendiente hasta que Administración la apruebe.
            </p>
            <Link
              className="button button-outline"
              href="/personas?view=personas"
            >
              Ir a Personas
            </Link>
          </section>
        </div>
      </div>
      <div {...section("solicitudes")}>
        <section
          className="panel"
          aria-label="Accesos solicitados desde Personas"
          style={{ marginTop: 24 }}
        >
          <h2>Accesos solicitados desde Personas</h2>
          <p className="muted">
            El perfil elegido se conserva sin aprobarlo. Revisá persona,
            destinatario y alcance antes de enviar o aprobar.
          </p>
          <ul className="member-list">
            {accessRequests.map((request) => {
              const person = Array.isArray(request.people)
                ? request.people[0]
                : request.people;
              const roleNames: Record<string, string> = {
                member: "Integrante",
                leader: "Responsable de equipo",
                editor: "Editor (solicitud antigua: elegí el acceso nuevo)",
                planner:
                  "Planificador (solicitud antigua: elegí el acceso nuevo)",
                admin: "Administrador",
                consulta: "Pastor",
              };
              const levelNames: Record<string, string> = {
                responsible: "Responsable",
                collaborator: "Integrante",
              };
              const teamName = (teamId: string | null) =>
                teams?.find((t) => t.id === teamId)?.name ?? "Equipo";
              const access = request.requested_role
                ? `${roleNames[request.requested_role] ?? request.requested_role}${request.team_id ? ` · ${teamName(request.team_id)}` : ""}`
                : [
                    ...(request.special_role
                      ? [roleNames[request.special_role]]
                      : []),
                    ...(
                      (request.area_levels as {
                        team: string;
                        level: string;
                      }[]) ?? []
                    ).map(
                      (l) =>
                        `${teamName(l.team)}: ${levelNames[l.level] ?? l.level}`,
                    ),
                  ].join(" · ") || "Integrante";
              const summary = `${person?.first_name ?? "Persona"} ${person?.last_name ?? ""} · ${access}`;
              return (
                <li key={request.id}>
                  <h3>{summary}</h3>
                  <p className="muted">
                    {request.status === "pending" ||
                    request.status === "approved" ||
                    request.status === "cancelled"
                      ? stateLabel[
                          emailInvitationState({
                            status: request.status,
                            expires_at:
                              invitationExtras.get(request.id)?.expires_at ??
                              null,
                          })
                        ]
                      : (
                          {
                            draft: "Sin invitación",
                            sending: "Envío en curso",
                            needs_review: "Requiere revisión",
                          } as Record<string, string>
                        )[request.status]}
                    {" · "}
                    {DELIVERY_NOTE}
                  </p>
                  {(() => {
                    const extra = invitationExtras.get(request.id);
                    if (
                      request.status === "approved" &&
                      extra?.approved_via === "invitation"
                    )
                      return (
                        <p className="muted">
                          Entró con la invitación
                          {extra.approved_at
                            ? ` el ${dayLabel(extra.approved_at)}`
                            : ""}
                          : se aplicó el rol que elegiste, sin un segundo paso.
                        </p>
                      );
                    if (request.status === "pending" && extra?.expires_at)
                      return (
                        <p className="muted">
                          Invitación vigente hasta el{" "}
                          {dayLabel(extra.expires_at)}. Con el mismo correo
                          verificado, la persona queda habilitada sin un segundo
                          paso, también si el acceso es de Administración.
                        </p>
                      );
                    return null;
                  })()}
                  {request.status === "pending" && (
                    <InvitationActions id={request.id} />
                  )}
                  <DirectoryRequestControls
                    key={`${request.id}:${request.status}`}
                    id={request.id}
                    email={request.email}
                    status={request.status}
                    userKnown={Boolean(request.user_id)}
                    summary={summary}
                  />
                </li>
              );
            })}
          </ul>
          {!accessRequests.length && (
            <p className="muted">
              No hay accesos solicitados desde el directorio.
            </p>
          )}
        </section>
      </div>
      <div {...section("cuentas")}>
        <div style={{ marginTop: 24 }}>
          <InvitationHistory rows={history.success ? history.data : []} />
        </div>
        <section className="panel" style={{ marginTop: 24 }}>
          <h2>Cuentas y permisos</h2>
          <p className="muted">
            Acá podés vincular una persona y agregar o revocar acciones por
            equipo.
          </p>
          <ul className="member-list">
            {members?.map((m) => (
              <li key={m.user_id}>
                <h3>
                  {(m.profiles as unknown as { display_name: string })
                    ?.display_name || m.user_id}{" "}
                  <span className="pill">
                    {m.status === "approved" ? "Aprobado" : "Suspendido"}
                  </span>
                </h3>
                {sharedName(
                  (m.profiles as unknown as { display_name: string | null })
                    ?.display_name,
                ) && (
                  <p className="muted" data-testid="account-email">
                    {(m.profiles as unknown as { email: string | null })
                      ?.email || "Correo no disponible"}
                  </p>
                )}
                <p>
                  <Link
                    className="button button-outline"
                    href={`/administracion/personas/${m.user_id}`}
                  >
                    Editar acceso
                  </Link>
                </p>
                {m.user_id !== a.user.id && m.status === "approved" && (
                  <form action={suspendMember}>
                    <input type="hidden" name="orgId" value={a.orgId} />
                    <input type="hidden" name="userId" value={m.user_id} />
                    <SubmitButton variant="outline">
                      Suspender acceso
                    </SubmitButton>
                    <p className="muted">
                      Sus asignaciones futuras se conservan para revisión pero
                      no cuentan como confirmadas mientras dure la suspensión;
                      se avisa a los Responsables y a Programa. No borra la
                      cuenta ni la persona.
                    </p>
                  </form>
                )}
                {m.status === "suspended" && (
                  <form action={approveMember}>
                    <input type="hidden" name="orgId" value={a.orgId} />
                    <input type="hidden" name="userId" value={m.user_id} />
                    <input type="hidden" name="role" value="member" />
                    <SubmitButton variant="outline">
                      Reaprobar acceso
                    </SubmitButton>
                    <p className="muted">
                      Los puestos que otra persona ya cubrió no se devuelven.
                    </p>
                  </form>
                )}
                <details>
                  <summary>Permisos finos</summary>
                  <form action={linkPerson}>
                    <input type="hidden" name="orgId" value={a.orgId} />
                    <input type="hidden" name="userId" value={m.user_id} />
                    <label>
                      Persona{" "}
                      <select
                        name="personId"
                        defaultValue={
                          (
                            m.profiles as unknown as {
                              person_id: string | null;
                            }
                          )?.person_id || ""
                        }
                      >
                        <option value="">Sin vincular</option>
                        {people?.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.first_name} {p.last_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <SubmitButton variant="outline">
                      Vincular persona
                    </SubmitButton>
                  </form>
                  <form action={grantPermission}>
                    <input type="hidden" name="orgId" value={a.orgId} />
                    <input type="hidden" name="userId" value={m.user_id} />
                    <label>
                      Acción{" "}
                      <select name="permission">
                        {[
                          ["read_agenda", "Consultar agenda"],
                          ["read_people", "Consultar personas"],
                          ["read_content", "Consultar notas y contenidos"],
                          ["plan", "Planificar"],
                          ["publish", "Publicar cronogramas"],
                          [
                            "edit_schedule",
                            "Editar cronogramas y responsables de bloques",
                          ],
                          ["manage_contacts", "Gestionar contactos privados"],
                          ["assign", "Asignar"],
                          ["edit_roles", "Editar roles"],
                          ["confirm", "Confirmar"],
                          ["operate_live", "Operar en vivo"],
                          ["administer", "Administrar"],
                        ].map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Ámbito{" "}
                      <select name="teamId">
                        <option value="">Toda la organización</option>
                        {activeTeams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <SubmitButton variant="outline">
                      Agregar permiso
                    </SubmitButton>
                  </form>
                  {grants
                    ?.filter((g) => g.subject_user_id === m.user_id)
                    .map((g) => (
                      <form key={g.id} action={revokePermission}>
                        <input type="hidden" name="orgId" value={a.orgId} />
                        <input type="hidden" name="grantId" value={g.id} />
                        <span>
                          {g.permission} /{" "}
                          {teams?.find((t) => t.id === g.team_id)?.name ||
                            "Organización"}
                        </span>
                        {g.source === "area_role" ? (
                          <span className="muted">
                            Viene del cargo de área: se cambia en la ficha.
                          </span>
                        ) : (
                          <SubmitButton variant="ghost">Revocar</SubmitButton>
                        )}
                      </form>
                    ))}
                </details>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
