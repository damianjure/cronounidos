import { loadTeamRequestInbox } from "@/lib/team-request-inbox";
import { TeamRequestInbox } from "@/components/team-request-inbox";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { loadNavContext } from "@/lib/nav-context";
import { areaTeamSchema, manageableTeamsSchema } from "@/lib/area-prep";
import { facultiesFor } from "@/lib/member-faculties";
import { levelLabel } from "@/lib/area-roles";
import { SubmitButton } from "@/components/submit-button";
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
  quitada: "Persona quitada del área.",
  facultades: "Facultades guardadas.",
  "equipo-creado": "Equipo creado.",
  responsable: "Responsable actualizado.",
  autorizado: "Autorización de Programa actualizada.",
};

export const metadata = { title: "Equipo del área" };

/** U3 · Responsable «Equipo del área»: people with an account, Integrante. */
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
  if (!area) notFound();
  const result = await a.client.rpc("list_area_team", { p_team: area.teamId });
  const team = areaTeamSchema.safeParse(result.data);
  if (result.error || !team.success)
    throw new Error("No se pudo cargar el equipo del área.");
  const teamRequests = await loadTeamRequestInbox(
    a.client,
    a.orgId,
    area.teamId,
  );
  const t = team.data;
  const faculties = facultiesFor(t.isProgramTeam);
  const namable = [
    ...t.members.filter((m) => m.level === "collaborator"),
    ...t.candidates,
  ].sort((x, y) => x.name.localeCompare(y.name, "es"));
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Equipo del área · {area.name}</h1>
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
          Volver a Mi área
        </Link>
      </div>
      {params.ok && messages[params.ok] && (
        <p role="status" className="notice">
          {messages[params.ok]}
        </p>
      )}
      {params.error && (
        <p role="alert" className="notice error">
          No se pudo completar el cambio.
        </p>
      )}
      {managed.length > 1 && (
        <nav aria-label="Áreas">
          <ul className="area-team-list">
            {managed.map((x) => (
              <li key={x.teamId}>
                <Link
                  href={`/mi-area/equipo?area=${x.teamId}`}
                  className="area-team-link"
                  aria-current={x.teamId === area.teamId ? "page" : undefined}
                >
                  {x.name}
                  <ChevronRight size={18} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <TeamRequestInbox {...teamRequests} />
      <section className="panel" aria-labelledby="members-title">
        <h2 id="members-title">Personas del área</h2>
        <ul className="member-list">
          {t.members.map((m) => (
            <li key={m.userId}>
              <strong>{m.name}</strong>{" "}
              <span className="pill">{levelLabel(m.level)}</span>
              {m.level === "collaborator" && (
                <form action={saveMemberFaculties}>
                  <input type="hidden" name="team" value={area.teamId} />
                  <input type="hidden" name="user" value={m.userId} />
                  {t.isProgramTeam && (
                    <input type="hidden" name="program" value="1" />
                  )}
                  <fieldset>
                    <legend className="muted">Qué puede hacer además</legend>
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
                  <SubmitButton variant="outline">
                    Guardar facultades
                  </SubmitButton>
                </form>
              )}
              {m.level === "collaborator" && t.canManageMembers && (
                <form action={removeAreaMember}>
                  <input type="hidden" name="team" value={area.teamId} />
                  <input type="hidden" name="user" value={m.userId} />
                  <SubmitButton variant="ghost">Quitar del área</SubmitButton>
                </form>
              )}
              {m.level === "responsible" && t.canNameResponsible && (
                <form action={setTeamResponsible}>
                  <input type="hidden" name="team" value={area.teamId} />
                  <input type="hidden" name="user" value={m.userId} />
                  <SubmitButton variant="ghost">
                    Quitar como Responsable
                  </SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
      {t.canNameResponsible && (
        <section className="panel" aria-labelledby="responsible-title">
          <h2 id="responsible-title">Nombrar Responsable</h2>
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
            <p className="muted">No hay más cuentas aprobadas para sumar.</p>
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
              <SubmitButton>Sumar al área</SubmitButton>
            </form>
          )}
        </section>
      )}
      {ctx?.admin && !t.isProgramTeam && (
        <section className="panel" aria-labelledby="authorize-title">
          <h2 id="authorize-title">Gestión de Programa</h2>
          <p className="muted">
            Si este equipo no tiene Responsable, Programa puede gestionar sus
            facultades y nombrarle uno.
          </p>
          <form action={authorizeProgramTeam}>
            <input type="hidden" name="team" value={area.teamId} />
            <label className="check-row">
              <input
                type="checkbox"
                name="enabled"
                defaultChecked={area.programManaged}
              />{" "}
              Programa gestiona este equipo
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
  );
}
