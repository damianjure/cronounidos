import { z } from "zod";
import { permissionLabel } from "@/lib/permission-labels";

export const areaLevels = ["responsible", "collaborator"] as const;
// «consulta» is the legacy name of Pastor: it is no longer stored as a special
// role (pastor_access holds it) but the nav and welcome contexts still use it.
export const specialRoles = ["consulta", "admin"] as const;
/** Special roles an Admin can set on a ficha; Pastor is its own checkbox. */
export const assignableSpecialRoles = ["admin"] as const;
export type AreaLevel = (typeof areaLevels)[number];
export type SpecialRole = (typeof specialRoles)[number];

// «Observa» (viewer) was retired in V2: its rows became Integrante.
const levelNames: Record<AreaLevel, string> = {
  responsible: "Responsable",
  collaborator: "Integrante",
};
const specialNames: Record<SpecialRole, string> = {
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

// ---------------------------------------------------------------------------
// «Descripción del rol al elegirlo» (DECISIONS 25/11/2026). One entry per role a
// control can offer. What each role can see, publish and conduct comes from the
// grants below through accessSummary, the same function the ficha uses for
// «Puede ver / publicar / conducir», so the two cannot disagree. The grants
// mirror what the database gives the role by default (tests/role-description
// compares them with the migrations).
// ---------------------------------------------------------------------------

/** A role as the person choosing it understands it: a level in a team, or a special role. */
export type RoleKey =
  "member" | "program_member" | "responsible" | "coordinator" | "admin";

/** «Integrante de Coordinación» and «Coordinador de reunión» are the levels of the program area. */
export const levelRoleKey = (
  level: AreaLevel,
  areaKey?: string | null,
): RoleKey =>
  areaKey === "program"
    ? level === "responsible"
      ? "coordinator"
      : "program_member"
    : level === "responsible"
      ? "responsible"
      : "member";

/** Only Admin has a description; Pastor («consulta») is a separate access without one. */
export const specialRoleKey = (role: SpecialRole | null): RoleKey | null =>
  role === "admin" ? "admin" : null;

// Team-scoped grants of a team Responsable use this id and name in accessSummary.
const OWN_TEAM = { id: "own", name: "su equipo" };
const ORG = null;
const grant = (permission: string, team_id: string | null = ORG): Grant => ({
  permission,
  team_id,
});

const ROLE_GRANTS: Record<RoleKey, Grant[]> = {
  // Nothing by default: the Responsable may switch individual facultades on.
  member: [],
  // Fixed plan and edit_schedule; read_people and read_content start on.
  program_member: ["plan", "edit_schedule", "read_people", "read_content"].map(
    (p) => grant(p),
  ),
  responsible: [
    "assign",
    "edit_roles",
    "confirm",
    "read_people",
    "read_content",
  ].map((p) => grant(p, OWN_TEAM.id)),
  coordinator: [
    "plan",
    "assign",
    "edit_roles",
    "confirm",
    "read_people",
    "read_content",
    "operate_live",
    "publish",
  ].map((p) => grant(p)),
  admin: [grant("administer")],
};
export const roleGrants = (key: RoleKey): Grant[] =>
  ROLE_GRANTS[key].map((g) => ({ ...g }));

const ROLE_TEXT: Record<
  RoleKey,
  { name: string; summary: string; extras: string[] }
> = {
  member: {
    name: levelNames.collaborator,
    summary: "Recibe sus asignaciones, las confirma y marca su disponibilidad",
    extras: [
      "Las demás facultades, solo si su Responsable se las activa",
      "En Música y Multimedia carga contenido sin facultad (queda registrado)",
      "Consulta el directorio de nombres (solo lectura)",
      "Del borrador ve solo el de las reuniones de su equipo; de las demás, lo publicado",
    ],
  },
  program_member: {
    name: "Integrante de Coordinación",
    summary: "Edita el borrador de la reunión y lo envía a revisión",
    extras: [
      "Sus facultades (asignar puestos, confirmar, editar funciones, control del vivo) valen en toda la organización",
      "No publica ni inicia el vivo sin su facultad",
    ],
  },
  responsible: {
    name: levelNames.responsible,
    summary:
      "Arma su equipo: consulta disponibilidad, asigna puestos y suma o quita integrantes",
    extras: [],
  },
  coordinator: {
    name: "Coordinador de reunión",
    summary: "Arma y publica las reuniones y conduce el vivo",
    extras: [
      "Aprobar o devolver lo enviado a revisión",
      "Iniciar y cerrar el vivo",
      "Proponer tareas a otros equipos",
      "Nombrar Integrantes en cualquier equipo",
      "Nombrar o retirar Responsables e invitar Responsables y Pastor en los equipos sin Responsable que gestiona Coordinación",
      "Ver cumpleaños, notas y contactos de todos",
    ],
  },
  admin: {
    name: "Admin",
    summary:
      "Todo lo anterior, más cuentas, permisos y nombrar Responsables en cualquier equipo",
    extras: [
      "Gestionar cuentas y permisos",
      "Nombrar Responsables en cualquier equipo",
    ],
  },
};

export type RoleDescription = {
  key: RoleKey;
  name: string;
  /** The one-line phrase shown next to the selector. */
  summary: string;
  view: string[];
  publish: boolean;
  conduct: boolean;
  /** «Ver todo lo que puede»: the whole list, one item per line. */
  full: string[];
};

export function describeRole(key: RoleKey): RoleDescription {
  const { name, summary, extras } = ROLE_TEXT[key];
  const { view, publish, conduct } = accessSummary(roleGrants(key), [OWN_TEAM]);
  const scope = (g: Grant) =>
    g.team_id === null ? "en toda la organización" : "en su equipo";
  return {
    key,
    name,
    summary,
    view,
    publish,
    conduct,
    full: [
      `Puede ver: ${view.join(", ")}`,
      `Puede publicar: ${publish ? "Sí" : "No"}`,
      `Puede conducir: ${conduct ? "Sí" : "No"}`,
      ...ROLE_GRANTS[key].map(
        (g) => `${permissionLabel(g.permission)} (${scope(g)})`,
      ),
      ...extras,
    ],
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
