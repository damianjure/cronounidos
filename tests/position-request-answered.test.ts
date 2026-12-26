// Filling a vacant post answers the request that asked for it; until 20/12/2026
// it stayed «Esperando» even after the person had confirmed.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn(), redirect: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({ state: "approved", client: { rpc: m.rpc } }),
}));
import { staffPosition } from "@/lib/staffing-actions";
import { positionRequestBody } from "@/lib/staffing/position-request";

const uid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const meeting = uid(1);
const request = (n: number, over: Record<string, unknown> = {}) => ({
  id: uid(n),
  meetingId: meeting,
  meetingTitle: "Domingo",
  date: "2099-11-22",
  body: positionRequestBody("Monitores", "Sonido"),
  state: "pending",
  answer: null,
  sender: "Coordinación",
  to: "Sonido",
  answeredBy: null,
  canAnswer: true,
  ...over,
});
let requests: ReturnType<typeof request>[];
let answerError: unknown;
const assign = (over: Record<string, string> = {}) => {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    meetingId: meeting,
    version: "1",
    positionId: uid(2),
    personId: uid(3),
    expected: "",
    status: "",
    respondedAt: "",
    roleName: "Monitores",
    teamName: "Sonido",
    ack: "yes",
    ...over,
  }))
    form.set(key, value);
  return staffPosition({ message: "" }, form);
};
const answered = () =>
  m.rpc.mock.calls
    .filter(([name]) => name === "answer_request")
    .map(([, args]) => args.p_request);

beforeEach(() => {
  vi.resetAllMocks();
  requests = [request(10)];
  answerError = null;
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "list_requests") return { data: requests, error: null };
    if (name === "answer_request") return { data: null, error: answerError };
    return { data: null, error: null };
  });
});

describe("a request for a post", () => {
  it("is answered when the vacant post gets a person", async () => {
    await assign();
    expect(m.rpc).toHaveBeenCalledWith("answer_request", {
      p_request: uid(10),
      p_text: "Puesto cubierto.",
    });
  });

  it("does not hold back the question about overlapping meetings", async () => {
    let release = () => {};
    const slow = new Promise<void>((done) => (release = done));
    const names: string[] = [];
    m.rpc.mockImplementation(async (name: string) => {
      names.push(name);
      if (name === "list_requests") {
        await slow;
        return { data: requests, error: null };
      }
      return { data: null, error: null };
    });
    const saving = assign();
    await vi.waitFor(() => expect(names).toContain("list_requests"));
    expect(names).toContain("get_staffing_conflicts");
    release();
    await saving;
    // The save still waits for the request to be answered.
    expect(names).toContain("answer_request");
  });

  it("closes one per post, the oldest first (the list comes newest first)", async () => {
    requests = [request(12), request(11)];
    await assign();
    expect(answered()).toEqual([uid(11)]);
  });

  it("closes a request sent with the previous text", async () => {
    requests = [
      request(10, {
        body: "Pedí 1 puesto de Monitores en Sonido. Falta elegir quién.",
      }),
    ];
    await assign();
    expect(answered()).toEqual([uid(10)]);
  });

  it("words the notice for whoever solves it", () => {
    expect(positionRequestBody("Cámara", "Multimedia")).toBe(
      "Hay 1 puesto nuevo de Cámara en Multimedia. Falta elegir quién.",
    );
  });

  it("leaves alone other posts, meetings, answered ones and free-text requests", async () => {
    requests = [
      request(10, { body: positionRequestBody("Operador FOH", "Sonido") }),
      request(11, { meetingId: uid(99) }),
      request(12, { state: "answered", answer: "Listo" }),
      request(13, { body: "¿Quién puede en Monitores?" }),
      request(14, { canAnswer: false }),
    ];
    await assign();
    expect(answered()).toEqual([]);
  });

  it("stays open when someone is replaced or the assignment fails", async () => {
    await assign({
      expected: uid(4),
      status: "pending",
    });
    expect(answered()).toEqual([]);
    m.rpc.mockImplementation(async () => ({
      data: null,
      error: { message: "Forbidden" },
    }));
    await assign();
    expect(answered()).toEqual([]);
  });

  it("keeps the assignment when the answer fails", async () => {
    answerError = { message: "Forbidden" };
    await assign();
    expect(m.redirect).toHaveBeenCalledWith(
      `/cronograma/${meeting}/personas?ok=1`,
    );
  });
});
