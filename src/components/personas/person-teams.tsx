import { KeepForm } from "@/components/keep-form";
import { removeFromTeamNote } from "@/lib/remove-from-team";
import Link from "next/link";
import {
  addPersonToTeam,
  removePersonFromTeam,
  setPersonTeamRole,
} from "@/app/(interno)/personas/[id]/actions";
import { ConfirmForm } from "@/components/confirm-form";
import { PersonSheetRows } from "@/components/directory/person-sheet-rows";
import { TeamFunctionsForm } from "@/components/directory/team-functions-form";
import { SubmitButton } from "@/components/submit-button";
import {
  describeRole,
  levelChoiceLabel,
  levelLabel,
  levelRoleKey,
  selectableLevels,
  type AreaLevel,
} from "@/lib/area-roles";
import { FUNCTIONS_LOCKED_NOTE } from "@/lib/team-permissions";
import { RoleSelect } from "./role-select";

export type PersonAccount = {
  userId: string;
  /** Only an approved account takes roles: saving one would approve it. */
  editable: boolean;
  roles: Record<string, string>;
};

type Team = {
  id: string;
  name: string;
  active: boolean;
  area_key?: string | null;
};

// «Equipos»: one row per team the person takes part in or has a role in.
export function PersonTeams({
  personId,
  teams,
  roles,
  memberships,
  functions,
  canAssign,
  canEditList,
  functionsLocked = () => false,
  proposedIn = () => false,
  account,
}: {
  personId: string;
  teams: Team[];
  roles: {
    id: string;
    team_id: string | null;
    name: string;
    active: boolean;
  }[];
  memberships: { id: string; team_id: string }[];
  functions: { team_id: string; role_id: string }[];
  /** «Asignar puestos»: edits the person's functions in the team. */
  canAssign: (teamId: string) => boolean;
  /** `can_edit_team_list`: adds and removes the person from the team list. */
  canEditList: (teamId: string) => boolean;
  /** The person leads that team and the viewer may not change their functions. */
  functionsLocked?: (teamId: string) => boolean;
  /** A pending «ser Responsable» proposal, cancelled with the removal. */
  proposedIn?: (teamId: string) => boolean;
  /** Null when there is no account or the viewer is not Admin. */
  account: PersonAccount | null;
}) {
  const member = new Set(memberships.map((m) => m.team_id));
  const roleOf = (teamId: string) => account?.roles[teamId] ?? "";
  const mine = teams.filter((t) => member.has(t.id) || roleOf(t.id));
  const joinable = teams.filter(
    (t) => t.active && !member.has(t.id) && !roleOf(t.id) && canEditList(t.id),
  );
  const carried = (
    <>
      <input type="hidden" name="personId" value={personId} />
      <input type="hidden" name="userId" value={account?.userId ?? ""} />
      <input
        type="hidden"
        name="expected"
        value={JSON.stringify(account?.roles ?? {})}
      />
    </>
  );
  const hidden = (teamId: string) => (
    <>
      {carried}
      <input type="hidden" name="teamId" value={teamId} />
    </>
  );
  const options = (areaKey: string | null | undefined) =>
    selectableLevels().map((level) => ({
      value: level,
      label: levelChoiceLabel(level),
      description: describeRole(levelRoleKey(level, areaKey)),
    }));

  const roleFields = (team: Team, level: string, inTeam: boolean) => (
    <>
      {hidden(team.id)}
      <RoleSelect
        name="level"
        label="Rol"
        emptyLabel={inTeam ? "Solo participa" : "Quitar el rol"}
        emptyNote={
          inTeam ? "Sigue en el equipo, sin acceso para manejarlo." : undefined
        }
        defaultValue={level}
        options={options(team.area_key)}
      />
      <SubmitButton>Guardar rol</SubmitButton>
    </>
  );

  const rows = mine.map((team) => {
    const level = roleOf(team.id);
    const inTeam = member.has(team.id);
    const playing = functions.filter((f) => f.team_id === team.id);
    const names = playing
      .map((f) => roles.find((r) => r.id === f.role_id)?.name)
      .filter(Boolean)
      .join(" · ");
    const editRole = Boolean(account?.editable && team.active);
    const manage = canAssign(team.id);
    const editList = canEditList(team.id);
    return {
      id: `equipo-${team.id}`,
      label: team.name,
      team: team.name,
      title: team.name,
      detail: !team.active
        ? "Equipo archivado"
        : inTeam
          ? // Whoever may not read the functions gets none: that is not «Sin funciones».
            names || (manage ? "Sin funciones" : undefined)
          : "No participa",
      badge: account
        ? level
          ? levelLabel(level as AreaLevel)
          : "Solo participa"
        : undefined,
      content:
        editRole || manage || editList ? (
          <>
            {editRole &&
              (level === "responsible" ? (
                <ConfirmForm
                  action={setPersonTeamRole}
                  className="editor-fields"
                  confirm={{
                    title: "¿Guardar el rol?",
                    description:
                      "Si deja de ser Responsable, ya no gestiona el equipo.",
                    confirmLabel: "Guardar rol",
                  }}
                >
                  {roleFields(team, level, inTeam)}
                </ConfirmForm>
              ) : (
                <form action={setPersonTeamRole} className="editor-fields">
                  {roleFields(team, level, inTeam)}
                </form>
              ))}
            {manage && inTeam && functionsLocked(team.id) && (
              <p className="muted">{FUNCTIONS_LOCKED_NOTE}</p>
            )}
            {manage && inTeam && !functionsLocked(team.id) && (
              <TeamFunctionsForm
                secondary={editRole}
                teamId={team.id}
                personId={personId}
                roles={roles.filter(
                  (r) => r.team_id === null || r.team_id === team.id,
                )}
                selected={playing.map((f) => f.role_id)}
              />
            )}
            {editList && inTeam && (
              <>
                <ConfirmForm
                  action={removePersonFromTeam}
                  confirm={{
                    title: "¿Quitar del equipo?",
                    // A suspended account keeps its Responsable role until
                    // it is approved again.
                    description:
                      level === "responsible" && !account?.editable
                        ? "Sale del equipo, pero conserva el rol de Responsable."
                        : removeFromTeamNote({
                            responsible: level === "responsible",
                            proposed: proposedIn(team.id),
                          }),
                    confirmLabel: "Quitar del equipo",
                  }}
                >
                  {hidden(team.id)}
                  <SubmitButton variant="outline">
                    Quitar del equipo
                  </SubmitButton>
                </ConfirmForm>
              </>
            )}
            {editList && !inTeam && team.active && (
              <form action={addPersonToTeam}>
                {hidden(team.id)}
                <SubmitButton variant="outline">Sumar al equipo</SubmitButton>
              </form>
            )}
            <p className="person-team-link">
              <Link
                className="button button-outline"
                href={`/personas?view=equipos&team=${team.id}`}
              >
                Ver el equipo
              </Link>
            </p>
          </>
        ) : undefined,
    };
  });

  const add =
    joinable.length > 0
      ? {
          id: "agregar-equipo",
          label: "Agregar equipo",
          title: "Agregar equipo",
          content: (
            <KeepForm action={addPersonToTeam} className="editor-fields">
              {carried}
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
              {account?.editable && (
                <label className="field">
                  Rol
                  <select name="level" defaultValue="collaborator">
                    {[...selectableLevels()].reverse().map((level) => (
                      <option key={level} value={level}>
                        {levelChoiceLabel(level)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <SubmitButton>Agregar</SubmitButton>
            </KeepForm>
          ),
        }
      : null;

  return (
    <section className="panel personas-block" aria-label="Equipos">
      <h2>Equipos</h2>
      {(rows.length > 0 || add) && (
        <PersonSheetRows rows={add ? [...rows, add] : rows} />
      )}
      {rows.length === 0 && <p className="muted">Sin equipos</p>}
    </section>
  );
}
