import { expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
// Etapa 11: toda consulta de servidor sobre `meetings` o lista reuniones con el
// criterio `parent_meeting_id`, o está clasificada aquí como lectura por id o con
// otro filtro. Un listado nuevo sin criterio hace fallar esta prueba.
const REVIEWED: Record<string, string> = {
  "src/lib/meeting-nav.ts": "por id",
  // Estado de las reuniones de los avisos ya listados; incluye hijas porque los
  // ensayos también se cancelan.
  // (the list moved from the old /avisos page to «Leer» of the Bandeja)
  "src/lib/bandeja-lectura.ts":
    "por id (estado de reuniones ya listadas en avisos)",
  "src/app/(interno)/cronograma/actions.ts":
    "por id (publicada de una reunión)",
  // Plan 4.3: el ensayo es una reunión con `owner_team_id` y se lee por id
  // desde la pantalla de la reunión.
  "src/lib/rehearsal-meeting.ts": "por id (ensayo = reunión con owner_team_id)",
  "src/app/(interno)/feedback/admin/page.tsx":
    "feedback por programa cerrado (S2)",
  "src/app/(interno)/calendario/page.tsx":
    "por id (equipo propietario de reuniones ya listadas por calendar_overview)",
  "src/app/(interno)/cronograma/[id]/editor-content.tsx": "por id",
  "src/lib/agenda/server.ts": "por id",
  "src/lib/meeting-facts.ts": "por id",
  "src/lib/meeting-visible.ts": "por id",
  // Offline copy: reads the meetings listed by `meeting_list`, which already
  // leaves out child meetings (`parent_meeting_id is null`).
  "src/lib/offline/meetings.ts":
    "por id (reuniones ya listadas por meeting_list)",
  // The strips of the meetings the list already shows (`meeting_list`).
  "src/lib/meeting-desk-load.ts":
    "por id (reuniones ya listadas por meeting_list)",
  "src/lib/agenda/activity-desk-load.ts": "por id",
  "src/lib/bandeja-desk-load.ts": "por id",
  "src/lib/materials-desk-load.ts": "por id",
  // Who served and where: a post in a parallel programme counts too.
  "src/lib/staffing/served.ts": "por puestos confirmados de un equipo",
  "src/lib/people-desk-load.ts": "por puestos de una persona",
  // Leaves out rehearsals; parallel programmes count, they also have posts.
  "src/lib/team-desk-load.ts": "próximas fechas de un equipo, sin ensayos",
  // UX 1a: the published date of the one meeting being staffed.
  "src/lib/staffing/board.ts": "por id",
  "src/lib/share-program/server.ts": "por id",
  // Choque de horario antes de crear: un ensayo hijo a esa hora también cuenta.
  "src/lib/rehearsal-actions.ts": "por equipo dueño, fecha y hora",
  // Trae solo ensayos para descartarlos del aviso de Disponibilidad; los
  // programas paralelos sí cuentan, porque también reciben puestos.
  "src/components/team/team-availability.tsx": "solo ensayos, para excluirlos",
};
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) ? [p] : [];
  });
it("cada consulta sobre meetings excluye hijas o está clasificada", () => {
  const files = walk("src").filter((f) =>
    /\.from\(\s*["']meetings["']\s*\)/.test(readFileSync(f, "utf8")),
  );
  const open = files.filter(
    (f) =>
      !readFileSync(f, "utf8").includes("parent_meeting_id") &&
      !(f in REVIEWED),
  );
  expect(open, "consultas nuevas sobre meetings sin criterio de hija").toEqual(
    [],
  );
  const stale = Object.keys(REVIEWED).filter((f) => !files.includes(f));
  expect(stale).toEqual([]);
});
