import type { AreaLevel, SpecialRole } from "./area-roles";

// U2: the menu follows the person's roles. Roles never grant access here —
// every page and RPC still enforces its own rules; this only chooses what to show.
export type NavContext = {
  admin: boolean;
  special: SpecialRole | null;
  areas: { teamId: string; name: string; level: AreaLevel }[];
};
export type NavKey =
  | "inicio"
  | "miArea"
  | "cronograma"
  | "calendario"
  | "personas"
  | "confirmaciones"
  | "canciones"
  | "repertorio"
  | "pedidos"
  | "disponibilidad"
  | "feedback"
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
  item("feedback", "/feedback", "Mi feedback"),
  item("configuracion", "/configuracion", "Configuración"),
];

export function navigationFor(context: NavContext | null) {
  if (!context)
    return {
      primary: legacy.slice(0, 3),
      // «Más» always offered the library and availability, even if the sidebar did not.
      more: [
        ...legacy.slice(3),
        item("canciones", "/canciones", "Biblioteca de canciones"),
        item("repertorio", "/repertorio", "Repertorio y material"),
        item("pedidos", "/pedidos", "Pedidos"),
        item("disponibilidad", "/disponibilidad", "Mi disponibilidad"),
      ],
      all: legacy,
    };
  const producer = context.admin || context.special === "production";
  const hasArea = context.areas.length > 0;
  const bottom: NavItem[] = [
    item("inicio", "/inicio", "Inicio"),
    ...(hasArea ? [item("miArea", "/mi-area", "Mi área")] : []),
    item("cronograma", "/cronograma", "Cronograma"),
    item("calendario", "/calendario", "Calendario"),
  ].slice(0, 3);
  const rest: NavItem[] = [
    ...(producer
      ? [item("personas", "/personas", "Personas y equipos", !context.admin)]
      : []),
    item("confirmaciones", "/confirmaciones", "Confirmaciones"),
    item("canciones", "/canciones", "Biblioteca de canciones"),
    item("repertorio", "/repertorio", "Repertorio y material"),
    item("pedidos", "/pedidos", "Pedidos"),
    item("disponibilidad", "/disponibilidad", "Mi disponibilidad"),
    item("feedback", "/feedback", "Mi feedback"),
    ...(context.admin
      ? [item("administracion", "/administracion", "Administración")]
      : []),
    item("configuracion", "/configuracion", "Configuración"),
  ];
  const present = new Set(bottom.map((i) => i.key));
  const more = [
    ...[
      item("cronograma", "/cronograma", "Cronograma"),
      item("calendario", "/calendario", "Calendario"),
    ].filter((i) => !present.has(i.key)),
    ...rest,
  ];
  return { primary: bottom, more, all: [...bottom, ...more] };
}
