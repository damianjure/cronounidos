// Individual faculties of an Integrante (V2 · S4): off by default, managed by the
// team Responsable or Administración. The database decides who may set them
// (`set_member_faculty`); this only names them and shapes the form.
export type Faculty = "assign" | "confirm" | "edit_roles" | "operate_live";

const all: { key: Faculty; label: string }[] = [
  { key: "assign", label: "Puede asignar" },
  { key: "confirm", label: "Puede confirmar a otros" },
  { key: "edit_roles", label: "Puede editar funciones" },
  { key: "operate_live", label: "Puede controlar el vivo" },
];

/** The live control exists only in the Programa team. */
export function facultiesFor(programTeam: boolean) {
  return all.filter((f) => programTeam || f.key !== "operate_live");
}

export function facultyLabel(key: string) {
  return all.find((f) => f.key === key)?.label ?? key;
}

/** One on/off per faculty of that team: unchecked means off. */
export function facultyChanges(checked: string[], programTeam: boolean) {
  return facultiesFor(programTeam).map((f) => ({
    faculty: f.key,
    enabled: checked.includes(f.key),
  }));
}
