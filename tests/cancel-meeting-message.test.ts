import { describe, expect, it } from "vitest";
import { cancelErrorMessage } from "@/lib/editor/cancel-message";

describe("why a cancellation was refused", () => {
  it("a meeting that already started live says so, without blaming permissions", () => {
    const text = cancelErrorMessage({
      code: "CU306",
      message: "Live revision frozen",
    });
    expect(text).toMatch(/ya empezó en vivo/i);
    expect(text).not.toMatch(/permisos/i);
  });
  it("a closed or cancelled meeting keeps its message", () => {
    expect(
      cancelErrorMessage({ code: "CU002", message: "Meeting closed" }),
    ).toMatch(/ya estaba cerrada o cancelada/i);
  });
  it("anything else keeps the generic hint", () => {
    expect(cancelErrorMessage({ code: "42501", message: "Forbidden" })).toMatch(
      /permisos/i,
    );
  });
});
