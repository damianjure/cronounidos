import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { U, World, id, org } from "../helpers/access-world";
import { pgliteClient } from "./support/pglite-client";

// Entrega 7: a new activity starts with the minutes its type had in the last
// meeting that used it, read with the permissions of who edits.
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: vi.fn() }));
import { loadLastSeconds } from "@/lib/editor/last-minutes";

let w: World;
const uuid = (n: number) =>
  `97000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [WORSHIP, MESSAGE, NEVER] = [uuid(1), uuid(2), uuid(3)];
const TODAY = uuid(500);
const DAY = "2099-11-15";

/** A meeting with one revision and its activities, in minutes. */
async function meeting(
  n: number,
  date: string,
  blocks: [type: string | null, minutes: number][],
  more: { status?: string; team?: string; parent?: string } = {},
) {
  const [m, r] = [uuid(n), uuid(n + 1000)];
  await w.db.exec(`
 insert into public.meetings(id,org_id,title,date,start_local_time,status,owner_team_id,parent_meeting_id)
  values('${m}','${org}','Reunión ficticia ${n}','${date}','10:00','draft',${more.team ? `'${more.team}'` : "null"},${more.parent ? `'${more.parent}'` : "null"});
 insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start)
  values('${r}','${org}','${m}',1,'${id(U.admin)}','${date}T13:00:00Z');
 update public.meetings set draft_revision_id='${r}'${more.status ? `, status='${more.status}'` : ""} where id='${m}';`);
  for (const [i, [type, minutes]] of blocks.entries())
    await w.db.exec(
      `insert into public.meeting_blocks(org_id,revision_id,block_type_id,sort_order,name,duration_seconds) values('${org}','${r}',${type ? `'${type}'` : "null"},${i},'Actividad ${i}',${minutes * 60})`,
    );
}

beforeAll(async () => {
  w = await World.create();
  await w.db.exec(
    `insert into public.block_types(id,org_id,name) values('${WORSHIP}','${org}','Alabanza'),('${MESSAGE}','${org}','Mensaje'),('${NEVER}','${org}','Ofrenda')`,
  );
  await meeting(10, "2099-10-25", [
    [WORSHIP, 40],
    [MESSAGE, 35],
  ]);
  // The last one that used it: its first activity of the type counts, and one
  // left at zero does not.
  await meeting(11, "2099-11-08", [
    [WORSHIP, 0],
    [WORSHIP, 25],
    [WORSHIP, 5],
    [null, 50],
  ]);
  await meeting(500, DAY, [[WORSHIP, 90]]);
  // None of these is «the last meeting».
  await meeting(12, "2099-11-22", [[WORSHIP, 61]]);
  await meeting(13, "2099-11-12", [[WORSHIP, 62]], { status: "cancelled" });
  await meeting(14, "2099-11-13", [[WORSHIP, 63]], { team: w.teams.music });
  await meeting(15, "2099-11-14", [[WORSHIP, 64]], { parent: uuid(11) });
});
afterAll(async () => await w.db.close());

const read = async (user: number) => {
  const client = pgliteClient(w.db, id(user));
  const from = vi.spyOn(client, "from");
  const last = await loadLastSeconds(client as never, org, TODAY, DAY);
  return { last: Object.fromEntries(last), reads: from.mock.calls.length };
};

it("gives the minutes of the last meeting that used each type", async () => {
  expect(await read(U.admin)).toEqual({
    last: { [WORSHIP]: 25 * 60, [MESSAGE]: 35 * 60 },
    // Two reads, however many types or activities there are.
    reads: 2,
  });
});

it("gives nothing to who cannot read those meetings", async () => {
  expect((await read(U.foreignAdmin)).last).toEqual({});
});

it("a failed read leaves the minutes as always", async () => {
  const answer = { data: null, error: { message: "unavailable" } };
  const query: unknown = new Proxy(
    {},
    {
      get: (_, key) =>
        key === "then"
          ? (ok: (v: unknown) => unknown) => Promise.resolve(answer).then(ok)
          : () => query,
    },
  );
  const client = { from: () => query } as never;
  expect((await loadLastSeconds(client, org, TODAY, DAY)).size).toBe(0);
});
