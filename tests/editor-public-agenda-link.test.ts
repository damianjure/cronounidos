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

it("offers the public agenda only when it can be opened", () => {
  expect(render(true)).toContain("Ver agenda pública publicada");
  // Published once, then finished or cancelled: /reuniones/[id] answers 404.
  expect(render(false)).not.toContain("Ver agenda pública publicada");
  // Rehearsals and parallel programs never have a public agenda.
  expect(render(null)).not.toContain("Ver agenda pública publicada");
  expect(render()).not.toContain("Ver agenda pública publicada");
});
