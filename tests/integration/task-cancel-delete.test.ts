import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, meeting, org } from "../helpers/e18-world";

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
      `update public.area_tasks set due_date=(now() at time zone 'America/Argentina/Buenos_Aires')::date-1 where id='${t}'`,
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

  describe("delete and restore (T13, S11)", () => {
    const remove = (who: number, t: string, reason = "Creada por error") =>
      x.outcome(who, `select public.remove_area_task('${t}','${reason}')`);
    const restore = (who: number, t: string) =>
      x.outcome(who, `select public.restore_area_task('${t}')`);
    const events = async (t: string) =>
      (
        await x.w.db.query<{
          kind: string;
          reason: string | null;
          actor_user_id: string;
        }>(
          `select kind, reason, actor_user_id from public.area_task_events where task_id='${t}' order by created_at, id`,
        )
      ).rows;
    const prepOf = async (who: number, team: string) =>
      (
        await x.w.as<{
          r: {
            tasks: { id: string; assignees: { reviewPending?: boolean }[] }[];
            cancelled: { id: string }[];
            deleted: { id: string; reason: string }[];
          };
        }>(who, `select public.list_area_prep('${meeting}','${team}') r`)
      ).rows[0].r;

    it("the legacy delete_area_task still removes the task from the list", async () => {
      const t = await x.task(x.teams.music, "Legado", [P.musicCollab]);
      expect(
        await x.outcome(U.musicResp, `select public.delete_area_task('${t}')`),
      ).toBe("ALLOWED");
      expect(
        (await prepOf(U.musicResp, x.teams.music)).tasks.map((k) => k.id),
      ).not.toContain(t);
    });

    it("needs a reason and the right person; the task leaves the list but history keeps who and when", async () => {
      const t = await x.task(
        x.teams.music,
        "Por error",
        [P.musicCollab],
        P.musicCollab,
      );
      expect(await remove(U.musicResp, t, " ")).toMatch(/Invalid/);
      for (const who of [U.musicCollab, U.soundResp, U.plain])
        expect([who, await remove(who, t)]).toEqual([
          who,
          expect.stringMatching(/Forbidden/),
        ]);
      expect(await remove(U.musicResp, t)).toBe("ALLOWED");
      expect(await remove(U.musicResp, t)).toBe("ALLOWED"); // idempotent
      expect(await x.status(t)).toBe("deleted");
      const prep = await prepOf(U.musicResp, x.teams.music);
      expect(prep.tasks.map((k) => k.id)).not.toContain(t);
      expect(prep.cancelled.map((k) => k.id)).not.toContain(t);
      expect(prep.deleted).toEqual([]); // only Administración sees the deleted list
      const adminPrep = await prepOf(U.admin, x.teams.music);
      expect(adminPrep.deleted.find((k) => k.id === t)?.reason).toBe(
        "Creada por error",
      );
      const ev = (await events(t)).filter((e) => e.kind === "deleted");
      expect(ev).toHaveLength(1);
      expect(ev[0].reason).toBe("Creada por error");
      expect(ev[0].actor_user_id).toBeTruthy();
      // The Responsable cannot read the deleted row directly.
      expect(
        await x.rows(
          U.musicResp,
          `select 1 from public.area_tasks where id='${t}'`,
        ),
      ).toEqual([]);
      expect(
        (
          await x.rows(
            U.admin,
            `select 1 from public.area_tasks where id='${t}'`,
          )
        ).length,
      ).toBe(1);
      expect(
        (await x.notices(U.musicCollab, "task_removed")).length,
      ).toBeGreaterThan(0);
    });

    it("only Administración restores; it comes back pending with its assignments", async () => {
      const t = await x.task(
        x.teams.music,
        "Restaurable",
        [P.musicCollab, P.musicResp],
        P.musicCollab,
      );
      await x.w.as(
        U.musicResp,
        `select public.set_area_task_done('${t}',true)`,
      );
      await remove(U.musicResp, t);
      for (const who of [U.musicResp, U.musicCollab, U.programResp])
        expect([who, await restore(who, t)]).toEqual([
          who,
          expect.stringMatching(/Forbidden/),
        ]);
      expect(await restore(U.admin, t)).toBe("ALLOWED");
      expect(await restore(U.admin, t)).toBe("ALLOWED"); // idempotent
      const row = (
        await x.w.db.query<{ status: string; done: boolean; n: number }>(
          `select status, done, (select count(*)::int from public.area_task_assignees where task_id=t.id) n from public.area_tasks t where id='${t}'`,
        )
      ).rows[0];
      expect(row).toEqual({ status: "active", done: false, n: 2 });
      expect((await events(t)).map((e) => e.kind)).toEqual(
        expect.arrayContaining(["deleted", "restored"]),
      );
    });

    it("an assignment of someone who left the team waits for review and is not reactivated", async () => {
      const t = await x.task(
        x.teams.music,
        "Salió",
        [P.musicCollab, P.musicResp],
        P.musicCollab,
      );
      await remove(U.musicResp, t);
      await x.w.db.exec(
        `delete from public.team_memberships where team_id='${x.teams.music}' and person_id='${P.musicCollab}'`,
      );
      await restore(U.admin, t);
      const prep = await prepOf(U.musicResp, x.teams.music);
      const task = prep.tasks.find((k) => k.id === t);
      expect(task?.assignees.filter((a) => a.reviewPending)).toHaveLength(1);
      expect(
        (
          await x.w.db.query<{ r: boolean }>(
            `select is_responsible r from public.area_task_assignees where task_id='${t}' and person_id='${P.musicCollab}'`,
          )
        ).rows[0].r,
      ).toBe(false);
      expect(
        (
          await x.w.db.query<{ n: boolean }>(
            `select needs_responsible n from public.area_tasks where id='${t}'`,
          )
        ).rows[0].n,
      ).toBe(true);
      // The person who left no longer gets access through that task.
      await x.w.db.exec(
        `delete from public.area_task_assignees where person_id='${P.musicCollab}' and task_id<>'${t}'`,
      );
      expect(
        (
          await x.w.as<{ r: boolean }>(
            U.musicCollab,
            `select private.has_task_access('${org}','${meeting}','${x.teams.music}') r`,
          )
        ).rows[0].r,
      ).toBe(false);
      await x.w.db.exec(
        `insert into public.team_memberships(org_id,team_id,person_id) select org_id,'${x.teams.music}','${P.musicCollab}' from public.people where id='${P.musicCollab}'`,
      );
    });

    it("restoring schedules only reminders that have not happened yet", async () => {
      const past = await x.task(x.teams.music, "Restaurada vieja", [
        P.musicCollab,
      ]);
      const future = await x.task(x.teams.music, "Restaurada futura", [
        P.musicCollab,
      ]);
      await x.w.db.exec(
        `update public.area_tasks set due_date=current_date+10 where id='${future}';
         update public.area_tasks set due_date=current_date-5 where id='${past}'`,
      );
      await remove(U.musicResp, past);
      await remove(U.musicResp, future);
      await restore(U.admin, past);
      await restore(U.admin, future);
      const n = async () =>
        (await x.notices(U.musicCollab)).filter(
          (k) =>
            (k.kind === "task_reminder" || k.kind === "task_overdue") &&
            String(k.payload_json.activity).includes("Restaurada"),
        ).length;
      const before = await n();
      // The old task is already overdue (nothing is sent for it), the future one is still ahead.
      await x.w.db.query(`select private.dispatch_task_reminders(now())`);
      expect(await n()).toBe(before);
      await x.w.db.query(
        `select private.dispatch_task_reminders(((current_date+9)::text || ' 20:00:00+00')::timestamptz)`,
      );
      expect(await n()).toBe(before + 1);
    });

    it("Programa deletes only when it runs the team and the team has no Responsable; anon cannot", async () => {
      const own = await x.task(x.teams.sound, "Con responsable", []);
      expect(await remove(U.programResp, own)).toMatch(/Forbidden/);
      await x.w.db.exec(
        `update public.teams set program_managed=true where id='${x.teams.stream}'`,
      );
      const free = await x.task(x.teams.stream, "Sin responsable 2", []);
      expect(await remove(U.programResp, free)).toBe("ALLOWED");
      expect(
        await x.outcome(null, `select public.remove_area_task('${free}','x')`),
      ).not.toBe("ALLOWED");
      expect(
        await x.outcome(null, `select public.restore_area_task('${free}')`),
      ).not.toBe("ALLOWED");
    });

    it("a cancelled task can be deleted and restored; an overdue restored task shows Vencida", async () => {
      const t = await x.task(x.teams.music, "Cancelada y borrada", [
        P.musicCollab,
      ]);
      await x.w.db.exec(
        `update public.area_tasks set due_date=current_date-3 where id='${t}'`,
      );
      await x.w.as(
        U.musicResp,
        `select public.cancel_area_task('${t}','Motivo')`,
      );
      await remove(U.musicResp, t);
      expect(await restore(U.admin, t)).toBe("ALLOWED");
      const row = (
        await x.w.db.query<{ status: string; cancel_reason: string | null }>(
          `select status, cancel_reason from public.area_tasks where id='${t}'`,
        )
      ).rows[0];
      expect(row).toEqual({ status: "active", cancel_reason: null });
      const prep = await x.w.as<{
        r: { tasks: { id: string; overdue: boolean }[] };
      }>(
        U.musicResp,
        `select public.list_area_prep('${meeting}','${x.teams.music}') r`,
      );
      expect(prep.rows[0].r.tasks.find((k) => k.id === t)?.overdue).toBe(true);
      const ev = (await events(t)).filter((e) => e.kind === "restored");
      expect(ev[0].actor_user_id).toBeTruthy();
    });

    it("a proposal cannot be deleted through remove_area_task", async () => {
      await x.w.db.exec(
        `update public.teams set program_managed=true where id='${x.teams.music}'`,
      );
      const p = (
        await x.w.as<{ id: string }>(
          U.programResp,
          `select public.propose_area_task('${meeting}','${x.teams.sound}','Propuesta',null,true) as id`,
        )
      ).rows[0].id;
      expect(await remove(U.soundResp, p)).toMatch(/Forbidden/);
    });
  });
});
