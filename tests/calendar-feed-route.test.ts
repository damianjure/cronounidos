import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ admin: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ adminClient: m.admin }));
import { GET } from "@/app/api/calendario/feed/[token]/route";
const token = "a".repeat(64);
const call = (value = token) =>
  GET(new Request(`https://crono.example/api/calendario/feed/${value}`), {
    params: Promise.resolve({ token: value }),
  });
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
  m.admin.mockReturnValue({ rpc: m.rpc });
});
it("serves my calendar without a session, uncached and never echoing the token", async () => {
  m.rpc.mockResolvedValue({
    data: {
      found: true,
      kind: "personal",
      org: "Iglesia Ficticia",
      events: [row],
    },
    error: null,
  });
  const response = await call();
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe(
    "text/calendar; charset=utf-8",
  );
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("x-robots-tag")).toBe("noindex");
  const body = await response.text();
  expect(body).toContain("X-WR-CALNAME:Mis asignaciones · Crono US");
  expect(body).toContain("SUMMARY:Cámaras · Domingo");
  // The card was unanswered: it shows as tentative in the phone calendar.
  expect(body).toContain("STATUS:TENTATIVE");
  expect(body).not.toContain(token);
  expect(m.rpc).toHaveBeenCalledWith("calendar_feed", { p_token: token });
});
it("serves the church calendar with published meetings only, no people", async () => {
  m.rpc.mockResolvedValue({
    data: {
      found: true,
      kind: "church",
      org: "Iglesia Ficticia",
      events: [
        {
          meeting_id: "00000000-0000-4000-8000-000000000002",
          title: "Culto ficticio",
          starts_at: "2029-12-09T13:30:00+00:00",
          ends_at: "2029-12-09T15:00:00+00:00",
        },
      ],
    },
    error: null,
  });
  const response = await call();
  expect(response.status).toBe(200);
  const body = await response.text();
  expect(body).toContain(
    "X-WR-CALNAME:Calendario de la iglesia · Iglesia Ficticia",
  );
  expect(body).toContain("SUMMARY:Culto ficticio");
  expect(body).toContain("STATUS:CONFIRMED");
  expect(body).toContain("/reuniones/00000000-0000-4000-8000-000000000002");
  expect(body).not.toContain("Ana");
  expect(body).not.toContain(token);
});
it("an unknown or revoked token answers «No existe», with no trace", async () => {
  m.rpc.mockResolvedValue({ data: { found: false }, error: null });
  const response = await call();
  expect(response.status).toBe(404);
  expect(await response.text()).toBe("No existe.");
  expect(response.headers.get("cache-control")).toBe("no-store");
});
it("a malformed token never reaches the database", async () => {
  for (const bad of ["corto", "A".repeat(64), `${token}0`]) {
    const response = await call(bad);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("No existe.");
  }
  expect(m.rpc).not.toHaveBeenCalled();
});
it("a database failure answers a generic error, never the trace", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { message: "relation private.calendar_feeds does not exist" },
  });
  const response = await call();
  expect(response.status).toBe(500);
  expect(await response.text()).toBe("No se pudo generar el calendario.");
});
it("without the server key the feed is unavailable, not a crash", async () => {
  m.admin.mockImplementation(() => {
    throw new Error("Falta la clave segura de servidor");
  });
  const response = await call();
  expect(response.status).toBe(503);
  expect(await response.text()).toBe("El calendario no está disponible.");
});
