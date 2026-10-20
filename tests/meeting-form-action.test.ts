import { it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({ context: vi.fn() }));
vi.mock("@/lib/editor/server", () => ({ editorContext: m.context }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
import { createMeeting } from "../src/app/(interno)/cronograma/actions";
it("identifies timezone errors before accessing the database", async () => {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    title: "Reunión ficticia",
    date: "2026-11-01",
    startLocalTime: "10:00",
    timezone: "INVALID",
  }))
    f.set(k, v);
  expect(await createMeeting({ message: "" }, f)).toMatchObject({
    fieldErrors: { timezone: expect.stringContaining("IANA") },
  });
  expect(m.context).not.toHaveBeenCalled();
});
