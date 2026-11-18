import { z } from "zod";

export const areaLevels = ["responsible", "collaborator"] as const;
// «consulta» is the legacy name of Pastor: it is no longer stored as a special
// role (pastor_access holds it) but the nav and welcome contexts still use it.
export const specialRoles = ["production", "consulta", "admin"] as const;
/** Special roles an Admin can set on a ficha; Pastor is its own checkbox. */
export const assignableSpecialRoles = ["production", "admin"] as const;
export type AreaLevel = (typeof areaLevels)[number];
export type SpecialRole = (typeof specialRoles)[number];

// «Observa» (viewer) was retired in V2: its rows became Integrante.
const levelNames: Record<AreaLevel, string> = {
  responsible: "Responsable",
  collaborator: "Integrante",
};
const specialNames: Record<SpecialRole, string> = {
  production: "Producción",
  consulta: "Pastor",
  admin: "Admin",
};
export const levelLabel = (level: AreaLevel) => levelNames[level];
export const levelChoiceLabel = (level: AreaLevel) => levelNames[level];
/** Levels a control may offer. */
export const selectableLevels = (): AreaLevel[] => [
  "responsible",
  "collaborator",
];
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
  if (has("read_content")) view.push("Todos los equipos");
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
    z.enum(assignableSpecialRoles).nullable(),
  ),
  // Pastor is combinable with any other access; the form always sends it.
  pastor: z.preprocess(
    (v) => v === "on" || v === "true" || v === true,
    z.boolean(),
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
