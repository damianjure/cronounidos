import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { RespuestasHeader } from "@/components/respuestas/respuestas-header";

it("shows one total of pending responses above the existing tabs", () => {
  const html = renderToStaticMarkup(
    createElement(RespuestasHeader, {
      current: "confirmar",
      counts: { confirmar: 1, disponibilidad: 1, feedback: 1 },
    }),
  );
  expect(html.replaceAll("<!-- -->", "")).toContain("3 pendientes tuyos");
  expect(html).toContain("/respuestas?tab=disponibilidad");
});

it("does not report a total from an incomplete read", () => {
  for (const props of [
    { current: "confirmar", counts: { confirmar: 1 } },
    {
      current: "confirmar",
      counts: { confirmar: 1, disponibilidad: 1, feedback: 1 },
      incomplete: true,
    },
  ] as const) {
    const html = renderToStaticMarkup(createElement(RespuestasHeader, props));
    expect(html).not.toContain("pendientes tuyos");
    expect(html).toContain("/respuestas?tab=confirmar");
  }
});
