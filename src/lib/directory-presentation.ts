export type DirectoryState = "all" | "active" | "inactive";
export type DirectoryAccount = {
  status: string;
  approved: boolean;
  /** Admin refused it: it never had access. */
  rejected?: boolean;
};
/** ADM-13: name order for the directory lists, ascending or descending, in Spanish. */
export const byName =
  (sort: string) => (a: { name: string }, b: { name: string }) =>
    sort === "asc"
      ? a.name.localeCompare(b.name, "es")
      : b.name.localeCompare(a.name, "es");
export function normalizeDirectorySearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("es");
}
export function matchesDirectory(
  item: { name: string; active: boolean; teamIds: string[] },
  filter: { query: string; state: DirectoryState; team: string },
) {
  return (
    normalizeDirectorySearch(item.name).includes(
      normalizeDirectorySearch(filter.query),
    ) &&
    (filter.state === "all" || item.active === (filter.state === "active")) &&
    (!filter.team ||
      (filter.team === "none"
        ? item.teamIds.length === 0
        : item.teamIds.includes(filter.team)))
  );
}
export function accountLabel(accounts: DirectoryAccount[] | null) {
  if (accounts === null) return "Acceso no consultado";
  if (!accounts.length) return "Sin cuenta vinculada";
  if (accounts.length > 1) return "Varias cuentas vinculadas";
  const a = accounts[0];
  if (a.status === "suspended")
    return a.rejected ? "Cuenta no aprobada" : "Cuenta suspendida";
  if (a.status === "deleted") return "Cuenta eliminada";
  return a.status === "approved" && a.approved
    ? "Cuenta aprobada"
    : "Cuenta pendiente";
}

/**
 * `directory_team_references` returns «Administración» for who administers.
 * In a person's row the role reads «Admin» (vocabulary decision); the
 * database label stays, so the page translates it here.
 */
export function directoryRoleLabel(label: string) {
  return label === "Administración" ? "Admin" : label;
}

/** The list only names an account that is not normal, in one or two words. */
export function accountFlag(label: string | null) {
  if (!label || label === "Cuenta aprobada") return null;
  if (label === "Sin cuenta vinculada") return "Sin cuenta";
  const state = label.replace(/^Cuenta /, "");
  return state.charAt(0).toUpperCase() + state.slice(1);
}
