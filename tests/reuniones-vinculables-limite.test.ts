import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { loadNoteSheetData } from "@/components/notes/new-note-form";
import { loadRequestSheetData } from "@/components/requests/new-request-form";
import { MEETING_CHOICES_LIMIT } from "@/lib/request-meetings";

// Records the limit asked of the meetings read; every other read answers empty.
function fake() {
  const limits: number[] = [];
  const chain = (table: string) => {
    const q: Record<string, unknown> = {};
    for (const k of ["select", "eq", "neq", "is", "gte", "not", "in", "order"])
      q[k] = () => q;
    q.limit = (n: number) => {
      if (table === "meetings") limits.push(n);
      return q;
    };
    q.then = (done: (v: unknown) => unknown) => done({ data: [], error: null });
    return q;
  };
  return {
    limits,
    client: {
      from: chain,
      rpc: async () => ({ data: [], error: null }),
    } as never,
  };
}

it("the note and request sheets offer far more than a dozen upcoming meetings", async () => {
  expect(MEETING_CHOICES_LIMIT).toBeGreaterThanOrEqual(52);
  const a = fake();
  await loadNoteSheetData(a.client, "org");
  const b = fake();
  await loadRequestSheetData(b.client, "org");
  expect(a.limits).toEqual([MEETING_CHOICES_LIMIT]);
  expect(b.limits).toEqual([MEETING_CHOICES_LIMIT]);
});
