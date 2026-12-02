// Screens migrated to the page standard (DESIGN.md «Estándar de pantalla»).
// The shell adds the `estandar` class to <main> for these routes, so the shared
// block in globals.css applies. Migrate a screen by adding it here, in the same
// change that records it in docs/PENDIENTES.md. Inicio and Preparar › Personas
// keep their own scoped classes (`.vista-inicio`, `.vista-personas-reunion`).
const EXACT = [
  "/respuestas",
  "/avisos",
  "/mi-servicio",
  "/mi-area",
  "/pedidos",
  "/notas",
  "/cuenta",
  "/personas",
  "/cronograma",
  "/cronograma/nueva",
] as const;

export function usesPageStandard(path: string): boolean {
  const clean = path.replace(/\/+$/, "") || "/";
  return (EXACT as readonly string[]).includes(clean);
}
