import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/cronograma/x",
  useSearchParams: () => new URLSearchParams(),
}));
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { demoEditor } from "@/lib/editor/demo";
import type { TeamPosts } from "@/lib/editor/team-posts";

const post = { id: "p1", vacant: true, text: "Guitarra · Falta" };
const base: TeamPosts = {
  name: "Música",
  lines: [post],
  missing: 1,
  configure: false,
  canAssign: true,
};

/** The «{equipo} en esta reunión» section of the first activity's sheet. */
const section = (team: TeamPosts) => {
  const { snapshot, catalog } = demoEditor();
  // The demo's activities have no team: give the first one the team under test.
  const teamId = "6b1f0a3e-0000-4000-8000-000000000001";
  snapshot.blocks[0].teamId = teamId;
  const html = renderToStaticMarkup(
    h(MeetingEditor, {
      initial: snapshot,
      catalog,
      demo: true,
      teamPosts: { [teamId]: team },
    }),
  ).replace(/<!-- -->/g, "");
  const start = html.indexOf('class="editor-team-posts"');
  expect(start).toBeGreaterThan(-1);
  return html.slice(start, html.indexOf("</section>", start));
};

it("the sheet words the link for what the viewer can do with the team", () => {
  expect(section({ ...base, configure: true, canAssign: false })).toContain(
    ">Pedir puestos</a>",
  );
  expect(section(base)).toContain(">Elegir quién</a>");
  expect(section({ ...base, missing: 0 })).toContain(">Ver en Personas</a>");
});

it("a team with no posts offers «Pedir puestos» to who can create them", () => {
  const html = section({
    ...base,
    lines: [],
    missing: 0,
    configure: true,
  });
  expect(html).toContain("Todavía sin puestos.");
  expect(html).toContain(">Pedir puestos</a>");
});

it("the sheet gives no link to who can neither ask nor choose", () => {
  const html = section({ ...base, configure: false, canAssign: false });
  expect(html).toContain("Guitarra · Falta");
  expect(html).not.toContain("<a ");
});
