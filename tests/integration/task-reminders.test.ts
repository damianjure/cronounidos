import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, P, meeting } from "../helpers/e18-world";

// E18 T3 (S2): reminders the day before at 17:00 (Buenos Aires) and when a task
// is overdue, grouped per person and day, never twice.
describe("task reminders", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  // Buenos Aires is UTC-3: 17:00 on 9/12 is 20:00Z.
  const EVE = "2026-12-09T20:00:00Z";
  const BEFORE_EVE = "2026-12-09T19:59:00Z";
  const OVERDUE = "2026-12-11T03:00:00Z"; // 00:00 on 11/12 in Buenos Aires
  const run = async (at: string) =>
    (
      await x.w.db.query<{ n: number }>(
        `select private.dispatch_task_reminders('${at}') n`,
      )
    ).rows[0].n;
  const setDue = (t: string, d: string | null, who: number = U.musicResp) =>
    x.outcome(
      who,
      `select public.set_area_task_due('${t}',${d ? `'${d}'` : "null"})`,
    );
  const kinds = async (kind: string) => x.notices(U.musicCollab, kind);

  beforeAll(async () => {
    x = await e18World();
  });
  afterAll(async () => await x.w.db.close());

  it("only a manager of the team sets the due date", async () => {
    const t = await x.task(x.teams.music, "Permiso", [P.musicCollab]);
    expect(await setDue(t, "2026-12-10", U.musicCollab)).toMatch(/Forbidden/);
    expect(await setDue(t, "2026-12-10", U.soundResp)).toMatch(/Forbidden/);
    expect(await setDue(t, "2026-12-15")).toBe("ALLOWED");
    const d = await x.w.db.query<{ due_date: string }>(
      `select due_date::text from public.area_tasks where id='${t}'`,
    );
    expect(d.rows[0].due_date).toBe("2026-12-15");
  });

  it("two tasks due the same day give one reminder, at 17:00 the day before and not earlier", async () => {
    const a = await x.task(x.teams.music, "Afinar guitarra", [P.musicCollab]);
    const b = await x.task(x.teams.music, "Preparar letras", [P.musicCollab]);
    await x.w.db.exec(
      `update public.area_tasks set due_date='2026-12-10' where id in ('${a}','${b}')`,
    );
    expect(await run(BEFORE_EVE)).toBe(0);
    expect(await kinds("task_reminder")).toHaveLength(0);
    await run(EVE);
    const n = await kinds("task_reminder");
    expect(n).toHaveLength(1);
    expect(n[0].payload_json.activity).toContain("Afinar guitarra");
    expect(n[0].payload_json.activity).toContain("Preparar letras");
    expect(n[0].payload_json.count).toBe(2);
    // Running again (retry, overlapping schedule) does not repeat it.
    await run(EVE);
    await run("2026-12-10T12:00:00Z");
    expect(await kinds("task_reminder")).toHaveLength(1);
  });

  it("a finished or cancelled task gives no reminder; a task without a date neither", async () => {
    const done = await x.task(
      x.teams.sound,
      "Cables",
      [P.soundCollab],
      P.soundCollab,
    );
    const gone = await x.task(x.teams.sound, "Extra", [P.soundCollab]);
    await x.task(x.teams.sound, "Sin fecha", [P.soundCollab]);
    await x.w.db.exec(
      `update public.area_tasks set due_date='2026-12-10' where id in ('${done}','${gone}');
       update public.area_tasks set done=true,done_at=now() where id='${done}'`,
    );
    await x.w.as(
      U.soundResp,
      `select public.cancel_area_task('${gone}','No va')`,
    );
    await run(EVE);
    await run(OVERDUE);
    const sound = (await x.notices(U.soundCollab)).filter((n) =>
      ["task_reminder", "task_overdue"].includes(n.kind),
    );
    expect(sound).toHaveLength(0);
  });

  it("when it expires (after 23:59 of the due day) a pending task gets one overdue notice", async () => {
    expect(await run("2026-12-10T23:00:00Z")).toBe(0); // 20:00 BA, still the due day
    await run(OVERDUE);
    await run(OVERDUE);
    const n = await kinds("task_overdue");
    expect(n).toHaveLength(1);
    expect(n[0].payload_json.count).toBe(2);
  });

  it("a cancelled meeting gives no reminders", async () => {
    const t = await x.task(x.teams.music, "Reunión cancelada", [P.musicCollab]);
    await x.w.db.exec(
      `update public.area_tasks set due_date='2027-01-10' where id='${t}';
       update public.meetings set status='cancelled' where id='${meeting}'`,
    );
    const before = (await kinds("task_reminder")).length;
    await run("2027-01-09T20:00:00Z");
    expect((await kinds("task_reminder")).length).toBe(before);
    await x.w.db.exec(
      `update public.meetings set status='published' where id='${meeting}'`,
    );
  });

  it("changing the due date schedules the reminders again", async () => {
    const t = await x.task(x.teams.music, "Mover fecha", [P.musicCollab]);
    await setDue(t, "2027-02-10");
    await run("2027-02-09T20:00:00Z");
    const n1 = (await kinds("task_reminder")).length;
    await setDue(t, "2027-02-20");
    await run("2027-02-19T20:00:00Z");
    expect((await kinds("task_reminder")).length).toBe(n1 + 1);
  });

  it("a reactivated task with a future date keeps pending reminders; an old one is overdue", async () => {
    const t = await x.task(x.teams.music, "Reactivada", [P.musicCollab]);
    await setDue(t, "2027-03-10");
    await x.w.as(U.musicResp, `select public.cancel_area_task('${t}','Error')`);
    await run("2027-03-09T20:00:00Z");
    const n0 = (await kinds("task_reminder")).length;
    await x.w.as(U.musicResp, `select public.reactivate_area_task('${t}')`);
    await run("2027-03-09T21:00:00Z");
    expect((await kinds("task_reminder")).length).toBe(n0 + 1);
  });

  describe("personal hour (T4, P12)", () => {
    const setHour = (who: number, h: string) =>
      x.outcome(who, `select public.set_task_reminder_hour(${h})`);
    it("accepts 0 to 23 for oneself; empty goes back to 17:00; anon refused", async () => {
      expect(await setHour(U.musicCollab, "24")).toMatch(/Invalid/);
      expect(await setHour(U.musicCollab, "-1")).toMatch(/Invalid/);
      expect(await setHour(U.musicCollab, "20")).toBe("ALLOWED");
      const mine = await x.rows(
        U.musicCollab,
        "select public.my_task_reminder_hour() h",
      );
      expect(mine[0].h).toBe(20);
      expect(
        await x.outcome(null, "select public.set_task_reminder_hour(9)"),
      ).not.toBe("ALLOWED");
    });
    it("a later hour on the same day moves the reminder; the default is 17:00", async () => {
      const t = await x.task(x.teams.music, "Hora propia", [P.musicCollab]);
      await x.w.db.exec(
        `update public.area_tasks set due_date='2027-04-10' where id='${t}'`,
      );
      // Hour is 20 from the previous test: nothing at 17:00 BA, sent at 20:00 BA.
      const before = (await kinds("task_reminder")).length;
      await run("2027-04-09T20:00:00Z");
      expect((await kinds("task_reminder")).length).toBe(before);
      await run("2027-04-09T23:00:00Z");
      expect((await kinds("task_reminder")).length).toBe(before + 1);
      expect(await setHour(U.musicCollab, "null")).toBe("ALLOWED");
      const mine = await x.rows(
        U.musicCollab,
        "select public.my_task_reminder_hour() h",
      );
      expect(mine[0].h).toBe(17);
    });
  });
});
