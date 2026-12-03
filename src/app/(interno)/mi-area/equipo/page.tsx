import { Fragment } from "react";
import { MemberSearch } from "@/components/area/member-search";
import { loadTeamRequestInbox } from "@/lib/team-request-inbox";
import { TeamRequestInbox } from "@/components/team-request-inbox";
import { CrossTeamRequest } from "@/components/cross-team-request";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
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
import { TeamReadyList } from "@/components/team/team-ready";
import { SubmitButton } from "@/components/submit-button";
import {
  TeamInvitations,
  type InvitationRow,
  type LinkRow,
  type RosterPerson,
} from "@/components/team-invitations";
import {
  emailInvitationState,
  memberLinkState,
  offerStatusesById,
} from "@/lib/invitations";
import {
  authorizeProgramTeam,
  createProgramTeam,
  removeAreaMember,
  saveAreaMember,
  saveMemberFaculties,
  setTeamResponsible,
} from "../actions";

const messages: Record<string, string> = {
  equipo: "Equipo actualizado.",
  quitada: "Persona quitada del equipo.",
  facultades: "Facultades guardadas.",
  "equipo-creado": "Equipo creado.",
  responsable:
    "Listo. Si nombraste a alguien, la persona tiene que aceptar antes de que el equipo pase a ser autónomo; hasta entonces sigue como estaba.",
  "propuesta-retirada": "Propuesta retirada. El equipo sigue como estaba.",
  autorizado: "Autorización de Coordinación actualizada.",
  formacion: "Formación guardada.",
  "formacion-quitada": "Formación quitada.",
  listo: "Listo. Al Coordinador le llegó el aviso.",
};

const formationErrors: Record<string, string> = {
  "formacion-nombre": "Poné un nombre de 1 a 60 letras.",
  "formacion-grande": "Una formación admite hasta 40 personas.",
  "formacion-existe": "Ya tenés una formación con ese nombre en el equipo.",
  "formacion-invalida":
    "Revisá las personas y sus funciones: alguna no es del equipo.",
  permiso: "Solo el Responsable del equipo puede cambiar las formaciones.",
  cerrada: "La reunión ya está cerrada.",
  guardar: "No se pudo guardar. Intentá de nuevo.",
};

export const metadata = { title: "Equipo" };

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
  const ctx = await loadNavContext(a.client, a.orgId, a.user.id);
  // The database says which teams this person manages (Responsable, Admin, or
  // Programa for the teams it runs).
  const listed = manageableTeamsSchema.safeParse(
    (await a.client.rpc("list_manageable_teams", { p_org: a.orgId })).data,
  );
  const managed = listed.success ? listed.data : [];
  const canCreateTeams =
    Boolean(ctx?.admin) || ctx?.programLevel === "responsible";
  const area = params.area
    ? managed.find((x) => x.teamId === params.area)
    : managed[0];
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
          {formationErrors[params.error] ??
            (params.error === "facultades-parcial"
              ? "Se guardaron algunos cambios, pero no todos. Revisá cómo quedó cada facultad."
              : "No se pudo completar el cambio.")}
        </p>
      )}
    </>
  );
  if (tab === "disponibilidad") {
    // La disponibilidad del equipo llegó acá desde /disponibilidad/equipo. La
    // puerta es la de la consulta de disponibilidad, no la de gestión del
    // equipo: el Coordinador también entra, aunque no administre sus personas.
    return (
      <>
        <div className="page-heading">
          <div>
            <h1>
              {area
                ? `Equipo · ${teamLabel(area)}`
                : "Disponibilidad del equipo"}
            </h1>
            <p className="muted">
              Consultá varias fechas y mirá quién puede cada una antes de armar
              el equipo. «Disponible» no es una asignación.
            </p>
          </div>
          {area && (
            <Link
              className="button button-outline"
              href={`/mi-area?area=${area.teamId}`}
            >
              Volver a Mi equipo
            </Link>
          )}
        </div>
        {notices}
        {area && tabBar}
        <TeamAvailability
          access={a}
          teamId={params.equipo ?? area?.teamId}
          formations={isResponsible ? formations : []}
          ok={params.ok}
          error={params.error}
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
                {m.level === "collaborator" && (
                  <>
                    <form action={saveMemberFaculties}>
                      <input type="hidden" name="team" value={area.teamId} />
                      <input type="hidden" name="user" value={m.userId} />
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
                      <details className="member-remove">
                        <summary>Quitar del equipo</summary>
                        <p className="muted">
                          Deja de ver el equipo. Su historial se conserva.
                        </p>
                        <form action={removeAreaMember}>
                          <input
                            type="hidden"
                            name="team"
                            value={area.teamId}
                          />
                          <input type="hidden" name="user" value={m.userId} />
                          <SubmitButton variant="outline">
                            Quitar a {m.name.split(" ")[0]}
                          </SubmitButton>
                        </form>
                      </details>
                    )}
                  </>
                )}
                {responsible && (
                  <form action={setTeamResponsible}>
                    <input type="hidden" name="team" value={area.teamId} />
                    <input type="hidden" name="user" value={m.userId} />
                    <SubmitButton variant="ghost" className="mi-area-ghost">
                      Quitar como Responsable
                    </SubmitButton>
                  </form>
                )}
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
  const memberRows =
    t.members.length > 12 ? <MemberSearch>{rows}</MemberSearch> : rows;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>
            Equipo · {area.areaKey === "program" ? "Coordinación" : area.name}
          </h1>
          <p className="muted">
            {t.canManageMembers
              ? "Podés sumar, cambiar o quitar personas que ya tienen cuenta y decidir qué puede hacer cada Integrante."
              : "Este equipo no tiene Responsable: desde acá decidís qué puede hacer cada Integrante y nombrás a su Responsable."}{" "}
            {t.canNameResponsible
              ? "No podés crear cuentas."
              : "No podés crear cuentas ni nombrar responsables: eso lo hace Admin."}
          </p>
        </div>
        <Link
          className="button button-outline"
          href={`/mi-area?area=${area.teamId}`}
        >
          Volver a Mi equipo
        </Link>
      </div>
      {notices}
      {tabBar}
      {managed.length > 1 && (
        <nav aria-label="Equipos">
          <ul className="area-team-list">
            {managed.map((x) => (
              <li key={x.teamId}>
                <Link
                  href={`/mi-area/equipo?area=${x.teamId}&tab=${tab}`}
                  className="area-team-link"
                  aria-current={x.teamId === area.teamId ? "page" : undefined}
                >
                  {x.areaKey === "program" ? "Coordinación" : x.name}
                  <ChevronRight size={18} aria-hidden="true" />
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
            teamName={teamLabel(area)}
            candidates={candidates}
            formations={formations}
          />
        ) : (
          <section className="panel" aria-labelledby="formations-none">
            <h2 id="formations-none">Formaciones</h2>
            <p className="muted">
              Las formaciones las guarda el Responsable del equipo. Podés sumar,
              cambiar o quitar personas en la pestaña Personas.
            </p>
          </section>
        )
      ) : (
        <>
          <TeamRequestInbox {...teamRequests} />
          <CrossTeamRequest people={roster} teams={otherTeams} />
          <TeamInvitations
            team={area.teamId}
            teamName={area.areaKey === "program" ? "Coordinación" : area.name}
            roster={roster}
            invitations={invitations}
            links={links}
            canLink
          />
          <section className="panel" aria-labelledby="members-title">
            <h2 id="members-title">Personas del equipo</h2>
            {t.members.length === 0 && (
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
              </dl>
            </details>
            {memberRows}
          </section>
          {isResponsible && (
            <TeamReadyList teamId={area.teamId} meetings={readyMeetings} />
          )}
          <section className="panel" aria-labelledby="history-title">
            <h2 id="history-title">Historial de facultades</h2>
            {history.length === 0 ? (
              <p className="muted">Todavía no se activó ninguna facultad.</p>
            ) : (
              <ul className="member-list">
                {history.map((e, i) => (
                  <li key={i}>{facultyEventLine(e)}</li>
                ))}
              </ul>
            )}
          </section>
          {t.canNameResponsible && (
            <section className="panel" aria-labelledby="responsible-title">
              <h2 id="responsible-title">Nombrar Responsable</h2>
              <p className="muted">
                La persona recibe un aviso y tiene que aceptar. Hasta que
                acepte, el equipo se gestiona como hasta ahora; al aceptar pasa
                a ser autónomo y conserva las facultades de sus Integrantes.
              </p>
              {pendingProposal && (
                <div className="notice" role="status">
                  <p>
                    Propuesta pendiente: <strong>{proposedName}</strong>.
                    Todavía no respondió; hasta entonces el equipo sigue como
                    estaba.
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
              <form action={setTeamResponsible}>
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
            </section>
          )}
          {t.canManageMembers && (
            <section className="panel" aria-labelledby="add-title">
              <h2 id="add-title">Sumar a alguien con cuenta</h2>
              {t.candidates.length === 0 ? (
                <p className="muted">
                  No hay más cuentas aprobadas para sumar.
                </p>
              ) : (
                <form action={saveAreaMember}>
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
              )}
            </section>
          )}
          {ctx?.admin && !t.isProgramTeam && (
            <section className="panel" aria-labelledby="authorize-title">
              <h2 id="authorize-title">Gestión de Coordinación</h2>
              <p className="muted">
                Si este equipo no tiene Responsable, Coordinación puede
                gestionar sus facultades y nombrarle uno.
              </p>
              <form action={authorizeProgramTeam}>
                <input type="hidden" name="team" value={area.teamId} />
                <label className="check-row">
                  <input
                    type="checkbox"
                    name="enabled"
                    defaultChecked={area.programManaged}
                  />{" "}
                  Coordinación gestiona este equipo
                </label>
                <SubmitButton variant="outline">Guardar</SubmitButton>
              </form>
            </section>
          )}
          {canCreateTeams && (
            <section className="panel" aria-labelledby="create-title">
              <h2 id="create-title">Crear un equipo</h2>
              <form action={createProgramTeam}>
                <label className="field">
                  Nombre del equipo
                  <input name="name" required maxLength={60} />
                </label>
                <SubmitButton>Crear equipo</SubmitButton>
              </form>
            </section>
          )}
        </>
      )}
    </>
  );
}
