import { expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import NotFound from "../src/app/not-found";
import MeetingNotFound from "../src/app/reuniones/[id]/not-found";
import InternalMeetingNotFound from "../src/app/(interno)/cronograma/[id]/not-found";
import LiveNotFound from "../src/app/(interno)/en-vivo/[id]/not-found";
const html = (page: () => React.ReactElement) =>
  renderToStaticMarkup(createElement(page));
it("uses a generic message for any unknown address", () => {
  const page = html(NotFound);
  expect(page).toContain("No encontramos esta página");
  expect(page).not.toContain("reunión");
  // «Inicio» for who has an account, the sign-in for the rest.
  expect(page).toContain('href="/?ir=inicio"');
});
it("keeps the meeting message on the public meeting page", () => {
  const page = html(MeetingNotFound);
  expect(page).toContain("No encontramos esta reunión");
  expect(page).toContain("Puede que todavía no esté publicada");
  expect(page).toContain('href="/?ir=inicio"');
});
it("explains a missing meeting inside the schedule and live mode", () => {
  for (const page of [html(InternalMeetingNotFound), html(LiveNotFound)]) {
    expect(page).toContain("No encontramos esta reunión");
    expect(page).toContain('href="/inicio"');
    expect(page).toContain("pedile acceso a Admin");
  }
});
