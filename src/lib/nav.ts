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
  respuestas: { href: "/respuestas", label: "Responder" },
  cronograma: { href: "/cronograma", label: "Reuniones" },
  enVivo: { href: "/en-vivo", label: "En vivo" },
  calendario: { href: "/calendario", label: "Calendario" },
  equipo: { href: "/mi-area/equipo", label: "Equipo" },
  miArea: { href: "/mi-servicio", label: "Mi servicio" },
  recursos: { href: "/recursos", label: "Recursos" },
  notas: { href: "/notas", label: "Notas" },
  pedidos: { href: "/pedidos", label: "Pedidos" },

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
    keys: ["inicio", "respuestas", "cronograma", "enVivo", "equipo", "miArea"],
  },
  { title: "Entre equipos", keys: ["notas", "pedidos"] },
  { title: "Biblioteca", keys: ["recursos"] },
  { title: "Personas", keys: ["personas", "historial"] },
  { title: "Cuenta", keys: ["administracion", "cuenta"] },
];

/** Only the bottom bar uses the short label. */
export const bottomLabel = (entry: Pick<NavItem, "key" | "label">) =>
  entry.key === "cronograma" ? "Reus" : entry.label;

/** Admin or Programa Responsable: the roles that replaced Producción. */
export const isProducer = (
  context: Pick<NavContext, "admin" | "programLevel">,
) => context.admin || context.programLevel === "responsible";

type MenuRole =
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
  tabs: ("notas" | "pedidos")[];
  coverage?: boolean;
};
const roleMenu: Record<MenuRole, MenuProfile> = {
  admin: {
    work: "cronograma",
    links: ["notas", "personas", "historial", "administracion"],
    tabs: ["notas", "pedidos"],
    coverage: true,
  },
  coordinator: {
    work: "cronograma",
    links: ["miArea", "notas", "personas", "historial"],
    tabs: ["notas", "pedidos"],
    coverage: true,
  },
  teamLead: {
    work: "equipo",
    links: ["cronograma", "miArea", "notas", "personas", "historial"],
    tabs: ["notas", "pedidos"],
    coverage: true,
  },
  programMember: {
    work: "miArea",
    links: ["cronograma", "notas", "personas"],
    tabs: ["notas", "pedidos"],
    coverage: true,
  },
  member: {
    work: "miArea",
    links: ["notas", "personas"],
    tabs: ["notas"],
  },
  pastor: {
    work: "pedidos",
    links: ["cronograma"],
    tabs: ["pedidos"],
  },
  unassigned: {
    work: "cronograma",
    links: ["notas"],
    tabs: ["pedidos"],
  },
  unknown: {
    work: "cronograma",
    links: ["notas", "personas"],
    tabs: ["notas", "pedidos"],
  },
};

/** Highest role picks the work slot; every matching profile adds its links. */
function profilesFor(context: NavContext | null): MenuProfile[] {
  if (!context) return [roleMenu.unknown];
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
  return roles.length
    ? roles.map((role) => roleMenu[role])
    : [roleMenu.unassigned];
}

const tabsFor = (profiles: MenuProfile[]) => ({
  notas: profiles.some(({ tabs }) => tabs.includes("notas")),
  pedidos: profiles.some(({ tabs }) => tabs.includes("pedidos")),
});
export const menuTabsFor = (context: NavContext | null) =>
  tabsFor(profilesFor(context));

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
  for (const { work, links } of profiles) {
    keys.add(work);
    for (const key of links) keys.add(key);
  }
  // Tabs share the «Notas y pedidos» entry.
  if (keys.has("notas")) keys.delete("pedidos");

  const tabs = tabsFor(profiles);
  const coverage = profiles.some((profile) => profile.coverage);
  const live = context?.live;
  const entry = (key: NavKey): NavItem => {
    const item: NavItem = { key, ...destinations[key] };
    if (key === "enVivo" && live) item.href = `/en-vivo/${live.meetingId}`;
    if (key === "cronograma")
      item.alsoPaths = coverage
        ? ["/calendario", "/cobertura"]
        : ["/calendario"];
    if (key === "notas" && tabs.pedidos) {
      item.label = "Notas y pedidos";
      item.alsoPaths = ["/pedidos"];
    }
    if (key === "personas" && context) item.readOnly = !context.admin;
    return item;
  };

  const primary = [
    entry("inicio"),
    entry("respuestas"),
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
  "/cobertura": "Puestos",
  "/cobertura/personas": "Personas",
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
 * Cronograma); when that section is not in the bar, «Más». Elsewhere, the
 * section that owns the path, as before.
 */
export function bottomCurrent(
  navigation: { primary: NavItem[]; all: NavItem[] },
  path: string,
  volver?: string,
): string | undefined {
  if (!MEETING_PATH.test(path)) return deepestOwner(navigation.all, path);
  const origin = backTo(volver).href.split("?")[0];
  const owner = deepestOwner(navigation.all, origin);
  return owner && navigation.primary.some((entry) => entry.href === owner)
    ? owner
    : "/mas";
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
