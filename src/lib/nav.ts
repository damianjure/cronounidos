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
  | "miArea"
  | "enVivo"
  | "proxima"
  | "cronograma"
  | "calendario"
  | "cobertura"
  | "personas"
  | "confirmaciones"
  | "canciones"
  | "repertorio"
  | "pedidos"
  | "notas"
  | "disponibilidad"
  | "feedback"
  | "historial"
  | "administracion"
  | "configuracion";
export type NavItem = {
  key: NavKey;
  href: string;
  label: string;
  readOnly?: boolean;
};

const item = (
  key: NavKey,
  href: string,
  label: string,
  readOnly?: boolean,
) => ({
  key,
  href,
  label,
  ...(readOnly === undefined ? {} : { readOnly }),
});

// What every signed-in person has, and what an unknown role falls back to.
const legacy: NavItem[] = [
  item("inicio", "/inicio", "Inicio"),
  item("cronograma", "/cronograma", "Cronograma"),
  item("calendario", "/calendario", "Calendario"),
  item("personas", "/personas", "Personas y equipos"),
  item("confirmaciones", "/confirmaciones", "Confirmaciones"),
  item("feedback", "/feedback", "Feedback"),
  item("configuracion", "/configuracion", "Configuración"),
];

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
  if (!context)
    return {
      access,
      primary: legacy.slice(0, 3),
      // «Más» always offered the library and availability, even if the sidebar did not.
      more: [
        ...legacy.slice(3),
        item("canciones", "/canciones", "Biblioteca de canciones"),
        item("repertorio", "/repertorio", "Repertorio y material"),
        item("pedidos", "/pedidos", "Pedidos"),
        item("notas", "/notas", "Notas entre equipos"),
        item("disponibilidad", "/disponibilidad", "Disponibilidad"),
      ],
      all: legacy,
    };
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
  const crono = item("cronograma", "/cronograma", "Cronograma");
  const calendario = item("calendario", "/calendario", "Calendario");
  const confirmaciones = item(
    "confirmaciones",
    "/confirmaciones",
    "Confirmaciones",
  );
  const pedidos = item("pedidos", "/pedidos", "Pedidos");
  const notas = item("notas", "/notas", "Notas entre equipos");
  const personas = item(
    "personas",
    "/personas",
    "Personas y equipos",
    !context.admin,
  );
  const miArea = item("miArea", "/mi-area", "Mi equipo");
  const live = context.live
    ? item("enVivo", `/en-vivo/${context.live.meetingId}`, "En vivo")
    : null;
  // On days without a meeting, Producción/Admin reach the next one from «Más»:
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
  const present = <T>(entries: (T | null | false)[]) =>
    entries.filter(Boolean) as T[];
  const bottom: NavItem[] = producer
    ? present([
        item("inicio", "/inicio", "Inicio"),
        crono,
        live,
        context.admin ? personas : pedidos,
      ])
    : present([
        item("inicio", "/inicio", "Inicio"),
        !member && crono,
        hasArea && miArea,
        live ?? calendario,
      ]);
  const rest: NavItem[] = present([
    producer && hasArea && miArea,
    calendario,
    // Same audience as can_view_coverage: Producción/Admin and area leaders.
    (producer || responsible) &&
      item("cobertura", "/cobertura", "Matriz de cobertura"),
    !member && confirmaciones,
    next,
    // Personas: Admin and Programa (incl. Colabora), and the Responsable of an
    // area for their own team. A Colabora also gets the read-only directory
    // of teammates, Responsables and Admins (row-filtered by RLS).
    (producer ||
      programStaff ||
      responsible ||
      context.areas.some((a) => a.level === "collaborator")) &&
      personas,
    item("canciones", "/canciones", "Biblioteca de canciones"),
    item("repertorio", "/repertorio", "Repertorio y material"),
    !member && pedidos,
    // Notes: anyone in a team can send and read; the page enforces who may.
    (hasArea || producer) && notas,
    item("disponibilidad", "/disponibilidad", "Disponibilidad"),
    item("feedback", "/feedback", "Feedback"),
    // Administración reaches it from its tabs; a Responsable reads their team's.
    !context.admin &&
      responsible &&
      item("historial", "/administracion/historial", "Historial"),
    context.admin &&
      item("administracion", "/administracion", "Administración"),
    item("configuracion", "/configuracion", "Configuración"),
  ]);
  const shown = new Set(bottom.map((i) => i.key));
  const more = rest.filter((i) => !shown.has(i.key));
  return { access, primary: bottom, more, all: [...bottom, ...more] };
}

// Breadcrumb for the desktop top bar: the deepest destination that owns the path.
export function navCrumbs(items: NavItem[], path: string) {
  const section = items
    .filter((entry) => path === entry.href || path.startsWith(`${entry.href}/`))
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
