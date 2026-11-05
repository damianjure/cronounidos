import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  submitForReview: vi.fn(),
  returnReview: vi.fn(),
}));
import { ReviewPanel } from "@/components/editor/review-panel";
const base = {
  meetingId: "meeting",
  version: 1,
  review: null,
  onReview: vi.fn(),
  canPublish: false,
  dirty: false,
  busy: false,
  blockCount: 1,
  revisionId: "published",
  publishedRevisionId: "published",
  timezone: "America/Argentina/Buenos_Aires",
};
const render = (over: Partial<Parameters<typeof ReviewPanel>[0]> = {}) =>
  renderToStaticMarkup(createElement(ReviewPanel, { ...base, ...over }));
it("keeps the explanation visible while hiding the invalid submit action", () => {
  const html = render();
  expect(html).toContain("Revisión del borrador");
  expect(html).toContain("Primero editá el cronograma");
  expect(html).not.toContain("Enviar a revisión");
});
it("offers a saved unpublished draft and disables it while edits remain unsaved", () => {
  expect(render({ revisionId: "draft" })).toMatch(
    /<button[^>]*>Enviar a revisión<\/button>/,
  );
  expect(render({ revisionId: "draft", dirty: true })).toMatch(
    /<button[^>]*disabled[^>]*>Enviar a revisión<\/button>/,
  );
});
it("does not add review instructions for a publisher without pending review", () => {
  expect(render({ canPublish: true })).toBe("");
});
