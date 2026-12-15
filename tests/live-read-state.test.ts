import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readLiveState } from "@/lib/live/read-state";

const meetingId = "94000000-0000-4000-8000-000000000001";
const instant = "2029-10-01T13:00:00.000Z";
const relay = {
  hasController: true,
  isMe: true,
  takenAt: instant,
  controllerName: "Ana",
  silentSeconds: 0,
  lost: false,
  substituteName: null,
  isSubstitute: false,
};
const control = {
  hasController: false,
  isMe: false,
  takenAt: null,
  controllerName: null,
};

type Reply = { data: unknown; error: unknown };
function client(replies: Record<string, Reply>) {
  const rpc = vi.fn(
    async (name: string) => replies[name] ?? { data: null, error: null },
  );
  return { rpc, client: { rpc } as unknown as SupabaseClient };
}
const missing = {
  data: null,
  error: { code: "PGRST202", message: "Could not find the function" },
};

describe("readLiveState con get_live_state", () => {
  it("devuelve el snapshot como data y cada parte parseada", async () => {
    const snapshot = { meetingId, status: "running" };
    const { rpc, client: c } = client({
      get_live_state: {
        data: {
          snapshot,
          interruption: null,
          pendingChanges: null,
          resumeOptions: null,
          relay,
          control: null,
          canTake: true,
        },
        error: null,
      },
    });
    const read = await readLiveState(c, meetingId);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("get_live_state", {
      p_meeting: meetingId,
    });
    expect(read.data).toBe(snapshot);
    expect(read.error).toBeNull();
    expect(read.parts).toMatchObject({ relay, control: null, canTake: true });
  });

  it("una parte que no se puede parsear queda en null, sin romper el resto", async () => {
    const { client: c } = client({
      get_live_state: {
        data: {
          snapshot: {},
          relay: { roto: true },
          control,
          canTake: "sí",
          interruption: { roto: true },
        },
        error: null,
      },
    });
    const { parts } = await readLiveState(c, meetingId);
    expect(parts).toEqual({
      interruption: null,
      pendingChanges: null,
      resumeOptions: null,
      relay: null,
      control,
      canTake: null,
    });
  });

  it("un error del snapshot sube tal cual y sin partes", async () => {
    const error = { code: "P0001", message: "Forbidden" };
    const { rpc, client: c } = client({
      get_live_state: { data: null, error },
    });
    const read = await readLiveState(c, meetingId);
    expect(read).toEqual({ data: null, error, parts: null });
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});

describe("readLiveState sin la migración (llamada por llamada)", () => {
  const snapshot = (status: string, canOperate: boolean, canLead: boolean) =>
    ({ status, canOperate, canLead }) as Record<string, unknown>;

  it("si el snapshot no se puede leer, devuelve su respuesta sin más llamadas", async () => {
    const error = { code: "P0001", message: "Forbidden" };
    const { rpc, client: c } = client({
      get_live_state: missing,
      get_live_snapshot: { data: null, error },
    });
    const read = await readLiveState(c, meetingId);
    expect(read).toEqual({ data: null, error, parts: null });
    expect(rpc.mock.calls.map(([name]) => name)).toEqual([
      "get_live_state",
      "get_live_snapshot",
    ]);
  });

  it("solo pide lo que corresponde al estado y al rol", async () => {
    // El esquema real del snapshot es grande; acá alcanza con que falle el
    // parseo para comprobar el corte, y con un snapshot válido mockeado abajo.
    const model = await import("@/lib/live/model");
    const parse = vi
      .spyOn(model.liveSnapshot, "safeParse")
      .mockImplementation(
        (value: unknown) =>
          ({ success: true, data: value }) as ReturnType<
            typeof model.liveSnapshot.safeParse
          >,
      );
    try {
      const cases: [Record<string, unknown>, string[]][] = [
        [
          snapshot("ready", true, true),
          ["get_live_relay", "live_can_take_control"],
        ],
        [
          snapshot("running", true, false),
          [
            "get_live_interruption",
            "get_live_pending_changes",
            "get_live_relay",
            "live_can_take_control",
          ],
        ],
        [
          snapshot("interrupted", true, true),
          [
            "get_live_pending_changes",
            "get_live_resume_options",
            "get_live_relay",
          ],
        ],
        [snapshot("finished", false, false), ["get_live_relay"]],
      ];
      for (const [snap, expected] of cases) {
        const { rpc, client: c } = client({
          get_live_state: missing,
          get_live_snapshot: { data: snap, error: null },
          get_live_relay: { data: relay, error: null },
          live_can_take_control: { data: false, error: null },
        });
        const read = await readLiveState(c, meetingId);
        expect(rpc.mock.calls.map(([name]) => name)).toEqual([
          "get_live_state",
          "get_live_snapshot",
          ...expected,
        ]);
        expect(read.data).toBe(snap);
        expect(read.parts?.relay).toMatchObject(relay);
      }

      // Sin relevo legible: el estado de control simple.
      const { rpc, client: c } = client({
        get_live_state: missing,
        get_live_snapshot: {
          data: snapshot("finished", false, false),
          error: null,
        },
        get_live_relay: { data: null, error: { code: "42883", message: "x" } },
        get_live_control: { data: control, error: null },
      });
      const read = await readLiveState(c, meetingId);
      expect(rpc.mock.calls.map(([name]) => name)).toContain(
        "get_live_control",
      );
      expect(read.parts).toMatchObject({ relay: null, control });
    } finally {
      parse.mockRestore();
    }
  });
});
