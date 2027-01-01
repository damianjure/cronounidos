import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { AdminTabs } from "@/components/admin/admin-tabs";

it("Administración keeps Reportes, Historial, Diagnóstico, Iglesia and Agenda pública, with the current one marked", () => {
  const html = renderToStaticMarkup(AdminTabs({ current: "reportes" }));
  expect(html).toContain('aria-label="Secciones de administración"');
  for (const [label, href] of [
    ["Reportes", "/administracion/reportes"],
    ["Historial", "/administracion/historial"],
    ["Diagnóstico", "/administracion/diagnostico"],
    ["Iglesia", "/administracion/iglesia"],
    ["Agenda pública", "/administracion/agenda"],
  ])
    expect(html).toMatch(new RegExp(`href="${href}"[^>]*>${label}<`));
  // Accesos and Personas moved to «Personas y equipos».
  expect(html).not.toContain(">Accesos<");
  expect(html).not.toContain(">Personas<");
  expect(html.match(/<a /g)).toHaveLength(5);
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  expect(html).toMatch(
    /aria-current="page"[^>]*href="\/administracion\/reportes"/,
  );
});

it("ADM-4/ADM-14: the screens ask for their independent reads in one batch", () => {
  const invitaciones = readFileSync(
    "src/components/personas/invitaciones.tsx",
    "utf8",
  );
  const batch = invitaciones.slice(invitaciones.indexOf("await Promise.all(["));
  expect(batch.slice(0, batch.indexOf("]);"))).toContain("invitation_history");
  const porAprobar = readFileSync("src/lib/por-aprobar.ts", "utf8");
  const pending = porAprobar.slice(
    porAprobar.indexOf(
      "await Promise.all([",
      porAprobar.indexOf("export async function loadPorAprobar("),
    ),
  );
  expect(pending.slice(0, pending.indexOf("]);"))).toContain(
    "loadTeamRequestInbox",
  );
  const reports = readFileSync(
    "src/app/(interno)/administracion/reportes/page.tsx",
    "utf8",
  );
  expect(reports).toMatch(
    /Promise\.all\(\[[\s\S]*admin_report[\s\S]*timing_report/,
  );
});
