import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CLOSED_MEETING_STATUSES } from "@/lib/request-meetings";

describe("reuniones ofrecidas en el formulario de pedidos", () => {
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
