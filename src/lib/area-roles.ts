import { z } from "zod";

export const areaLevels = ["responsible", "collaborator", "viewer"] as const;
export const specialRoles = ["production", "consulta", "admin"] as const;
export type AreaLevel = (typeof areaLevels)[number];
export type SpecialRole = (typeof specialRoles)[number];

// Collaborator and viewer read as one role on screen; the stored values do not
// change. «Solo ve» is retired from the choices (selectableLevels) but kept in
// the database, so nobody who already has it loses the role.
const levelNames: Record<AreaLevel, string> = {
  responsible: "Responsable",
  collaborator: "Integrante",
  viewer: "Integrante",
};
const choiceNames: Record<AreaLevel, string> = {
  responsible: "Responsable",
  collaborator: "Integrante",
  viewer: "Integrante · solo ve (anterior)",
};
const specialNames: Record<SpecialRole, string> = {
  production: "Producción",
  consulta: "Consulta",
  admin: "Admin",
};
export const levelLabel = (level: AreaLevel) => levelNames[level];
export const levelChoiceLabel = (level: AreaLevel) => choiceNames[level];
/** Levels a control may offer; the retired viewer shows up only for who has it. */
export const selectableLevels = (current: AreaLevel | ""): AreaLevel[] =>
  current === "viewer"
    ? ["responsible", "collaborator", "viewer"]
    : ["responsible", "collaborator"];
export const specialRoleLabel = (role: SpecialRole | null) =>
  role ? specialNames[role] : "Ninguno";

type Grant = { permission: string; team_id: string | null };

/** «Puede ver / publicar / conducir / hasta cuándo», derived from effective grants. */
export function accessSummary(
  grants: Grant[],
  teams: { id: string; name: string }[],
) {
  const has = (p: string) =>
    grants.some(
      (g) =>
        g.team_id === null &&
        (g.permission === p || g.permission === "administer"),
    );
  const view = ["Programa publicado"];
  if (has("read_content")) view.push("Todas las áreas");
  else
    for (const t of teams)
      if (
        grants.some(
          (g) => g.permission === "read_content" && g.team_id === t.id,
        )
      )
        view.push(`Contenido de ${t.name}`);
  return {
    view,
    publish: has("plan") && has("publish"),
    conduct: has("operate_live"),
    // Collaborators stay until removed; temporary passes are frozen (DECISIONS 27/10).
    until: "Sin vencimiento",
  };
}

const optionalUuid = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  z.uuid().nullable(),
);
export const saveAccessInput = z.object({
  orgId: z.uuid(),
  userId: z.uuid(),
  personId: optionalUuid,
  special: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : v),
    z.enum(specialRoles).nullable(),
  ),
  // team id -> level; "" means the person is not in that area.
  areas: z
    .record(z.uuid(), z.union([z.enum(areaLevels), z.literal("")]))
    .transform((r) =>
      Object.entries(r)
        .filter(([, level]) => level !== "")
        .map(([team, level]) => ({ team, level: level as AreaLevel })),
    ),
});
