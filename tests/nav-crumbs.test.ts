import { expect, it } from "vitest";
import { navCrumbs, type NavItem } from "../src/lib/nav";
import { editorDetailSubtitle } from "../src/lib/editor/presentation";

const items = [
  { key: "cronograma", href: "/cronograma", label: "Cronograma" },
  { key: "calendario", href: "/calendario", label: "Calendario" },
] as NavItem[];

it("crumbs match the exact path or a child, never a shared prefix", () => {
  expect(navCrumbs(items, "/cronograma")).toEqual([
    { label: "Cronograma", href: "/cronograma" },
  ]);
  expect(navCrumbs(items, "/cronograma/abc").at(-1)?.label).toBe("Detalle");
  expect(navCrumbs(items, "/cronograma/nueva").at(-1)?.label).toBe(
    "Nueva reunión",
  );
  expect(navCrumbs(items, "/cronogramas")).toEqual([]);
  const people = [
    { key: "personas", href: "/personas", label: "Personas y equipos" },
  ] as NavItem[];
  expect(navCrumbs(people, "/personas/invitar").at(-1)?.label).toBe(
    "Invitar a varios",
  );
  expect(navCrumbs(people, "/personas/cargar").at(-1)?.label).toBe(
    "Cargar personas",
  );
});
it("the sheet subtitle joins type, start and minutes without repeating the name", () => {
  expect(editorDetailSubtitle("Ensayo", "Música", "19:00", 600)).toBe(
    "Música · 19:00 · 10 min",
  );
  expect(editorDetailSubtitle("Ofrenda", "Ofrenda", "19:00", 300)).toBe(
    "19:00 · 5 min",
  );
  expect(editorDetailSubtitle("Libre", undefined, undefined, 300)).toBe(
    "5 min",
  );
});
