import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AnsweredLine } from "@/components/inicio/answered-line";

// Option 15 (07/12/2026): after answering from Inicio, the answer shows where
// the card was, with a way to change it.
const meeting = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Domingo completo",
  startsAt: "2026-12-13T13:00:00Z",
  date: "2026-12-13",
  pending: false,
  post: null,
  status: "confirmed" as const,
};

it("says the confirmed answer and links to change it", () => {
  const html = renderToStaticMarkup(h(AnsweredLine, { meeting }));
  expect(html).toContain('role="status"');
  expect(html).toContain("Confirmaste");
  expect(html).toContain("Domingo completo");
  expect(html).toMatch(
    /href="\/bandeja\?tab=responder&amp;meeting=11111111-1111-4111-8111-111111111111#respuesta-11111111-1111-4111-8111-111111111111"[^>]*>Cambiar respuesta/,
  );
});
it("says «no podés» when the answer was unavailable", () => {
  const html = renderToStaticMarkup(
    h(AnsweredLine, { meeting: { ...meeting, status: "unavailable" } }),
  );
  expect(html).toContain("Avisaste que no podés");
});
it("Inicio draws it from the person's own meetings, only once answered", () => {
  const page = readFileSync("src/app/(interno)/inicio/page.tsx", "utf8");
  expect(page).toContain("respondido?: string");
  const view = readFileSync("src/lib/home-view.ts", "utf8");
  expect(view).toMatch(/ownMeetings\.find\([\s\S]*?query\?\.respondido/);
  const notices = readFileSync(
    "src/components/inicio/home-notices.tsx",
    "utf8",
  );
  expect(notices).toContain("<AnsweredLine");
});
