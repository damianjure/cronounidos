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
import { Button } from "@/components/ui/button";

const render = (canPublish: boolean) => {
  const { snapshot, catalog } = demoEditor();
  return renderToStaticMarkup(
    h(MeetingEditor, {
      initial: {
        ...snapshot,
        revisionId: "70000000-0000-4000-8000-000000000002",
        publishedRevisionId: null,
      },
      catalog,
      canPublish,
      demo: false,
    }),
  );
};
const publishButton = />(Publicar)<\/button>/;

it("offers review instead of a disabled publish button", () => {
  const html = render(false);
  expect(html).not.toMatch(publishButton);
  const submit = html.match(/<button[^>]*>Enviar a revisión<\/button>/)?.[0];
  // The primary action of the screen, not an outline secondary.
  const primary = renderToStaticMarkup(h(Button)).match(/class="[^"]*"/)![0];
  expect(submit).toContain(primary);
});

it("keeps publishing for whoever can publish", () => {
  const html = render(true);
  expect(html).toMatch(publishButton);
  expect(html).not.toContain("Enviar a revisión");
});
