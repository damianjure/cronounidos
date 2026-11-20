import type { AreaLevel, SpecialRole } from "./area-roles";

// U2: the menu follows the person's roles. Roles never grant access here —
// every page and RPC still enforces its own rules; this only chooses what to show.
export type NavContext = {
  admin: boolean;
  /** Global roles left after Programa replaced Producción: Consulta or Admin. */
  special: Exclude<SpecialRole, "production"> | null;
  /** Level in the Programa team (area_key «program»), if the person has one. */
  programLevel: AreaLevel | null;
  areas: { teamId: string; name: string; level: AreaLevel }[];
  /** Today's published meeting this person may follow live, if any. */
  live?: { meetingId: string } | null;
  /** Next meeting for the Programa Responsable / Admin on days without one. */
  next?: { meetingId: string; published: boolean } | null;
};
export type NavKey =
  | "inicio"
  | "respuestas"
  | "miArea"
  | "enVivo"
  | "proxima"
  | "cronograma"
  | "calendario"
  | "cobertura"
  | "repertorio"
  | "notas"
  | "canciones"
  | "contenidos"
  | "personas"
  | "historial"
  | "administracion"
  | "cuenta";
export type NavItem = {
  key: NavKey;
  href: string;
  label: string;
  readOnly?: boolean;
  /** Other routes that belong to this destination (its tabs). */
  alsoPaths?: string[];
};

/**
 * The groups of the sidebar and of «Más», in one place so both agree. Every
 * NavKey sits in exactly one group; a group with nothing to show for a role is
 * not drawn. «Agenda pública» is not here: it left the menu (its page stays).
 */
export const menuGroups: { title: string; keys: NavKey[] }[] = [
  {
    title: "Reuniones",
    keys: [
      "inicio",
      "respuestas",
      "cronograma",
      "enVivo",
      "cobertura",
      "calendario",
      "proxima",
      "miArea",
      "repertorio",
    ],
  },
  { title: "Entre equipos", keys: ["notas"] },
  { title: "Biblioteca", keys: ["canciones", "contenidos"] },
  { title: "Personas", keys: ["personas", "historial"] },
  { title: "Cuenta", keys: ["administracion", "cuenta"] },
];

const item = (
  key: NavKey,
  href: string,
  label: string,
  readOnly?: boolean,
): NavItem => ({
  key,
  href,
  label,
  ...(readOnly === undefined ? {} : { readOnly }),
});
const inicio = () => item("inicio", "/inicio", "Inicio");
const respuestas = () => item("respuestas", "/respuestas", "Avisos");
const cuenta = () => item("cuenta", "/cuenta", "Mi cuenta");

/**
 * Short names for the bottom bar, which has five narrow columns: the full
 * label stays in the side menu, «Más» and the page title.
 */
const BOTTOM_LABELS: Partial<Record<NavKey, string>> = {
  personas: "Personas",
  cronograma: "Crono",
  calendario: "Fechas",
  miArea: "Equipo",
};
export const bottomLabel = (entry: Pick<NavItem, "key" | "label">) =>
  BOTTOM_LABELS[entry.key] ?? entry.label;

/** Admin or Programa Responsable: the roles that replaced Producción. */
export const isProducer = (
  context: Pick<NavContext, "admin" | "programLevel">,
) => context.admin || context.programLevel === "responsible";

// "unavailable": there is a session but the menu's own reads failed (bad
// network, airplane mode). Unlike "loading" it must not offer «Ingresar» to
// someone who is already signed in (COMP-11).
export type NavAccess =
  "anonymous" | "pending" | "approved" | "loading" | "unavailable";

export function navigationFor(
  context: NavContext | null,
  access: NavAccess = "approved",
) {
  if (access !== "approved") return { access, primary: [], more: [], all: [] };
  const present = <T>(entries: (T | null | false)[]) =>
    entries.filter(Boolean) as T[];
  const calendario = item("calendario", "/calendario", "Calendario");
  const crono = item("cronograma", "/cronograma", "Cronograma");
  if (!context) {
    // Unknown roles (a failed lookup): the common menu, nothing role-specific.
    const primary = [inicio(), respuestas(), crono];
    const more = [
      calendario,
      item("repertorio", "/repertorio", "Música por reunión"),
      item("notas", "/notas", "Notas y pedidos"),
      item("canciones", "/canciones", "Canciones"),
      item("personas", "/personas", "Personas y equipos"),
      cuenta(),
    ];
    return { access, primary, more, all: [...primary, ...more] };
  }
  const producer = isProducer(context);
  // A Programa Colabora edits the schedule, so Cronograma stays in the menu.
  const programStaff =
    context.programLevel === "responsible" ||
    context.programLevel === "collaborator";
  const hasArea = context.areas.length > 0;
  // An Integrante (Colabora / Solo ve) gets the short menu; a Responsable keeps
  // what it already had, and Consulta is not shortened by also having an area.
  const responsible = context.areas.some((a) => a.level === "responsible");
  const member =
    hasArea &&
    !producer &&
    !responsible &&
    !programStaff &&
    context.special !== "consulta";
  // Same audience as can_view_coverage. «Cobertura» carries the calendar as a
  // tab, so those roles do not also get «Calendario»; everyone else keeps it.
  const coverage =
    producer || responsible || context.programLevel === "collaborator";
  const miArea = item("miArea", "/mi-area", "Mi equipo");
  const live = context.live
    ? item("enVivo", `/en-vivo/${context.live.meetingId}`, "En vivo")
    : null;
  // On days without a meeting, Programa/Admin reach the next one from «Más»:
  // the live console only opens published meetings, a draft opens its editor.
  const next =
    producer && !live && context.next
      ? item(
          "proxima",
          context.next.published
            ? `/en-vivo/${context.next.meetingId}`
            : `/cronograma/${context.next.meetingId}`,
          "Próxima",
        )
      : null;
  // Bottom bar: Inicio and Respuestas for everyone, then up to two work items.
  // On a meeting day «En vivo» takes the place of the last one.
  const work: NavItem[] = producer
    ? [crono]
    : present([
        !member && crono,
        hasArea && miArea,
        !coverage && (member || !hasArea) && calendario,
      ]);
  const bottom: NavItem[] = [
    inicio(),
    respuestas(),
    ...(live ? [...(work.length >= 2 ? work.slice(0, -1) : work), live] : work),
  ];
  const rest: NavItem[] = present([
    coverage && {
      ...item("cobertura", "/calendario", "Cobertura"),
      alsoPaths: ["/cobertura"],
    },
    !coverage && calendario,
    next,
    hasArea && miArea,
    // The list of upcoming meetings with their repertoire and material.
    item("repertorio", "/repertorio", "Música por reunión"),
    // One screen with Notas and Pedidos; an Integrante only has notes.
    item("notas", "/notas", member ? "Notas" : "Notas y pedidos"),
    item("canciones", "/canciones", "Canciones"),
    // The catalog lives in the editor: whoever may edit meetings.
    (producer || programStaff) &&
      item("contenidos", "/cronograma/contenidos", "Contenidos"),
    // Personas: Admin and Programa (incl. Colabora), and the Responsable of an
    // area for their own team. A Colabora also gets the read-only directory
    // of teammates, Responsables and Admins (row-filtered by RLS).
    (producer ||
      programStaff ||
      responsible ||
      context.areas.some((a) => a.level === "collaborator")) &&
      item("personas", "/personas", "Personas y equipos", !context.admin),
    // A Responsable reads their team's history; Admin reaches it from Administración.
    !context.admin &&
      responsible &&
      item("historial", "/administracion/historial", "Historial"),
    context.admin &&
      item("administracion", "/administracion/reportes", "Administración"),
    cuenta(),
  ]);
  const shown = new Set(bottom.map((i) => i.key));
  const more = rest.filter((i) => !shown.has(i.key));
  return { access, primary: bottom, more, all: [...bottom, ...more] };
}

// Breadcrumb for the desktop top bar: the deepest destination that owns the path.
export function ownsPath(entry: NavItem, path: string) {
  return [entry.href, ...(entry.alsoPaths ?? [])].some(
    (base) => path === base || path.startsWith(`${base}/`),
  );
}
export function navCrumbs(items: NavItem[], path: string) {
  const section = items
    .filter((entry) => ownsPath(entry, path))
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (!section) return [];
  const crumbs = [{ label: section.label, href: section.href }];
  if (path !== section.href)
    crumbs.push({
      label: path === "/cronograma/nueva" ? "Nueva reunión" : "Detalle",
      href: path,
    });
  return crumbs;
}
