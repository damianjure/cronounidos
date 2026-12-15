import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { RequestRows } from "../src/components/request-rows";

const request = (to: string) => ({
  id: "3f0c1d1e-8a58-4b0e-9d3a-2a6f4a0b9c11",
  meetingId: "5b2a7d24-1c61-4d2e-8f2b-0a4f6f1d7e22",
  meetingTitle: "Domingo completo",
  date: "2026-12-20",
  body: "Necesitamos un micrófono extra",
  state: "pending" as const,
  answer: null,
  sender: null,
  to,
  answeredBy: null,
  canAnswer: true,
});

it("names the team a request is for, so someone in two teams knows which", () => {
  const html = renderToStaticMarkup(
    h(RequestRows, { requests: [request("Multimedia")] }),
  );
  expect(html).toContain("Domingo completo · Para Multimedia");
  expect(html).toContain("Necesitamos un micrófono extra");
});
