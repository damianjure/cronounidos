import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  markAll: vi.fn(),
  redirect: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
import { markAllNoticesRead } from "@/app/(interno)/avisos/actions";
// Assignments are answered in the Avisos card («Responder en Avisos»); the
// notice list itself only marks notices read.
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: {
      from: () => ({
        update: (values: unknown) => ({
          is: (column: string, value: null) => m.markAll(values, column, value),
        }),
      }),
    },
  });
  m.markAll.mockResolvedValue({ error: null });
});
it("marks every unread notice as read", async () => {
  await markAllNoticesRead();
  expect(m.markAll).toHaveBeenCalledWith(
    { read_at: expect.any(String) },
    "read_at",
    null,
  );
  // F6-01: the page confirms it, instead of the list just changing silently.
  expect(m.redirect).toHaveBeenLastCalledWith("/avisos?ok=leidos");
});

it("reports a failed mark-all instead of silently returning as if it worked", async () => {
  m.markAll.mockResolvedValue({ error: { code: "network" } });
  await markAllNoticesRead();
  expect(m.redirect).toHaveBeenLastCalledWith("/avisos?error=lectura");
});
