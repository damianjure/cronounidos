/** A verified global grant already covers every team; writes still reauthorize. */
export async function teamPermissions(
  teams: { id: string }[],
  global: { assign: boolean; edit: boolean },
  query: (
    teamId: string,
    permission: "assign" | "edit_roles",
  ) => PromiseLike<{ data: unknown; error: unknown }>,
) {
  return Promise.all(
    teams.map(async (team) => {
      const [assign, edit] = await Promise.all([
        global.assign ? { data: true, error: null } : query(team.id, "assign"),
        global.edit
          ? { data: true, error: null }
          : query(team.id, "edit_roles"),
      ]);
      if (assign.error || edit.error)
        throw new Error("No se pudieron verificar los permisos del equipo.");
      return {
        id: team.id,
        assign: Boolean(assign.data),
        edit: Boolean(edit.data),
      };
    }),
  );
}

/**
 * Who may edit each team's list (add and remove people) is decided by the
 * database (`can_edit_team_list`). Ask it per team. `globalAssign` is only for a
 * caller that already knows the organization-wide answer; «asignar» from a
 * faculty does not cover every team, so never pass it for that. A failed
 * read throws: a failure must not turn into a visible button.
 */
export async function teamListPermissions(
  teams: { id: string }[],
  globalAssign: boolean,
  query: (teamId: string) => PromiseLike<{ data: unknown; error: unknown }>,
) {
  return Promise.all(
    teams.map(async (team) => {
      const answer = globalAssign
        ? { data: true, error: null }
        : await query(team.id);
      if (answer.error)
        throw new Error("No se pudieron verificar los permisos del equipo.");
      return { id: team.id, list: Boolean(answer.data) };
    }),
  );
}

/**
 * «Quitar del equipo» for one roster row. The database rejects removing a
 * Responsable unless the caller is Administración (or Programa for its own
 * custom teams), so a viewer who only edits the roster («Manejar integrantes»)
 * is not offered a button that always fails. Whoever already had it through
 * «asignar» on the team, or Administración, keeps it.
 */
export function canRemoveFromRoster(access: {
  canList: boolean;
  canAssign: boolean;
  canAdmin: boolean;
  isResponsible: boolean;
}) {
  return (
    access.canList &&
    (!access.isResponsible || access.canAssign || access.canAdmin)
  );
}

/**
 * A Responsable's functions in the team they lead are changed only by that
 * person or by Administración (`private.can_set_team_functions`); whoever just
 * assigns in the team is told so instead of getting a form that always fails.
 */
export function functionsLocked(access: {
  isResponsible: boolean;
  isSelf: boolean;
  canAdmin: boolean;
}) {
  return access.isResponsible && !access.isSelf && !access.canAdmin;
}

export const FUNCTIONS_LOCKED_NOTE =
  "Solo esta persona o Admin puede cambiar sus funciones.";
