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
import { personasSuccess } from "../src/lib/staffing/personas-messages";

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
    back: "personas",
    ...over,
  }))
    data.set(key, value);
  return data;
};

describe("requestPosition", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    m.rpc.mockResolvedValue({ data: "lead", error: null });
  });

  it("asks for one post in a single call, so the post and its request go together", async () => {
    await expect(requestPosition(form())).rejects.toThrow(
      `redirect:/cronograma/${meeting}/personas?ok=pedido-responsable`,
    );
    expect(m.rpc.mock.calls).toEqual([
      [
        "request_position",
        { p_meeting: meeting, p_version: 4, p_team: team, p_role: role },
      ],
    ]);
  });

  it("says who it went to", async () => {
    const said = async (data: string) => {
      m.rpc.mockResolvedValue({ data, error: null });
      const to = await requestPosition(form()).catch((e: Error) => e.message);
      return personasSuccess(
        new URL(String(to).slice(9), "http://x").searchParams.get("ok") ?? "",
      );
    };
    expect(await said("lead")).toBe(
      "Pedido enviado al Responsable del equipo.",
    );
    expect(await said("coordination")).toBe(
      "El equipo no tiene Responsable con cuenta: el pedido fue a Coordinación.",
    );
    expect(await said("admin")).toBe(
      "El pedido fue a Admin: el equipo no tiene un Responsable que pueda abrir esta reunión.",
    );
    expect(await said("self")).toBe(
      "Puesto agregado. El pedido te queda a vos, en Bandeja › Responder.",
    );
    expect(await said("covered")).toBe(
      "Puesto agregado y cubierto: lo tomó una persona que había dicho «Puedo».",
    );
    expect(await said("other")).toBe("Cambios guardados.");
  });

  it("does not say it was sent when it was refused", async () => {
    m.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: "Forbidden" },
    });
    await expect(requestPosition(form())).rejects.toThrow(
      `redirect:/cronograma/${meeting}/personas?error=guardar`,
    );
  });

  it("refuses a form without role before calling the database", async () => {
    await expect(requestPosition(form({ roleId: "x" }))).rejects.toThrow(
      `redirect:/cronograma/${meeting}/personas?error=datos`,
    );
    expect(m.rpc).not.toHaveBeenCalled();
  });
});
