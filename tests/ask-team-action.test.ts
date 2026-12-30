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
import { askTeam } from "../src/lib/staffing-actions";

const meeting = "10000000-0000-4000-8000-000000000001";
const team = "20000000-0000-4000-8000-000000000900";
const form = (over: Record<string, string> = {}) => {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    meetingId: meeting,
    teamId: team,
    back: "personas",
    body: "¿Podés preguntar quién puede?",
    ...over,
  }))
    data.set(key, value);
  return data;
};

describe("askTeam", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    m.rpc.mockResolvedValue({ data: null, error: null });
  });

  it("sends a request to the team, tied to the meeting", async () => {
    await expect(askTeam({ message: "" }, form())).rejects.toThrow(
      `redirect:/cronograma/${meeting}/personas?ok=pedido`,
    );
    expect(m.rpc).toHaveBeenCalledWith("create_request", {
      p_meeting: meeting,
      p_to_team: team,
      p_to_user: null,
      p_body: "¿Podés preguntar quién puede?",
    });
  });

  it("says so when the database refuses, without leaving the screen", async () => {
    m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
    const result = await askTeam({ message: "" }, form());
    expect(result.message).toBeTruthy();
  });

  it("says nobody of the team can answer, instead of a permission problem", async () => {
    m.rpc.mockResolvedValue({
      data: null,
      error: { code: "CU540", message: "Team has nobody to answer" },
    });
    const result = await askTeam({ message: "" }, form());
    expect(result.message).toMatch(/nadie puede responder todavía/);
  });

  it("refuses an empty message before calling the database", async () => {
    const result = await askTeam({ message: "" }, form({ body: " " }));
    expect(result.message).toBeTruthy();
    expect(m.rpc).not.toHaveBeenCalled();
  });
});
