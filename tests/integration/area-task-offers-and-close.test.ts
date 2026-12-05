import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, meeting } from "../helpers/e18-world";

// Role test of /mi-area (05/12/2026): the screen only offers what the database
// accepts, and nobody without an account is asked to take a task over.
describe("area tasks: offers and closing match the database", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  type Prep = {
    me: string | null;
    proposable: string[];
    tasks: { id: string; canClose: boolean }[];
  };
  const prep = async (who: number) =>
    (
      await x.w.as<{ p: Prep }>(
        who,
        `select public.list_area_prep('${meeting}','${x.teams.music}') as p`,
      )
    ).rows[0].p;
  const canClose = async (who: number, t: string) =>
    (await prep(who)).tasks.find((row) => row.id === t)?.canClose;
  const close = (who: number, t: string) =>
    x.outcome(who, `select public.set_area_task_done('${t}', true)`);
  const orphan = async (title: string) => {
    const t = await x.task(x.teams.music, title, []);
    await x.w.db.exec(
      `update public.area_tasks set needs_responsible=true where id='${t}'`,
    );
    return t;
  };
  const propose = (t: string, person: string) =>
    x.outcome(
      U.musicResp,
      `select public.propose_task_responsible('${t}','${person}')`,
    );

  beforeAll(async () => {
    x = await e18World();
  });
  afterAll(async () => await x.w.db.close());

  it("does not offer Coordinacion to close a task nobody closes", async () => {
    const t = await x.task(x.teams.music, "Sin quien cierre", [P.musicCollab]);
    expect(await canClose(U.programResp, t)).toBe(false);
    expect(await close(U.programResp, t)).toMatch(/Forbidden/);
  });

  it("keeps Coordinacion closing for a responsible without an account", async () => {
    const t = await x.task(
      x.teams.music,
      "Cierra sin cuenta",
      [P.noAccount],
      P.noAccount,
    );
    expect(await canClose(U.programResp, t)).toBe(true);
    expect(await close(U.programResp, t)).toBe("ALLOWED");
  });

  it("keeps assignees and the team Responsable closing", async () => {
    const t = await x.task(x.teams.music, "Mia", [P.musicCollab]);
    expect(await canClose(U.musicCollab, t)).toBe(true);
    expect(await canClose(U.musicResp, t)).toBe(true);
  });

  it("refuses to propose someone without an account", async () => {
    const t = await orphan("Para proponer");
    expect(await propose(t, P.noAccount)).toMatch(/No account/);
    expect(await propose(t, P.musicCollab)).toBe("ALLOWED");
  });

  it("lists who may be proposed only to whoever may propose", async () => {
    const lead = await prep(U.musicResp);
    expect(lead.proposable).toContain(P.musicCollab);
    expect(lead.proposable).not.toContain(P.noAccount);
    expect(lead.me).toBe(P.musicResp);
    const member = await prep(U.musicCollab);
    expect(member.proposable).toEqual([]);
    expect(member.me).toBe(P.musicCollab);
  });

  it("treats an account without approval as no account", async () => {
    await x.w.db.exec(
      `update public.profiles set approved_at=null where person_id='${P.musicCollab}'`,
    );
    expect((await prep(U.musicResp)).proposable).not.toContain(P.musicCollab);
    expect(await propose(await orphan("Sin aprobar"), P.musicCollab)).toMatch(
      /No account/,
    );
  });

  it("gives another team's Responsable nobody to propose", async () => {
    expect(
      await x.outcome(
        U.soundResp,
        `select public.list_area_prep('${meeting}','${x.teams.music}')`,
      ),
    ).toMatch(/Forbidden/);
  });
});
