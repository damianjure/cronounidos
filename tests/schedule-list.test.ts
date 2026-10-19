import { expect, it } from "vitest";
import {
  listFilters,
  listHref,
  escapeSearch,
  isSectionActive,
} from "@/lib/schedule-list";
it("listas: próximos por defecto, fecha argentina y parámetros acotados", () => {
  const now = new Date("2026-10-20T01:00:00Z");
  expect(listFilters({}, now)).toEqual({
    view: "upcoming",
    status: "all",
    q: "",
    page: 1,
    today: "2026-10-19",
  });
  expect(
    listFilters(
      { view: "history", status: "cancelled", q: " ensayo ", page: "2" },
      now,
    ),
  ).toMatchObject({
    view: "history",
    status: "cancelled",
    q: "ensayo",
    page: 2,
  });
  expect(
    listFilters(
      { view: "bad", status: "sql", page: "-1", q: "x".repeat(200) },
      now,
    ),
  ).toMatchObject({
    view: "upcoming",
    status: "all",
    page: 1,
    q: "x".repeat(100),
  });
  expect(
    listFilters({ page: ["2", "3"], status: ["draft"] }, now),
  ).toMatchObject({ page: 1, status: "all" });
});
it("búsqueda literal y paginación conservan filtros sin inyectar una expresión", () => {
  expect(escapeSearch("50%_\\test")).toBe("50\\%\\_\\\\test");
  const f = listFilters({
    view: "history",
    status: "finished",
    q: "oración & música",
    page: "3",
  });
  expect(listHref(f, 2)).toContain("page=2");
  const parsed = new URL(listHref(f, 2), "https://example.invalid");
  expect(parsed.searchParams.get("q")).toBe("oración & música");
  expect(parsed.searchParams.get("view")).toBe("history");
  expect(parsed.searchParams.get("status")).toBe("finished");
});
it("la sección activa incluye descendientes, no prefijos parecidos", () => {
  expect(isSectionActive("/cronograma/123/ver", "/cronograma")).toBe(true);
  expect(isSectionActive("/cronograma", "/cronograma")).toBe(true);
  expect(isSectionActive("/cronogramas", "/cronograma")).toBe(false);
  expect(isSectionActive("/", "/inicio")).toBe(false);
});
