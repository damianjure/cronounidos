import { expect, it } from "vitest";
import { pendingReviewsSchema, pendingReviewNote } from "@/lib/review-inbox";

const row = {
  meetingId: "30000000-0000-4000-8000-000000000001",
  title: "Domingo",
  date: "2099-11-08",
  submittedAt: "2099-11-05T12:00:00Z",
  submittedBy: null,
  stale: false,
};
it("parses the rows the database returns, with an unknown sender", () => {
  expect(pendingReviewsSchema.parse([row])[0].submittedBy).toBeNull();
});
it("rejects malformed rows so the section can hide", () => {
  expect(
    pendingReviewsSchema.safeParse([{ ...row, meetingId: "x" }]).success,
  ).toBe(false);
});
it("flags a draft edited after it was sent", () => {
  expect(pendingReviewNote(row)).toBeNull();
  expect(pendingReviewNote({ ...row, stale: true })).toBe(
    "Se editó después de enviarlo",
  );
});
