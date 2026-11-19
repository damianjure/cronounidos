// What «Equipos y función» in /cuenta says about the person's teams. The
// function list only has teams where they hold a role; a membership without a
// role still counts as taking part, so «no team» needs both to be empty (F1-24).
export function accountTeamsSummary({
  withFunction,
  member,
}: {
  withFunction: readonly string[];
  member: readonly string[];
}): { none: boolean; withoutFunction: string[] } {
  const known = new Set(withFunction);
  const withoutFunction = [...new Set(member)]
    .filter((name) => !known.has(name))
    .sort((a, b) => a.localeCompare(b, "es"));
  return {
    none: withFunction.length === 0 && withoutFunction.length === 0,
    withoutFunction,
  };
}
