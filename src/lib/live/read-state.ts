import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import {
  liveControl,
  liveInterruption,
  livePendingChanges,
  liveRelay,
  liveResumeOptions,
  liveSnapshot,
  type LiveControl,
  type LiveInterruption,
  type LivePendingChanges,
  type LiveRelay,
  type LiveResumeOptions,
} from "./model";

/** Lo que acompaña al snapshot; cada parte es null si no aplica o no se pudo leer. */
export type LiveParts = {
  interruption: LiveInterruption | null;
  pendingChanges: LivePendingChanges | null;
  resumeOptions: LiveResumeOptions | null;
  relay: LiveRelay | null;
  control: LiveControl | null;
  canTake: boolean | null;
};

/**
 * Una lectura de la pantalla en vivo. `data`/`error` son la respuesta del
 * snapshot, igual que la de `get_live_snapshot`; `parts` solo existe cuando el
 * snapshot se leyó bien.
 */
export type LiveStateRead = {
  data: unknown;
  error: PostgrestError | null;
  parts: LiveParts | null;
};

// PostgREST: la función no existe en el esquema (migración no aplicada todavía).
const MISSING_FUNCTION = "PGRST202";

const parse = <T>(
  schema: { safeParse: (v: unknown) => { success: boolean; data?: T } },
  value: unknown,
): T | null => {
  if (value === null || value === undefined) return null;
  const parsed = schema.safeParse(value);
  return parsed.success ? (parsed.data as T) : null;
};

function partsFrom(raw: Record<string, unknown>): LiveParts {
  return {
    interruption: parse<LiveInterruption>(liveInterruption, raw.interruption),
    pendingChanges: parse<LivePendingChanges>(
      livePendingChanges,
      raw.pendingChanges,
    ),
    resumeOptions: parse<LiveResumeOptions>(
      liveResumeOptions,
      raw.resumeOptions,
    ),
    relay: parse<LiveRelay>(liveRelay, raw.relay),
    control: parse<LiveControl>(liveControl, raw.control),
    canTake: typeof raw.canTake === "boolean" ? raw.canTake : null,
  };
}

/** Lee todo en una ida y vuelta (`get_live_state`). */
export async function readLiveState(
  client: SupabaseClient,
  meetingId: string,
): Promise<LiveStateRead> {
  const { data, error } = await client.rpc("get_live_state", {
    p_meeting: meetingId,
  });
  if (error?.code === MISSING_FUNCTION)
    return readLiveStateOneByOne(client, meetingId);
  if (error) return { data: null, error, parts: null };
  const raw =
    data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  return { data: raw.snapshot ?? null, error: null, parts: partsFrom(raw) };
}

/**
 * La lectura de antes, llamada por llamada, para una base que todavía no tiene
 * `get_live_state`. Se puede borrar cuando la migración
 * 20270218120100_live_state_single_read esté aplicada en producción.
 */
async function readLiveStateOneByOne(
  client: SupabaseClient,
  meetingId: string,
): Promise<LiveStateRead> {
  const args = { p_meeting: meetingId };
  const { data, error } = await client.rpc("get_live_snapshot", args);
  const snapshot = error ? null : liveSnapshot.safeParse(data);
  if (!snapshot?.success) return { data, error, parts: null };
  const { status, canOperate, canLead } = snapshot.data;
  const read = async (name: string) => {
    const result = await client.rpc(name, args);
    return result.error ? null : (result.data as unknown);
  };
  const raw: Record<string, unknown> = {};
  if (status === "running")
    raw.interruption = await read("get_live_interruption");
  if (canOperate && (status === "running" || status === "interrupted"))
    raw.pendingChanges = await read("get_live_pending_changes");
  if (canLead && status === "interrupted")
    raw.resumeOptions = await read("get_live_resume_options");
  raw.relay = await read("get_live_relay");
  if (!liveRelay.safeParse(raw.relay).success)
    raw.control = await read("get_live_control");
  if (canOperate && (status === "running" || status === "ready"))
    raw.canTake = await read("live_can_take_control");
  return { data, error: null, parts: partsFrom(raw) };
}
