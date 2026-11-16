import type { DirectoryState } from "./directory-presentation";
export type FormResult = {
  message: string;
  ok?: boolean;
  fieldErrors?: Record<string, string>;
  // A first step was already stored: the form sends this id on the retry so it
  // updates that record instead of creating a second one.
  savedId?: string;
};
export function fieldErrors(
  issues: readonly { path: readonly PropertyKey[] }[],
  fields: Record<string, { name: string; message: string }>,
) {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0]);
    const field = Object.hasOwn(fields, key) ? fields[key] : undefined;
    if (field && !errors[field.name]) errors[field.name] = field.message;
  }
  return errors;
}
export function directoryFilters(params: Pick<URLSearchParams, "get">) {
  const status = params.get("status"),
    sort = params.get("sort"),
    team = params.get("filterTeam") ?? "";
  return {
    state: (status === "active" || status === "inactive"
      ? status
      : "all") as DirectoryState,
    sort: sort === "desc" ? "desc" : "asc",
    team:
      team === "none" ||
      /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(team)
        ? team
        : "",
  };
}
export function directoryFilterUrl(
  path: string,
  current: URLSearchParams,
  filters: ReturnType<typeof directoryFilters>,
) {
  const query = new URLSearchParams();
  for (const key of ["view", "team", "person", "section"]) {
    const value = current.get(key);
    if (value) query.set(key, value);
  }
  if (filters.state !== "all") query.set("status", filters.state);
  if (filters.sort === "desc") query.set("sort", "desc");
  if (filters.team) query.set("filterTeam", filters.team);
  return `${path}${query.size ? `?${query}` : ""}`;
}
