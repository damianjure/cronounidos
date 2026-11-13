import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, meeting } from "../helpers/e18-world";

// E18 T12 (S10): cancel and reactivate tasks. «Cancelada» keeps its history,
// leaves the area preparation and gives no reminders; assignees are told.
describe("cancel and reactivate tasks", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const cancel = (who: number, t: string, reason = "Ya no hace falta") =>
    x.outcome(who, `select public.cancel_area_task('${t}','${reason}')`);
  const reactivate = (who: number, t: string) =>
    x.outcome(who, `select public.reactivate_area_task('${t}')`);
  const areaState = async (team: string) =>
    (
      await x.w.db.query<{ state: string }>(
        `select state from public.meeting_area_state where meeting_id='${meeting}' and team_id='${team}'`,
      )
    ).rows[0]?.state;

  beforeAll(async () => {
    x = await e18World();
  });
  afterAll(async () => await x.w.db.close());

  it("keeps the previous behavior: a normal task still counts for the area", async () => {
    const t = await x.task(
      x.teams.music,
      "Afinar",
      [P.musicCollab],
      P.musicCollab,
    );
    await x.w.as(U.musicResp, `select public.set_area_task_done('${t}',true)`);
    expect(await areaState(x.teams.music)).toBe("ready");
    await x.w.as(U.musicResp, `select public.delete_area_task('${t}')`);
  });

  it("the Responsable cancels with a reason; it stays in history as Cancelada", async () => {
    const t = await x.task(
      x.teams.music,
      "Cancelable",
      [P.musicCollab],
      P.musicCollab,
    );
    expect(await cancel(U.musicResp, t, "Se suspendió")).toBe("ALLOWED");
    expect(await x.status(t)).toBe("cancelled");
    const ev = (
      await x.w.db.query<{
        kind: string;
        reason: string;
        actor_user_id: string;
      }>(
        `select kind, reason, actor_user_id from public.area_task_events where task_id='${t}' order by created_at`,
      )
    ).rows;
    expect(ev.map((e) => e.kind)).toContain("cancelled");
    expect(ev.find((e) => e.kind === "cancelled")?.reason).toBe("Se suspendió");
  });

  it("requires a reason", async () => {
    const t = await x.task(x.teams.music, "Sin motivo", [P.musicCollab]);
    expect(await cancel(U.musicResp, t, "   ")).toMatch(/Invalid/);
    expect(await x.status(t)).toBe("active");
  });

  it("a cancelled task leaves the area preparation and tells its assignees", async () => {
    const real = await x.task(
      x.teams.sound,
      "Cables",
      [P.soundCollab],
      P.soundCollab,
    );
    const extra = await x.task(
      x.teams.sound,
      "Extra",
      [P.soundCollab],
      P.soundCollab,
    );
    await x.w.as(
      U.soundResp,
      `select public.set_area_task_done('${real}',true)`,
    );
    expect(await areaState(x.teams.sound)).toBe("pending");
    await cancel(U.soundResp, extra);
    expect(await areaState(x.teams.sound)).toBe("ready");
    const n = await x.notices(U.soundCollab, "task_cancelled");
    expect(n.length).toBe(1);
    expect(n[0].payload_json.activity).toBe("Extra");
    const prep = (
      await x.w.as<{
        r: {
          tasks: { id: string }[];
          cancelled: { id: string; reason: string }[];
        };
      }>(
        U.soundResp,
        `select public.list_area_prep('${meeting}','${x.teams.sound}') r`,
      )
    ).rows[0].r;
    expect(prep.tasks.map((k) => k.id)).toEqual([real]);
    expect(prep.cancelled.map((k) => k.id)).toEqual([extra]);
    expect(prep.cancelled[0].reason).toBe("Ya no hace falta");
  });

  it("a cancelled task is not claimable nor closable", async () => {
    const t = await x.task(x.teams.music, "Reclamable", []);
    await cancel(U.musicResp, t);
    expect(
      await x.outcome(U.musicCollab, `select public.claim_area_task('${t}')`),
    ).toMatch(/Forbidden/);
    expect(
      await x.outcome(
        U.musicResp,
        `select public.set_area_task_done('${t}',true)`,
      ),
    ).toMatch(/Forbidden/);
  });

  it("who can cancel: Administración and the team Responsable; not a member or another team", async () => {
    const t = await x.task(x.teams.music, "Permisos", [P.musicCollab]);
    for (const who of [U.musicCollab, U.soundResp, U.plain, U.programResp]) {
      expect([who, await cancel(who, t)]).toEqual([
        who,
        expect.stringMatching(/Forbidden/),
      ]);
    }
    expect(await x.status(t)).toBe("active");
    expect(await cancel(U.admin, t)).toBe("ALLOWED");
  });

  it("without a Responsable, Programa can cancel", async () => {
    await x.w.db.exec(
      `delete from public.area_roles where team_id='${x.teams.stream}'`,
    );
    const team = x.teams.stream;
    await x.w.db.exec(
      `update public.teams set program_managed=true where id='${team}'`,
    );
    const t = await x.task(team, "Sin responsable", []);
    expect(await cancel(U.programResp, t)).toBe("ALLOWED");
    expect(await x.status(t)).toBe("cancelled");
    // With a Responsable present Programa cannot.
    const team2 = x.teams.music;
    await x.w.db.exec(
      `update public.teams set program_managed=true where id='${team2}'`,
    );
    const t2 = await x.task(team2, "Con responsable", []);
    expect(await cancel(U.programResp, t2)).toMatch(/Forbidden/);
  });

  it("history cannot be written or read directly by outsiders; Programa sees cancelled tasks it runs", async () => {
    expect(
      await x.outcome(
        U.musicResp,
        `insert into public.area_task_events(org_id,task_id,meeting_id,team_id,kind) values('${x.w.teams.music}','${x.w.teams.music}','${x.w.teams.music}','${x.w.teams.music}','deleted')`,
      ),
    ).not.toBe("ALLOWED");
    expect(
      await x.outcome(null, "select * from public.area_task_events"),
    ).not.toBe("ALLOWED");
    expect(
      (await x.rows(U.soundCollab, "select * from public.area_task_events"))
        .length,
    ).toBe(0);
    const prep = (
      await x.w.as<{ r: { cancelled: { id: string }[]; canCancel: boolean } }>(
        U.programResp,
        `select public.list_area_prep('${meeting}','${x.teams.stream}') r`,
      )
    ).rows[0].r;
    expect(prep.canCancel).toBe(true);
    expect(prep.cancelled.length).toBeGreaterThan(0);
  });

  it("reactivating returns pending (or Vencida if the date passed) and tells assignees", async () => {
    const t = await x.task(
      x.teams.music,
      "Reactivable",
      [P.musicCollab],
      P.musicCollab,
    );
    await x.w.as(U.musicResp, `select public.set_area_task_done('${t}',true)`);
    await cancel(U.musicResp, t);
    expect(await reactivate(U.musicCollab, t)).toMatch(/Forbidden/);
    expect(await reactivate(U.musicResp, t)).toBe("ALLOWED");
    const row = (
      await x.w.db.query<{ status: string; done: boolean }>(
        `select status, done from public.area_tasks where id='${t}'`,
      )
    ).rows[0];
    expect(row).toEqual({ status: "active", done: false });
    expect((await x.notices(U.musicCollab, "task_reactivated")).length).toBe(1);
    // Reactivating an active task changes nothing.
    expect(await reactivate(U.musicResp, t)).toBe("ALLOWED");
    expect((await x.notices(U.musicCollab, "task_reactivated")).length).toBe(1);
  });

  it("a reactivated task whose due date passed shows overdue", async () => {
    const t = await x.task(x.teams.music, "Vencida", [P.musicCollab]);
    await x.w.db.exec(
      `update public.area_tasks set due_date=current_date-1 where id='${t}'`,
    );
    await cancel(U.musicResp, t);
    await reactivate(U.musicResp, t);
    const prep = (
      await x.w.as<{ r: { tasks: { id: string; overdue: boolean }[] } }>(
        U.musicResp,
        `select public.list_area_prep('${meeting}','${x.teams.music}') r`,
      )
    ).rows[0].r;
    expect(prep.tasks.find((k) => k.id === t)?.overdue).toBe(true);
  });
});
