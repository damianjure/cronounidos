import { loadTeamRequestInbox } from "@/lib/team-request-inbox";
import { TeamRequestInbox } from "@/components/team-request-inbox";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { loadNavContext } from "@/lib/nav-context";
import { areaTeamSchema } from "@/lib/area-prep";
import {
  levelChoiceLabel,
  levelLabel,
  selectableLevels,
} from "@/lib/area-roles";
import { SubmitButton } from "@/components/submit-button";
import { AreaSwitchesSection } from "@/components/area-switches";
import { areaSwitchRows } from "@/lib/area-switches";
import { removeAreaMember, saveAreaMember, saveAreaSwitches } from "../actions";

const messages: Record<string, string> = {
  equipo: "Equipo actualizado.",
  quitada: "Persona quitada del área.",
  interruptores: "Interruptores guardados.",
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
  const own = (ctx?.areas ?? []).filter((x) => x.level === "responsible");
  // Admin manages every active team; Responsable only their own.
  const adminTeams = ctx?.admin
    ? (
        (
          await a.client
            .from("teams")
            .select("id,name")
            .eq("org_id", a.orgId)
            .eq("active", true)
            .order("name")
        ).data ?? []
      ).map((t) => ({
        teamId: t.id as string,
        name: t.name as string,
        level: "responsible" as const,
      }))
    : [];
  const managed = ctx?.admin ? adminTeams : own;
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
  const switchStates = await a.client.rpc("area_switch_states", {
    p_org: a.orgId,
    p_team: area.teamId,
  });
  const switches = areaSwitchRows.safeParse(switchStates.data);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Equipo del área · {area.name}</h1>
          <p className="muted">
            Podés sumar, cambiar o quitar personas que ya tienen cuenta. No
            podés crear cuentas ni nombrar responsables: eso lo hace Admin.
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
      {switches.success ? (
        <AreaSwitchesSection
          teamId={area.teamId}
          areaName={area.name}
          rows={switches.data}
          canEdit
          action={saveAreaSwitches}
        />
      ) : (
        <p role="alert" className="notice error">
          No se pudieron cargar los interruptores del área.
        </p>
      )}
      <section className="panel" aria-labelledby="members-title">
        <h2 id="members-title">Personas del área</h2>
        <ul className="member-list">
          {team.data.members.map((m) => (
            <li key={m.userId}>
              <strong>{m.name}</strong>{" "}
              <span className="pill">{levelLabel(m.level)}</span>
              {m.level !== "responsible" && (
                <>
                  {m.level === "viewer" && (
                    // «Solo ve» is retired: only whoever still has it can move to Integrante.
                    <form action={saveAreaMember}>
                      <input type="hidden" name="team" value={area.teamId} />
                      <input type="hidden" name="user" value={m.userId} />
                      <label className="field">
                        Rol
                        <select name="level" defaultValue={m.level}>
                          {selectableLevels(m.level)
                            .filter((l) => l !== "responsible")
                            .map((l) => (
                              <option key={l} value={l}>
                                {levelChoiceLabel(l)}
                              </option>
                            ))}
                        </select>
                      </label>
                      <SubmitButton variant="outline">Cambiar</SubmitButton>
                    </form>
                  )}
                  <form action={removeAreaMember}>
                    <input type="hidden" name="team" value={area.teamId} />
                    <input type="hidden" name="user" value={m.userId} />
                    <SubmitButton variant="ghost">Quitar del área</SubmitButton>
                  </form>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="panel" aria-labelledby="add-title">
        <h2 id="add-title">Sumar a alguien con cuenta</h2>
        {team.data.candidates.length === 0 ? (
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
                {team.data.candidates.map((c) => (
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
    </>
  );
}
