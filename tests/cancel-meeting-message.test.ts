import { describe, expect, it } from "vitest";
import { cancelErrorMessage } from "@/lib/editor/cancel-message";

describe("why a cancellation was refused", () => {
  it("a meeting that already started live says so, without blaming permissions", () => {
    const text = cancelErrorMessage({ message: "Live revision frozen" });
    expect(text).toMatch(/ya empezó en vivo/i);
    expect(text).not.toMatch(/permisos/i);
  });
  it("a closed or cancelled meeting keeps its message", () => {
    expect(cancelErrorMessage({ message: "Meeting closed" })).toMatch(
      /ya estaba cerrada o cancelada/i,
    );
  });
  it("anything else keeps the generic hint", () => {
    expect(cancelErrorMessage({ message: "Forbidden" })).toMatch(/permisos/i);
  });
});
