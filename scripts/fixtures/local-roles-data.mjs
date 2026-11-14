// Roles ficticios del fixture local (`local-roles.mjs`). Aparte para poder
// probarlos sin levantar el stack: cada nivel de área tiene que existir en
// `save_member_access` (R-2: «viewer» se retiró en E2).
export function fixtureRoles(team) {
  return [
    { key: "pendiente", approve: false },
    { key: "consulta", special: "consulta", areas: [] },
    // Aprobada, sin áreas ni rol especial: ve lo que ve cualquier cuenta aprobada.
    { key: "solo-ve", special: null, areas: [] },
    {
      key: "colabora",
      special: null,
      areas: [{ team, level: "collaborator" }],
    },
    {
      key: "responsable",
      special: null,
      areas: [{ team, level: "responsible" }],
    },
    { key: "produccion", special: "production", areas: [] },
  ];
}
