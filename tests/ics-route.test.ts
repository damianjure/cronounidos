import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
import { GET } from "@/app/api/calendario/mis-asignaciones/route";
const row = {
  assignment_id: "00000000-0000-4000-8000-000000000001",
  meeting_id: "00000000-0000-4000-8000-000000000002",
  title: "Domingo",
  starts_at: "2029-12-09T13:30:00+00:00",
  ends_at: "2029-12-09T15:00:00+00:00",
  team: "Media",
  role: "Cámaras",
  activity: null,
  status: "pending",
};
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({ state: "approved", client: { rpc: m.rpc } });
  m.rpc.mockResolvedValue({ data: [row], error: null });
});
it("downloads my assignments as a private, uncached calendar file", async () => {
  const response = await GET(
    new Request("https://crono.example/api/calendario/mis-asignaciones"),
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe(
    "text/calendar; charset=utf-8",
  );
  expect(response.headers.get("content-disposition")).toBe(
    'attachment; filename="crono-mis-asignaciones.ics"',
  );
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const body = await response.text();
  expect(body).toContain("SUMMARY:Cámaras · Domingo");
  expect(m.rpc).toHaveBeenCalledWith("my_assignment_calendar");
});
it("refuses without an approved session and fails closed on errors", async () => {
  m.access.mockResolvedValue({ state: "anonymous" });
  expect((await GET(new Request("https://crono.example/x"))).status).toBe(401);
  m.access.mockResolvedValue({ state: "approved", client: { rpc: m.rpc } });
  m.rpc.mockResolvedValue({ data: null, error: { message: "db" } });
  expect((await GET(new Request("https://crono.example/x"))).status).toBe(500);
});
