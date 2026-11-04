import { describe, expect, it } from "vitest";
import { reasonRangeMessage } from "../src/components/ui/reason-dialog";
import { dateTimeLabel } from "../src/lib/date-label";

describe("reasonRangeMessage", () => {
  it("states the range the caller accepts", () => {
    expect(reasonRangeMessage(3, 300)).toBe(
      "Escribí un motivo de 3 a 300 caracteres.",
    );
    expect(reasonRangeMessage(1, 500)).toBe(
      "Escribí un motivo de hasta 500 caracteres.",
    );
  });
});

describe("review timestamps", () => {
  it("are 24h with no «p. m.» suffix", () => {
    const label = dateTimeLabel(
      "2026-11-07T20:05:00.000Z",
      "America/Argentina/Buenos_Aires",
    );
    expect(label).toBe("07/11/2026 17:05");
    expect(label).not.toMatch(/[ap]\. ?m\./);
  });
});
