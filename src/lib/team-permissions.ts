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
