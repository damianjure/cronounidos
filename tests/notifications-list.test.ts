import { expect, it } from "vitest";
import { parseNoticeList } from "../src/lib/notifications/model";

const row = (id: string, kind: string) => ({
  id,
  kind,
  assignment_id: null,
  meeting_id: null,
  payload_json: { title: "Domingo", date: "2026-11-22" },
  created_at: "2026-11-15T10:00:00Z",
  read_at: null,
});
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

// COMP-3: a notice kind added in Postgres before the deploy must not take the
// whole inbox down; invalid rows are dropped one by one.
it("keeps the valid notices when one has an unknown kind", () => {
  const result = parseNoticeList([
    row(A, "assigned"),
    row(B, "kind_from_the_future"),
  ]);
  expect(result.map((n) => n.id)).toEqual([A]);
});

it("returns an empty list for null or a non-array", () => {
  expect(parseNoticeList(null)).toEqual([]);
  expect(parseNoticeList({})).toEqual([]);
});
