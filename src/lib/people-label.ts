/** Two people with the same name are told apart by `extra` (team, function). */
export function personLabel(
  name: string,
  all: readonly { name: string }[],
  extra: readonly string[],
) {
  return extra.length && all.filter((o) => o.name === name).length > 1
    ? `${name} · ${extra.join(", ")}`
    : name;
}
