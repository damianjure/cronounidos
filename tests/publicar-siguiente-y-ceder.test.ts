import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { PublishedNext } from "@/components/editor/published-next";
import { HandoverPicker } from "@/components/live/handover-picker";

it("offers the published program, and sharing only to who may", () => {
  const html = renderToStaticMarkup(
    h(PublishedNext, { meetingId: "m1", canShare: true }),
  );
  expect(html).toContain("Cambios publicados.");
  expect(html).toContain('href="/cronograma/m1/ver"');
  expect(html).toContain('href="/cronograma/m1/compartir"');
  expect(
    renderToStaticMarkup(
      h(PublishedNext, { meetingId: "m1", canShare: false }),
    ),
  ).not.toContain("compartir");
});

it("sends the hand-over only with its own button, off until someone is chosen", () => {
  const html = renderToStaticMarkup(
    h(HandoverPicker, {
      candidates: [{ userId: "u1", name: "Ana", detail: "Coordinación" }],
      disabled: false,
      error: "",
      onSend: vi.fn(),
      onCancel: vi.fn(),
    }),
  );
  expect(html).toContain("Persona que recibe el control");
  expect(html).toContain("Ana · Coordinación");
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Enviar oferta<\/button>/);
  expect(html).toContain(">Cancelar</button>");
});
