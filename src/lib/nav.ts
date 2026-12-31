import { backTo } from "@/lib/back-to";
import type { AreaLevel, SpecialRole } from "./area-roles";

// The menu only chooses what to show. Each page and RPC still authorizes access.
export type NavContext = {
  admin: boolean;
  /** Pastor uses the legacy name «consulta» in the menu context. */
  special: SpecialRole | null;
  /** Level and team id in Programa (area_key «program»), if present. */
  programLevel: AreaLevel | null;
  programTeamId?: string;
  areas: { teamId: string; name: string; level: AreaLevel }[];
  /** Today's published meeting this person may follow live, if any. */
  live?: { meetingId: string } | null;
};

const destinations = {
  inicio: { href: "/inicio", label: "Inicio" },
  bandeja: { href: "/bandeja", label: "Bandeja" },
  cronograma: { href: "/cronograma", label: "Reuniones" },
  enVivo: { href: "/en-vivo", label: "En vivo" },
  calendario: { href: "/calendario", label: "Calendario" },
  equipo: { href: "/mi-area", label: "Equipo" },
  miArea: { href: "/mi-servicio", label: "Mi servicio" },
  recursos: { href: "/recursos", label: "Recursos" },

  personas: { href: "/personas", label: "Personas y equipos" },
  historial: { href: "/administracion/historial", label: "Historial" },
  administracion: { href: "/administracion/reportes", label: "Administración" },
  cuenta: { href: "/cuenta", label: "Mi cuenta" },
};
export type NavKey = keyof typeof destinations;
export type NavItem = {
  key: NavKey;
  href: string;
  label: string;
  readOnly?: boolean;
  /** Other routes that belong to this destination (its tabs). */
  alsoPaths?: string[];
};

/** Shared by the sidebar and «Más»; empty groups are not drawn. */
export const menuGroups: { title: string; keys: NavKey[] }[] = [
  {
    title: "Reuniones",
    keys: ["inicio", "bandeja", "cronograma", "enVivo", "miArea"],
  },
  { title: "Biblioteca", keys: ["recursos"] },
  { title: "Personas", keys: ["equipo", "personas", "historial"] },
  { title: "Cuenta", keys: ["administracion", "cuenta"] },
];

/** Admin or Programa Responsable: the roles that replaced Producción. */
export const isProducer = (
  context: Pick<NavContext, "admin" | "programLevel">,
) => context.admin || context.programLevel === "responsible";

export type MenuRole =
  | "admin"
  | "coordinator"
  | "teamLead"
  | "programMember"
  | "member"
  | "pastor"
  | "unassigned"
  | "unknown";
type MenuProfile = {
  work: NavKey;
  links: NavKey[];
  coverage?: boolean;
};
const roleMenu: Record<MenuRole, MenuProfile> = {
  admin: {
    work: "cronograma",
    // 22/12/2026: Admin and Coordinación follow every team, so they get
    // «Equipo» in «Más» (creating a team and its people live there).
    links: ["equipo", "personas", "historial", "administracion"],
    coverage: true,
  },
  coordinator: {
    work: "cronograma",
    links: ["equipo", "miArea", "personas", "historial"],
    coverage: true,
  },
  teamLead: {
    work: "equipo",
    links: ["cronograma", "miArea", "personas", "historial"],
    coverage: true,
  },
  // DECISIONS 13/12/2026: quien arma la reunión tiene «Reuniones» en la barra.
  programMember: {
    work: "cronograma",
    links: ["miArea", "personas"],
    coverage: true,
  },
  // «Mi servicio» moved to «Más»: the bar's third slot is «Reuniones» for all.
  member: {
    work: "cronograma",
    links: ["miArea", "personas"],
  },
  pastor: {
    work: "cronograma",
    links: [],
  },
  unassigned: {
    work: "cronograma",
    links: [],
  },
  unknown: {
    work: "cronograma",
    links: ["personas"],
  },
};

/** The person's roles, highest first; never empty. */
export function menuRoles(context: NavContext | null): MenuRole[] {
  if (!context) return ["unknown"];
  const roles: MenuRole[] = [];
  if (context.admin) roles.push("admin");
  if (context.programLevel === "responsible") roles.push("coordinator");
  if (
    context.areas.some(
      (a) => a.level === "responsible" && a.teamId !== context.programTeamId,
    )
  )
    roles.push("teamLead");
  if (context.programLevel === "collaborator") roles.push("programMember");
  if (context.areas.some((a) => a.level === "collaborator"))
    roles.push("member");
  if (context.special === "consulta") roles.push("pastor");
  return roles.length ? roles : ["unassigned"];
}

/** Highest role picks the work slot; every matching profile adds its links. */
const profilesFor = (context: NavContext | null): MenuProfile[] =>
  menuRoles(context).map((role) => roleMenu[role]);

// When menu reads fail for a signed-in user, don't offer «Ingresar».
export type NavAccess =
  "anonymous" | "pending" | "approved" | "loading" | "unavailable";

export function navigationFor(
  context: NavContext | null,
  access: NavAccess = "approved",
) {
  if (access !== "approved") return { access, primary: [], more: [], all: [] };

  const profiles = profilesFor(context);
  // DECISIONS 10/12/2026: one «Reuniones» entry with the «Calendario / Lista»
  // views, for every role (L2: the Integrante gets the List too).
  const keys = new Set<NavKey>(["cronograma", "recursos", "cuenta"]);
  // The library holds nothing for who is only Pastor.
  if (menuRoles(context).every((role) => role === "pastor"))
    keys.delete("recursos");
  for (const { work, links } of profiles) {
    keys.add(work);
    for (const key of links) keys.add(key);
  }
  const coverage = profiles.some((profile) => profile.coverage);
  const live = context?.live;
  const entry = (key: NavKey): NavItem => {
    const item: NavItem = { key, ...destinations[key] };
    if (key === "enVivo" && live) item.href = `/en-vivo/${live.meetingId}`;
    if (key === "cronograma")
      item.alsoPaths = coverage
        ? ["/calendario", "/cobertura"]
        : ["/calendario"];
    // A note's own page belongs to the Bandeja, so it marks it in the bar.
    if (key === "bandeja") item.alsoPaths = ["/notas"];
    if (key === "personas" && context) item.readOnly = !context.admin;
    return item;
  };

  const primary = [
    entry("inicio"),
    entry("bandeja"),
    entry(live ? "enVivo" : profiles[0].work),
  ];
  for (const { key } of primary) keys.delete(key);
  const more = (Object.keys(destinations) as NavKey[])
    .filter((key) => keys.has(key))
    .map(entry);
  return { access, primary, more, all: [...primary, ...more] };
}

// Breadcrumb for the desktop top bar: the deepest destination that owns the path.
export function ownsPath(entry: NavItem, path: string) {
  return [entry.href, ...(entry.alsoPaths ?? [])].some(
    (base) => path === base || path.startsWith(`${base}/`),
  );
}
// Subpages that have a name of their own; the rest are a «Detalle».
const CRUMB_LABELS: Record<string, string> = {
  "/cronograma/nueva": "Nueva reunión",
  "/calendario": "Calendario",
  "/cobertura": "Cobertura",
  "/personas/cargar": "Cargar personas",
  "/personas/invitar": "Invitar a varios",
};

/** The deepest destination that owns the path (the current section). */
function deepestOwner(items: NavItem[], path: string) {
  return items
    .filter((entry) => ownsPath(entry, path))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

const MEETING_PATH = /^\/(cronograma|repertorio|material)\/[0-9a-f-]{36}(\/|$)/;

/**
 * The item of the bottom bar to mark (E4, option 6). Inside a meeting it is the
 * section you came from, the same one «‹» goes back to (`?volver=`, else the
 * Cronograma). Elsewhere, the section that owns the path. A section that is not
 * in the bar marks «Más», the item that leads to it.
 */
export function bottomCurrent(
  navigation: { primary: NavItem[]; all: NavItem[] },
  path: string,
  volver?: string,
): string | undefined {
  const meeting = MEETING_PATH.test(path);
  const owner = deepestOwner(
    navigation.all,
    meeting ? backTo(volver).href.split("?")[0] : path,
  );
  if (navigation.primary.some((entry) => entry.href === owner)) return owner;
  // «Mi cuenta» and «Paso a paso» open from «Más» without being sections.
  return owner || meeting || ["/mas", "/cuenta", "/ayuda"].includes(path)
    ? "/mas"
    : undefined;
}

export function navCrumbs(items: NavItem[], path: string) {
  const section = items
    .filter((entry) => ownsPath(entry, path))
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (!section) return [];
  const crumbs = [{ label: section.label, href: section.href }];
  if (path !== section.href)
    crumbs.push({
      label: CRUMB_LABELS[path] ?? "Detalle",
      href: path,
    });
  return crumbs;
}
