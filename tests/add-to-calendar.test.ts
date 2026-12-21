import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { appleCalendarUrl } from "@/lib/calendar/feed";
import { connectCalendar } from "@/lib/calendar/connect";

vi.mock("@/app/(interno)/calendario/actions", () => ({
  hasCalendarLink: vi.fn(),
  regenerateCalendarLink: vi.fn(),
}));

const created = { ok: true, message: "", url: "https://crono.example/f/abc" };
const steps = (has: boolean | null, accepts = true) => ({
  hasLink: vi.fn(async () => has),
  confirm: vi.fn(async () => accepts),
  create: vi.fn(async () => created),
});

describe("connectCalendar", () => {
  it("creates the first link without asking", async () => {
    const s = steps(false);
    expect(await connectCalendar(s)).toEqual({ url: created.url });
    expect(s.confirm).not.toHaveBeenCalled();
  });
  it("asks before replacing a link and does nothing on «Volver»", async () => {
    const s = steps(true, false);
    expect(await connectCalendar(s)).toBeNull();
    expect(s.create).not.toHaveBeenCalled();
  });
  it("replaces it once accepted", async () => {
    expect(await connectCalendar(steps(true))).toEqual({ url: created.url });
  });
  it("never replaces blindly when it cannot tell whether a link exists", async () => {
    const s = steps(null);
    expect(await connectCalendar(s)).toHaveProperty("error");
    expect(s.create).not.toHaveBeenCalled();
  });
  it("says why when the link cannot be created", async () => {
    const s = steps(false);
    s.create.mockResolvedValue({ ok: false, message: "No se pudo.", url: "" });
    expect(await connectCalendar(s)).toEqual({ error: "No se pudo." });
  });
});

it("Apple subscribes with a webcal link", () => {
  expect(appleCalendarUrl("https://crono.example/f/abc")).toBe(
    "webcal://crono.example/f/abc",
  );
});

it("«Agregar a mi calendario» is a button, not a download", async () => {
  const { AddToCalendar } =
    await import("@/components/calendar/add-to-calendar");
  const html = renderToStaticMarkup(
    createElement(AddToCalendar, { as: "row" }),
  );
  expect(html).toContain("Agregar a mi calendario");
  expect(html).toContain("<button");
  expect(html).not.toContain("download");
  for (const file of [
    "src/components/inicio/assignment-card.tsx",
    "src/components/bandeja/notice-row.tsx",
  ])
    expect(readFileSync(file, "utf8")).not.toContain("mis-asignaciones");
});
