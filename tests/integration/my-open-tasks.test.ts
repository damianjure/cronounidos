import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, org } from "../helpers/e18-world";

// R-15: Inicio has to see the task that is assigned to me, overdue included.
describe("my_open_tasks", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const mine = async (who: number) =>
    (
      (await x.rows(who, `select public.my_open_tasks('${org}') as r`))[0] as {
        r: {
          title: string;
          overdue: boolean;
          required: boolean;
          meetingId: string;
          teamId: string;
        }[];
      }
    ).r;
  beforeAll(async () => {
    x = await e18World();
  });
  afterAll(async () => await x.w.db.close());

  it("lists my unfinished tasks, flags the overdue one, and nobody else's", async () => {
    const t = await x.task(
      x.teams.music,
      "Armar proyección",
      [P.musicCollab],
      P.musicCollab,
    );
    await x.w.db.exec(
      `update public.area_tasks set due_date=current_date-3 where id='${t}'`,
    );
    await x.task(
      x.teams.music,
      "Otra de alguien más",
      [P.musicResp],
      P.musicResp,
    );
    const rows = await mine(U.musicCollab);
    expect(rows.map((r) => r.title)).toEqual(["Armar proyección"]);
    expect(rows[0]).toMatchObject({ overdue: true, required: true });
    expect((await mine(U.soundCollab)).length).toBe(0);
  });

  it("drops a task that is done or cancelled", async () => {
    const t = await x.task(
      x.teams.music,
      "Ya hecha",
      [P.musicCollab],
      P.musicCollab,
    );
    await x.w.db.exec(`update public.area_tasks set done=true where id='${t}'`);
    const done = await x.task(
      x.teams.music,
      "Cancelada",
      [P.musicCollab],
      P.musicCollab,
    );
    await x.w.db.exec(
      `update public.area_tasks set status='cancelled' where id='${done}'`,
    );
    expect((await mine(U.musicCollab)).map((r) => r.title)).not.toEqual(
      expect.arrayContaining(["Ya hecha"]),
    );
    expect((await mine(U.musicCollab)).map((r) => r.title)).not.toEqual(
      expect.arrayContaining(["Cancelada"]),
    );
  });
});
