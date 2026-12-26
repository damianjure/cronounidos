import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({ state: "approved", client: { rpc: m.rpc } }),
}));
import { requestPosition } from "../src/lib/staffing-actions";

const meeting = "10000000-0000-4000-8000-000000000001";
const team = "20000000-0000-4000-8000-000000000900";
const role = "30000000-0000-4000-8000-000000000001";
const form = (over: Record<string, string> = {}) => {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    meetingId: meeting,
    version: "4",
    teamId: team,
    roleId: role,
    roleName: "Guitarra",
    teamName: "Música",
    back: "personas",
    ...over,
  }))
    data.set(key, value);
  return data;
};

describe("requestPosition", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    m.rpc.mockResolvedValue({ data: null, error: null });
  });

  it("creates one required vacant post and tells the team", async () => {
    await expect(requestPosition(form())).rejects.toThrow(
      `redirect:/cronograma/${meeting}/personas?ok=pedido`,
    );
    expect(m.rpc).toHaveBeenNthCalledWith(1, "configure_meeting_position", {
      p_meeting: meeting,
      p_version: 4,
      p_team: team,
      p_role: role,
      p_priority: "required",
      p_quantity: 1,
    });
    expect(m.rpc).toHaveBeenNthCalledWith(2, "create_request", {
      p_meeting: meeting,
      p_to_team: team,
      p_to_user: null,
      p_body: "Hay 1 puesto nuevo de Guitarra en Música. Falta elegir quién.",
    });
  });

  it("does not notify when the post was not created", async () => {
    m.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: "Forbidden" },
    });
    await expect(requestPosition(form())).rejects.toThrow(
      `redirect:/cronograma/${meeting}/personas?error=guardar`,
    );
    expect(m.rpc).toHaveBeenCalledTimes(1);
  });

  it("keeps the post when only the notice fails", async () => {
    m.rpc
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: "Forbidden" } });
    await expect(requestPosition(form())).rejects.toThrow(
      `redirect:/cronograma/${meeting}/personas?ok=1`,
    );
  });

  it("refuses a form without role before calling the database", async () => {
    await expect(requestPosition(form({ roleId: "x" }))).rejects.toThrow(
      `redirect:/cronograma/${meeting}/personas?error=datos`,
    );
    expect(m.rpc).not.toHaveBeenCalled();
  });
});
