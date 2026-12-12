import { describe, expect, it } from "vitest";
import { partStartLabels } from "@/lib/editor/presentation";

describe("partStartLabels", () => {
  it("starts each part when the previous one ends", () => {
    expect(
      partStartLabels("10:30", [
        { durationSeconds: 300 },
        { durationSeconds: 600 },
        { durationSeconds: 120 },
      ]),
    ).toEqual(["10:30", "10:35", "10:45"]);
  });
  it("wraps at midnight", () => {
    expect(
      partStartLabels("23:50", [
        { durationSeconds: 1200 },
        { durationSeconds: 60 },
      ]),
    ).toEqual(["23:50", "00:10"]);
  });
  it("leaves the labels empty when the block start is not a clock time", () => {
    expect(partStartLabels("—", [{ durationSeconds: 60 }])).toEqual([""]);
  });
});
