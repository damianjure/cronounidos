import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/(interno)/personas/actions", () => ({
  setTeamResponsibleForPerson: vi.fn(),
}));
import { ResponsibleControl } from "@/components/directory/responsible-control";

const base = {
  teamId: "70000000-0000-4000-8000-000000000001",
  personId: "70000000-0000-4000-8000-000000000002",
  teamName: "Sonido",
};
const html = (o: {
  isResponsible: boolean;
  hasAccount: boolean;
  proposed?: boolean;
}) =>
  renderToStaticMarkup(createElement(ResponsibleControl, { ...base, ...o }));

it("con cuenta activa ofrece «Hacer responsable» y avisa que es una propuesta", () => {
  const h = html({ isResponsible: false, hasAccount: true });
  expect(h).toContain("Hacer responsable");
  expect(h).toContain('name="enabled" value="on"');
  expect(h).toContain("Le llega una propuesta");
  expect(h).not.toContain("disabled");
});

it("sin cuenta activa el botón está apagado y dice por qué", () => {
  const h = html({ isResponsible: false, hasAccount: false });
  expect(h).toContain("disabled");
  expect(h).toContain("No tiene cuenta activa");
  expect(h).not.toContain('name="enabled"');
});

it("si ya es responsable ofrece quitar (con confirmación), nunca «Hacer responsable»", () => {
  const h = html({ isResponsible: true, hasAccount: true });
  expect(h).toContain("Quitar como Responsable");
  expect(h).not.toContain("Hacer responsable");
  expect(h).not.toContain('name="enabled" value="on"');
});

it("con la propuesta enviada lo dice y no ofrece mandarla de nuevo", () => {
  const h = html({ isResponsible: false, hasAccount: true, proposed: true });
  expect(h).toContain("Propuesta enviada");
  expect(h).toContain("Falta que la acepte");
  expect(h).not.toContain("Hacer responsable");
  expect(h).not.toContain("<form");
});
