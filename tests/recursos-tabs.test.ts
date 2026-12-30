import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
import {
  RECURSOS_TAB_LABEL,
  recursosHref,
  recursosTab,
  recursosTabs,
} from "../src/app/(interno)/recursos/tabs";
import { RecursosTabs } from "../src/app/(interno)/recursos/tab-links";

// DECISIONS (25/11/2026): «Biblioteca general «Recursos» en «Más», con pestañas
// Canciones (con la ficha de canción), Materiales y Contenidos reutilizables
// (solo para quien coordina). Junta lo que hoy está en canciones, repertorio,
// material y contenidos.»

it("Canciones y Materiales son para todos; Contenidos reutilizables solo para quien coordina", () => {
  expect(recursosTabs(false)).toEqual(["canciones", "materiales"]);
  expect(recursosTabs(true)).toEqual(["canciones", "materiales", "contenidos"]);
});

it("quien no lee la biblioteca de canciones entra directo a Materiales", () => {
  expect(recursosTabs(false, false)).toEqual(["materiales"]);
  expect(recursosTab({}, false, false)).toBe("materiales");
  // Un enlace a Canciones muestra el aviso que dice de quién es.
  expect(recursosTab({ tab: "canciones" }, false, false)).toBe("canciones");
  const strip = (current: "materiales" | "canciones") =>
    renderToStaticMarkup(
      h(RecursosTabs, { current, canCoordinate: false, canReadSongs: false }),
    );
  expect(strip("materiales")).toBe("");
  expect(strip("canciones")).toContain('href="/recursos?tab=materiales"');
});

it("sin pestaña elegida abre Canciones", () => {
  expect(recursosTab({}, true)).toBe("canciones");
  expect(recursosTab({}, false)).toBe("canciones");
});

it("la pestaña elegida se conserva en el enlace", () => {
  expect(recursosTab({ tab: "materiales" }, false)).toBe("materiales");
  expect(recursosTab({ tab: "contenidos" }, true)).toBe("contenidos");
});

it("Contenidos se rechaza para quien no coordina, sin decir que existe", () => {
  expect(recursosTab({ tab: "contenidos" }, false)).toBe("canciones");
});

it("una pestaña desconocida cae en Canciones", () => {
  expect(recursosTab({ tab: "otra" }, true)).toBe("canciones");
  expect(recursosTab({ tab: "" }, true)).toBe("canciones");
});

it("los enlaces llevan la pestaña y conservan lo demás de la dirección", () => {
  expect(recursosHref("materiales")).toBe("/recursos?tab=materiales");
  expect(recursosHref("canciones", { q: "gracia", pagina: "2" })).toBe(
    "/recursos?tab=canciones&q=gracia&pagina=2",
  );
});

it("la tira de pestañas dibuja solo las que la persona tiene, con la actual marcada", () => {
  const coordinator = renderToStaticMarkup(
    h(RecursosTabs, { current: "contenidos", canCoordinate: true }),
  );
  expect(coordinator).toContain(">Canciones<");
  expect(coordinator).toContain(">Materiales<");
  expect(coordinator).toContain(">Contenidos<");
  expect(coordinator).toMatch(
    /aria-current="page" href="\/recursos\?tab=contenidos"/,
  );
  const member = renderToStaticMarkup(
    h(RecursosTabs, { current: "canciones", canCoordinate: false }),
  );
  expect(member).toContain(">Canciones<");
  expect(member).toContain(">Materiales<");
  expect(member).not.toContain(">Contenidos<");
  expect(member).toMatch(
    /aria-current="page" href="\/recursos\?tab=canciones"/,
  );
});

it("un solo nombre por pestaña en toda la app", () => {
  expect(RECURSOS_TAB_LABEL).toEqual({
    canciones: "Canciones",
    materiales: "Materiales",
    contenidos: "Contenidos",
  });
});
