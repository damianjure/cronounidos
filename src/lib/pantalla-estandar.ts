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
  // Tanda 2, bloque 1 (02/12/2026).
  "/administracion/iglesia",
  "/administracion/reportes",
  "/administracion/historial",
  "/administracion/diagnostico",
  "/feedback/admin",
  "/cronograma/catalogos",
  "/cronograma/catalogos/plantilla-nueva",
  "/mi-area/equipo",
  "/cobertura",
  "/cobertura/personas",
  // Tanda 2, bloque 2.
  "/calendario",
  "/canciones",
  "/repertorio",
  "/recursos",
  "/mas",
] as const;

// One-segment detail pages that follow the standard (tanda 2, bloque 3).
const DETAIL = [
  /^\/personas\/[^/]+$/,
  /^\/repertorio\/[^/]+$/,
  // Contenido de un equipo (07/12/2026).
  /^\/cronograma\/[^/]+\/equipos\/[^/]+$/,
  // Compartir todo junto (09/12/2026).
  /^\/cronograma\/[^/]+\/compartir$/,
  // Observación, Nota, Material y Resumen (10/12/2026).
  /^\/cronograma\/[^/]+\/observacion$/,
  /^\/cronograma\/[^/]+\/resumen$/,
  /^\/notas\/[^/]+$/,
  /^\/material\/[^/]+$/,
  // Cierre y Ver (10/12/2026).
  /^\/cronograma\/[^/]+\/cierre$/,
  /^\/cronograma\/[^/]+\/ver$/,
];

export function usesPageStandard(path: string): boolean {
  const clean = path.replace(/\/+$/, "") || "/";
  return (
    (EXACT as readonly string[]).includes(clean) ||
    DETAIL.some((pattern) => pattern.test(clean))
  );
}
