import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));
import OldPersonas from "../src/app/(interno)/cobertura/personas/page";

const id = "10000000-0000-4000-8000-000000000001";
const go = async (query: Record<string, string>) => {
  try {
    await OldPersonas({ searchParams: Promise.resolve(query) });
  } catch (e) {
    return (e as Error).message;
  }
  return "no redirect";
};
beforeEach(() => vi.clearAllMocks());

// S2: old bookmarks never 404.
describe("/cobertura/personas (retired)", () => {
  it("sends the month to /cobertura", async () => {
    expect(await go({ month: "2026-12" })).toBe(
      "redirect:/cobertura?month=2026-12",
    );
  });
  it("sends a meeting to its Personas screen", async () => {
    expect(await go({ month: "2026-12", reunion: id })).toBe(
      `redirect:/cronograma/${id}/personas?volver=puestos`,
    );
    expect(await go({ reunion: id })).toBe(
      `redirect:/cronograma/${id}/personas?volver=puestos`,
    );
  });
  it("without a query goes to /cobertura", async () => {
    expect(await go({})).toBe("redirect:/cobertura");
  });
  it("never carries a malformed month or meeting into the address", async () => {
    expect(await go({ month: "x/../y" })).toBe("redirect:/cobertura");
    expect(await go({ reunion: "../admin" })).toBe("redirect:/cobertura");
  });
});
