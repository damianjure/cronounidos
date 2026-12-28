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

const render = (publicAgenda?: boolean | null) => {
  const { snapshot, catalog } = demoEditor();
  snapshot.publishedRevisionId = "70000000-0000-4000-8000-000000000001";
  return renderToStaticMarkup(
    h(MeetingEditor, { initial: snapshot, catalog, publicAgenda }),
  );
};

it("offers the public link only when it opens the program", () => {
  expect(render(true)).toContain("Ver enlace público");
  // Published once, then finished or cancelled: /reuniones/[id] has no program.
  expect(render(false)).not.toContain("Ver enlace público");
  // Rehearsals and parallel programs never have a public link.
  expect(render(null)).not.toContain("Ver enlace público");
  expect(render()).not.toContain("Ver enlace público");
});
