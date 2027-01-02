import { expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { CoverageMonthNav } from "@/components/coverage-tabs";
import { CoverageMatrix } from "@/components/coverage-matrix";
import { monthCoverageStats, type MatrixRow } from "@/lib/staffing/coverage";
vi.mock("next/link", () => ({
  useLinkStatus: () => ({ pending: false }),
  default: ({ children, ...props }: React.ComponentProps<"a">) =>
    React.createElement("a", props, children),
}));

it("el mes se escribe una vez, entre las flechas", () => {
  const html = renderToStaticMarkup(
    React.createElement(CoverageMonthNav, {
      base: "/cobertura",
      label: "noviembre de 2026",
      previous: "2026-10",
      next: "2026-12",
    }),
  );
  expect(html.match(/noviembre de 2026/g)).toHaveLength(1);
  expect(html).toContain("/cobertura?month=2026-10");
});
it("«Hoy» vuelve al mes actual y solo aparece desde otro mes", () => {
  const nav = (isCurrent: boolean) =>
    renderToStaticMarkup(
      React.createElement(CoverageMonthNav, {
        base: "/cobertura",
        label: "noviembre de 2026",
        previous: "2026-10",
        next: "2026-12",
        isCurrent,
      }),
    );
  expect(nav(true)).not.toContain("Hoy");
  expect(nav(false)).toMatch(
    /<a[^>]*href="\/cobertura"[^>]*aria-label="Hoy, mes actual"[^>]*>Hoy/,
  );
});
it("la leyenda y la aclaración quedan plegadas en «Cómo funciona»", () => {
  const html = renderToStaticMarkup(
    React.createElement(CoverageMatrix, { meetings: [], rows: [] }),
  );
  expect(html).not.toContain("Cómo funciona"); // sin reuniones no hay nada que explicar
  const row: MatrixRow = {
    meetingId: "m1",
    teamId: "t1",
    teamName: "Técnica",
    roleId: "r1",
    roleName: "Audio",
    priority: "critical",
    status: null,
  };
  const full = renderToStaticMarkup(
    React.createElement(CoverageMatrix, {
      meetings: [{ id: "m1", title: "Culto", date: "2026-11-22" }],
      rows: [row],
    }),
  );
  expect(full).toMatch(/<details[^>]*>\s*<summary>Cómo funciona/);
  expect(full).toContain(
    "Los puestos opcionales no cuentan. Si falta confirmar uno crítico, nunca se ve en verde.",
  );
});
it("«Para atender» trae el porcentaje de cada reunión sin cambiar el cálculo", () => {
  const mk = (status: MatrixRow["status"], priority: MatrixRow["priority"]) =>
    ({
      meetingId: "m1",
      teamId: "t",
      teamName: "T",
      roleId: crypto.randomUUID(),
      roleName: "R",
      priority,
      status,
    }) as MatrixRow;
  const stats = monthCoverageStats(
    [{ id: "m1", title: "Culto", date: "2026-11-22" }],
    [
      mk("confirmed", "required"),
      mk("pending", "critical"),
      mk("unavailable", "required"),
      mk(null, "optional"),
    ],
    "2026-11-16",
  );
  expect(stats.attention[0]).toMatchObject({
    missing: 2,
    total: 3,
    percent: 33,
    criticalMissing: 1,
  });
  expect(stats.pending).toBe(1);
  expect(stats.unavailable).toBe(1);
  expect(stats.criticalOpen).toBe(1);
});
it("las pantallas ya no tienen los enlaces cruzados ni los textos que sobran", () => {
  const read = (p: string) => readFileSync(p, "utf8");
  const cal = read("src/app/(interno)/calendario/page.tsx");
  const pue = read("src/app/(interno)/cobertura/page.tsx");
  expect(cal).not.toContain("Ver matriz de cobertura");
  expect(cal).not.toContain("no incluye los opcionales");
  expect(pue).not.toContain("sin exponer datos personales");
  expect(pue).not.toContain("Nada pendiente");
  // Las tres vistas de «Reuniones», iguales en todas (DECISIONS 30/12/2026).
  expect(cal).toMatch(
    /<MeetingViews\s+current="calendario"\s+month=\{month\}\s+coverage=\{canSeeCoverage === true\}/,
  );
  expect(pue).toContain('<MeetingViews current="cobertura" month={month}');
  expect(cal).not.toContain("Ver como lista");
  expect(cal).not.toContain("Cobertura del mes");
  // Cobertura es una vista de «Reuniones»: mismo título que su pestaña.
  for (const page of [cal, pue]) {
    expect(page).toContain("<h1>Reuniones</h1>");
    expect(page).not.toContain("<h1>Calendario</h1>");
  }
});

it("«Aún no lo sé» cuenta como pendiente en la cobertura del mes, nunca como confirmado", () => {
  const mk = (status: MatrixRow["status"], priority: MatrixRow["priority"]) =>
    ({
      meetingId: "m1",
      teamId: "t",
      teamName: "Equipo",
      roleId: "r",
      roleName: "Rol",
      priority,
      status,
    }) as MatrixRow;
  const stats = monthCoverageStats(
    [{ id: "m1", title: "Culto", date: "2026-11-22" }],
    [
      mk("confirmed", "required"),
      mk("unsure", "critical"),
      mk("pending", "required"),
    ],
    "2026-11-16",
  );
  expect(stats.attention[0]).toMatchObject({
    missing: 2,
    pending: 2,
    criticalMissing: 1,
  });
  expect(stats.pending).toBe(2);
  expect(stats.criticalOpen).toBe(1);
});

it("el total del mes cuenta lo mismo que «Para atender»: solo lo que viene", () => {
  const mk = (meetingId: string, status: MatrixRow["status"]) =>
    ({
      meetingId,
      teamId: "t",
      teamName: "T",
      roleId: crypto.randomUUID(),
      roleName: "R",
      priority: "required",
      status,
    }) as MatrixRow;
  const stats = monthCoverageStats(
    [
      { id: "past", title: "Sin cerrar", date: "2026-11-15" },
      { id: "today", title: "Hoy", date: "2026-11-16" },
    ],
    [
      mk("past", "pending"),
      mk("past", "unavailable"),
      mk("today", "confirmed"),
    ],
    "2026-11-16",
  );
  expect(stats).toMatchObject({
    confirmed: 1,
    total: 1,
    percent: 100,
    pending: 0,
    unavailable: 0,
    attention: [],
  });
});
