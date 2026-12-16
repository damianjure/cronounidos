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
