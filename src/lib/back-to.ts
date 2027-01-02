const ORIGINS = [
  "inicio",
  "calendario",
  "calendario-dia",
  "puestos",
  "notificaciones",
  "canciones",
  "mi-servicio",
] as const;
type Origin = (typeof ORIGINS)[number];
const isOrigin = (value: string | undefined): value is Origin =>
  ORIGINS.includes(value as Origin);

/** «?volver=…» to keep on the links of a screen; empty for any other value. */
export function originQuery(volver: string | undefined) {
  return isOrigin(volver) ? `?volver=${volver}` : "";
}

/**
 * Where «‹ destino» goes, from the screen that opened this one (`?volver=`). A
 * closed list: the address never decides the destination by itself.
 */
export function backTo(
  volver: string | undefined,
  date?: string,
  meetingId?: string,
) {
  const month = date ? `?month=${date.slice(0, 7)}` : "";
  // From the meeting's own «Lo que falta». Not in ORIGINS: the meeting's tabs
  // must not keep it, or «Programa» would point back at itself.
  if (volver === "reunion" && meetingId)
    return { href: `/cronograma/${meetingId}`, label: "Reunión" };
  if (volver === "inicio") return { href: "/inicio", label: "Inicio" };
  if (volver === "calendario")
    return { href: `/calendario${month}`, label: "Calendario" };
  // Opened from a chosen day: back to that same day.
  if (volver === "calendario-dia")
    return {
      href: date ? `/calendario${month}&dia=${date}` : "/calendario",
      label: "Calendario",
    };
  if (volver === "puestos")
    return {
      href:
        month && meetingId
          ? `/cobertura${month}&reunion=${meetingId}`
          : `/cobertura${month}`,
      label: "Cobertura",
    };
  if (volver === "notificaciones")
    return { href: "/bandeja?tab=leer", label: "Bandeja" };
  if (volver === "canciones") return { href: "/canciones", label: "Canciones" };
  if (volver === "mi-servicio")
    return { href: "/mi-servicio", label: "Mi servicio" };
  return { href: "/cronograma", label: "Reuniones" };
}
