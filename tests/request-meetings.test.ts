import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  CLOSED_MEETING_STATUSES,
  isRequestableMeeting,
} from "@/lib/request-meetings";

describe("reuniones ofrecidas en el formulario de pedidos", () => {
  it("ofrece borradores y publicadas", () => {
    expect(isRequestableMeeting("draft")).toBe(true);
    expect(isRequestableMeeting("published")).toBe(true);
  });
  it("no ofrece reuniones cerradas ni canceladas", () => {
    expect(isRequestableMeeting("finished")).toBe(false);
    expect(isRequestableMeeting("cancelled")).toBe(false);
  });
  it("la consulta de la página usa la misma lista de estados", () => {
    expect(CLOSED_MEETING_STATUSES).toEqual(["finished", "cancelled"]);
    const page = readFileSync(
      "src/components/requests/new-request-form.tsx",
      "utf8",
    );
    expect(page).toMatch(/CLOSED_MEETING_STATUSES/);
    expect(page).not.toMatch(/\.neq\("status", "cancelled"\)/);
  });
});
