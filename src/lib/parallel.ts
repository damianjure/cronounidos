import "server-only";
import { z } from "zod";
import type { requireAccess } from "@/lib/auth";

type Approved = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;
const liveStatus = z.enum(["ready", "running", "interrupted", "finished"]);
export type LiveStatus = z.infer<typeof liveStatus>;

export type ParallelData = {
  programs: {
    id: string;
    title: string;
    startLocalTime: string;
    /** Null when it did not start, or when it could not be read. */
    live: LiveStatus | null;
    /** The viewer has a post in it. */
    serving: boolean;
  }[];
  /** Published ones the viewer takes no part in: a number, never a name. */
  others: number;
};
const childLive = z.object({
  status: liveStatus,
  canOperate: z.boolean(),
  canLead: z.boolean().default(false),
});
export type ParallelLiveState = z.infer<typeof childLive>;

export type Parallel =
  | ({ kind: "main" } & ParallelData)
  | {
      kind: "child";
      /** The title is null when the main meeting is out of the viewer's reach. */
      parent: { id: string; title: string | null };
      /** Null in a draft: there is no live before publishing. */
      live: ParallelLiveState | null;
    };

const programs = z.object({
  programs: z.array(
    z.object({ id: z.string(), title: z.string(), startLocalTime: z.string() }),
  ),
  others: z.number(),
});
const liveRows = z.array(
  z.object({ meeting_id: z.string(), status: liveStatus }),
);
const ownRows = z.array(z.object({ meeting_id: z.string() }));

/**
 * What runs at the same time as this meeting. The database decides who gets the
 * name of each program (`parallel_programs`); here only the state and the
 * viewer's own posts are added, and only to the ones it already answered.
 */
export async function loadParallel(
  access: Approved,
  id: string,
): Promise<Parallel | null> {
  const { client } = access;
  const answer = await client.rpc("parallel_programs", { p_parent: id });
  const main = answer.error ? null : programs.safeParse(answer.data);
  if (!main?.success) return loadChild(access, id);
  const ids = main.data.programs.map((program) => program.id);
  const [live, own] = ids.length
    ? await Promise.all([
        client
          .from("meeting_live_state")
          .select("meeting_id,status")
          .in("meeting_id", ids),
        client.rpc("my_assignment_calendar"),
      ])
    : [null, null];
  // A failed read only leaves out the state or «Servís acá».
  const states = new Map(
    liveRows
      .safeParse(live?.data)
      .data?.map((row) => [row.meeting_id, row.status]),
  );
  const mine = new Set(
    ownRows.safeParse(own?.data).data?.map((row) => row.meeting_id),
  );
  return {
    kind: "main",
    programs: main.data.programs.map((program) => ({
      ...program,
      live: states.get(program.id) ?? null,
      serving: mine.has(program.id),
    })),
    others: main.data.others,
  };
}

/** A parallel program answers «Forbidden» to `parallel_programs`: it has none. */
async function loadChild({ client, orgId }: Approved, id: string) {
  const parentId = await parentProgram({ client, orgId }, id);
  if (!parentId) return null;
  const [parent, live] = await Promise.all([
    client
      .from("meeting_list")
      .select("title")
      .eq("id", parentId)
      .maybeSingle(),
    client.rpc("get_live_snapshot", { p_meeting: id }),
  ]);
  return {
    kind: "child" as const,
    parent: {
      id: parentId,
      title: typeof parent.data?.title === "string" ? parent.data.title : null,
    },
    live: live.error ? null : (childLive.safeParse(live.data).data ?? null),
  };
}

/** The main meeting of a parallel program the viewer can read; null otherwise. */
export async function parentProgram(
  { client, orgId }: Pick<Approved, "client" | "orgId">,
  id: string,
): Promise<string | null> {
  const row = await client
    .from("meetings")
    .select("parent_meeting_id")
    .eq("id", id)
    .eq("org_id", orgId)
    .maybeSingle();
  return row.data?.parent_meeting_id ?? null;
}
