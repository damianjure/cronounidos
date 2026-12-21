import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({
    children,
    replace,
    ...props
  }: React.ComponentProps<"a"> & { replace?: boolean }) =>
    React.createElement(
      "a",
      { ...props, "data-replace": replace || undefined },
      children,
    ),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: vi.fn() }));

import { MeetingMoments } from "@/components/meeting/meeting-nav";
import { backTo, originQuery } from "@/lib/back-to";
import { visibleMoments, type MeetingNav } from "@/lib/meeting-nav";

const nav: MeetingNav = {
  title: "Culto ficticio",
  date: "2026-12-13",
  status: "published",
  published: true,
  canPlan: true,
  liveStarted: true,
  canEdit: false,
  canShare: true,
  canStaff: true,
  teams: [],
};
const draw = (over: Partial<MeetingNav>, extra: object = {}) =>
  renderToStaticMarkup(
    React.createElement(MeetingMoments, {
      id: "m1",
      nav: { ...nav, ...over },
      moment: "preparar",
      sub: "programa",
      ...extra,
    }),
  );

it("goes back to Cobertura on its month and meeting, or to the Bandeja", () => {
  expect(backTo("puestos", "2026-12-13", "m1")).toEqual({
    href: "/cobertura?month=2026-12&reunion=m1",
    label: "Cobertura",
  });
  expect(backTo("notificaciones")).toEqual({
    href: "/bandeja?tab=leer",
    label: "Bandeja",
  });
  expect(originQuery("puestos")).toBe("?volver=puestos");
  expect(originQuery("https://example.com")).toBe("");
});
it("goes back to Canciones or Mi servicio when a meeting is opened from there", () => {
  expect(backTo("canciones")).toEqual({
    href: "/canciones",
    label: "Canciones",
  });
  expect(backTo("mi-servicio")).toEqual({
    href: "/mi-servicio",
    label: "Mi servicio",
  });
  expect(originQuery("canciones")).toBe("?volver=canciones");
  expect(originQuery("mi-servicio")).toBe("?volver=mi-servicio");
});
it("keeps the origin on every tab and adds no history, except the live one", () => {
  const html = draw({ date: "2026-12-01" }, { volver: "inicio" });
  expect(html).toMatch(
    /href="\/cronograma\/m1\/personas\?volver=inicio"[^>]*data-replace/,
  );
  expect(html).toContain('href="/cronograma/m1/cierre?volver=inicio"');
  expect(html).toContain('href="/cronograma/m1/en-vivo?volver=inicio"');
});
it("offers neither En vivo nor Cierre on a cancelled meeting", () => {
  expect(visibleMoments({ ...nav, status: "cancelled" })).toEqual(["preparar"]);
  const cancelled = draw({ status: "cancelled" });
  expect(cancelled).not.toContain("/en-vivo");
  expect(cancelled).not.toContain("/cierre");
});
it("leaves date and Compartir to the screen that already has them", () => {
  const html = draw({}, { bare: true });
  expect(html).not.toContain("Compartir");
  expect(html).not.toContain("reunion-date");
});
