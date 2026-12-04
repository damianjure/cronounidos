/**
 * Where «‹ destino» goes, from the screen that opened this one (`?volver=`). A
 * closed list: the address never decides the destination by itself.
 */
export function backTo(volver: string | undefined, date?: string) {
  if (volver === "inicio") return { href: "/inicio", label: "Inicio" };
  if (volver === "calendario")
    return {
      href: date ? `/calendario?month=${date.slice(0, 7)}` : "/calendario",
      label: "Calendario",
    };
  return { href: "/cronograma", label: "Cronograma" };
}
