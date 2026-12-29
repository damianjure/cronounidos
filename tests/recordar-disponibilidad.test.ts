import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ rpc: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), refresh: m.refresh }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
import { resendAvailability } from "@/app/(interno)/disponibilidad/actions";

const team = "00000000-0000-4000-8000-000000000001";
const form = (...dates: string[]) => {
  const f = new FormData();
  f.set("teamId", team);
  for (const d of dates) f.append("date", d);
  return f;
};
beforeEach(() => {
  vi.clearAllMocks();
  m.rpc.mockResolvedValue({ data: 1, error: null });
});

it("reminds every date it receives, each one once", async () => {
  await expect(
    resendAvailability(form("2027-01-03", "2027-01-10", "2027-01-03")),
  ).rejects.toThrow("ok=reenviada");
  expect(m.rpc.mock.calls).toEqual([
    ["resend_availability", { p_team: team, p_date: "2027-01-03" }],
    ["resend_availability", { p_team: team, p_date: "2027-01-10" }],
  ]);
});

it("still reminds a single date", async () => {
  await expect(resendAvailability(form("2027-01-03"))).rejects.toThrow(
    "ok=reenviada",
  );
  expect(m.rpc).toHaveBeenCalledTimes(1);
});

it("sends nothing without a date or with a broken one", async () => {
  await expect(resendAvailability(form())).rejects.toThrow();
  await expect(
    resendAvailability(form("2027-01-03", "mañana")),
  ).rejects.toThrow();
  expect(m.rpc).not.toHaveBeenCalled();
});

it("says it failed when a date is refused", async () => {
  m.rpc.mockResolvedValueOnce({ data: 1, error: null });
  m.rpc.mockResolvedValueOnce({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  await expect(
    resendAvailability(form("2027-01-03", "2027-01-10")),
  ).rejects.toThrow("error=recordar-permiso");
});

it("says how many people the screen reminded", async () => {
  const f = form("2027-01-03");
  f.set("reached", "4");
  await expect(resendAvailability(f)).rejects.toThrow("ok=reenviada-4");
});
