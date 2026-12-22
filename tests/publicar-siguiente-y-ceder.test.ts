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

it("says how many people were told, and nothing when it is not known", () => {
  const text = (notified?: { people: number; mailFrom8: boolean }) =>
    renderToStaticMarkup(
      h(PublishedNext, { meetingId: "m1", canShare: false, notified }),
    ).replaceAll("<!-- -->", "");
  expect(text({ people: 14, mailFrom8: false })).toContain(
    "<p>Cambios publicados. Se avisó a 14 personas.</p>",
  );
  expect(text()).toContain("<p>Cambios publicados.</p>");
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
