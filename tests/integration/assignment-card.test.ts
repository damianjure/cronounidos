import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { e18World, U, P, org, id } from "../helpers/e18-world";

// «Respuestas» card (wireframe 1b): the manager's note on an assignment and the
// «Aún no lo sé» answer with its two reminders. Fictitious data only.
describe("assignment card: note, «Aún no lo sé» and its reminders", () => {
  let x: Awaited<ReturnType<typeof e18World>>;
  const role = id(1300),
    soundRole = id(1301);
  let n = 0;
  const roleOf = (team: string) => (team === x.teams.sound ? soundRole : role);
  // A published meeting `days` ahead with one position held by `person`.
  async function staffed(days: number, person: string, team: string) {
    const k = 1310 + n++ * 10;
    const m = id(k),
      rev = id(k + 1),
      pos = id(k + 2),
      asg = id(k + 3);
    await x.w.db.exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time) values('${m}','${org}','Reunión +${days}',(now() at time zone 'America/Argentina/Buenos_Aires')::date+${days},'10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
        values('${rev}','${org}','${m}',1,'${id(U.admin)}',now()+interval '${days} days'+interval '6 hours','Reunión +${days}',(now() at time zone 'America/Argentina/Buenos_Aires')::date+${days},'10:00',now());
      update public.meetings set published_revision_id='${rev}',draft_revision_id=null,status='published' where id='${m}';
      insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${pos}','${org}','${m}','${team}','${roleOf(team)}','critical',1);
      insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id) values('${asg}','${org}','${m}','${pos}','${person}','${team}','${roleOf(team)}')`);
    return { m, rev, pos, asg };
  }
  // Published revisions are immutable; a test moves the date with the guard off.
  const rewrite = async (rev: string, set: string) => {
    await x.w.db.exec(`set session_replication_role=replica;
      update public.meeting_revisions set ${set} where id='${rev}';
      reset session_replication_role`);
  };
  const row = async (asg: string) =>
    (
      await x.w.db.query<{
        status: string;
        responded_at: string | null;
        manager_note: string | null;
      }>(
        `select status::text, to_char(responded_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') responded_at, manager_note from public.assignments where id='${asg}'`,
      )
    ).rows[0];
  const answer = async (
    user: number,
    person: string,
    meeting: string,
    asg: string,
    status: string,
    reason = "null",
  ) => {
    const r = await row(asg);
    return x.outcome(
      user,
      `select public.respond_assignments('${meeting}','${person}','${status}','${JSON.stringify([{ id: asg, status: r.status, respondedAt: r.responded_at }])}'::jsonb,${reason})`,
    );
  };
  const reminders = async (user: number) =>
    (await x.notices(user, "reminder_pending")).map((r) => ({
      stage: r.payload_json.stage,
      reminder: r.payload_json.reminder,
    }));

  beforeAll(async () => {
    x = await e18World();
    await x.w.db.exec(
      `insert into public.roles(id,org_id,team_id,name) values('${role}','${org}','${x.teams.music}','Cámara 1'),('${soundRole}','${org}','${x.teams.sound}','Mesa principal')`,
    );
  });
  afterAll(async () => await x.w.db.close());

  describe("«Aún no lo sé»", () => {
    it("is accepted, stamps the answer time and can change to any other answer", async () => {
      const s = await staffed(30, P.musicCollab, x.teams.music);
      expect(
        await answer(U.musicCollab, P.musicCollab, s.m, s.asg, "unsure"),
      ).toBe("ALLOWED");
      let r = await row(s.asg);
      expect(r.status).toBe("unsure");
      expect(r.responded_at).not.toBeNull();
      // Back and forth: confirm, unsure again, decline (reason optional), unsure, pending.
      for (const next of [
        "confirmed",
        "unsure",
        "unavailable",
        "unsure",
        "pending",
      ]) {
        expect(
          await answer(U.musicCollab, P.musicCollab, s.m, s.asg, next),
        ).toBe("ALLOWED");
        r = await row(s.asg);
        expect(r.status).toBe(next);
      }
      expect(r.responded_at).toBeNull();
      // Each change keeps its history row, with the previous status.
      const events = (
        await x.w.db.query<{ status: string; previous_status: string }>(
          `select details_json->>'status' status, details_json->>'previous_status' previous_status from public.assignment_events where assignment_id='${s.asg}' order by at,id`,
        )
      ).rows;
      expect(events.map((e) => e.status)).toEqual([
        "pending",
        "unsure",
        "confirmed",
        "unsure",
        "unavailable",
        "unsure",
        "pending",
      ]);
      expect(events[2].previous_status).toBe("unsure");
    });

    it("the manager (who confirms for the person) can answer it too, but a stranger cannot", async () => {
      const s = await staffed(31, P.musicCollab, x.teams.music);
      expect(
        await answer(U.soundCollab, P.musicCollab, s.m, s.asg, "unsure"),
      ).toMatch(/Forbidden/);
      expect(
        await answer(U.musicResp, P.musicCollab, s.m, s.asg, "unsure"),
      ).toBe("ALLOWED");
    });

    it("a stale or invalid expected status is still refused", async () => {
      const s = await staffed(32, P.musicCollab, x.teams.music);
      expect(
        await x.outcome(
          U.musicCollab,
          `select public.respond_assignments('${s.m}','${P.musicCollab}','unsure','[{"id":"${s.asg}","status":"nope","respondedAt":null}]'::jsonb,null)`,
        ),
      ).toMatch(/Invalid confirmations/);
    });

    it("keeps counting as pending where the pending number is shown", async () => {
      const s = await staffed(33, P.musicCollab, x.teams.music);
      await answer(U.musicCollab, P.musicCollab, s.m, s.asg, "unsure");
      const cal = (await x.rows(
        U.admin,
        `select public.calendar_overview('${org}',(now() at time zone 'America/Argentina/Buenos_Aires')::date+30,(now() at time zone 'America/Argentina/Buenos_Aires')::date+36) j`,
      )) as { j: unknown }[];
      const find = (node: unknown): { pending: number } | undefined => {
        if (Array.isArray(node)) return node.map(find).find(Boolean);
        if (node && typeof node === "object") {
          const o = node as Record<string, unknown>;
          if (o.id === s.m && typeof o.pending === "number")
            return o as { pending: number };
          return Object.values(o).map(find).find(Boolean);
        }
        return undefined;
      };
      expect(find(cal[0].j)?.pending).toBe(1);
      // The people matrix reads «Pendiente» for it too.
      const matrix = (await x.rows(
        U.admin,
        `select public.people_matrix('${s.m}') j`,
      )) as { j: { personId: string; state: string }[] }[];
      expect(matrix[0].j.find((p) => p.personId === P.musicCollab)?.state).toBe(
        "pending",
      );
    });
  });

  describe("the manager's note", () => {
    it("the Responsable of the team and Programa write it; the assigned person and other teams cannot", async () => {
      const s = await staffed(34, P.musicCollab, x.teams.music);
      const set = (user: number, note: string) =>
        x.outcome(
          user,
          `select public.set_assignment_note('${s.asg}',${note === "null" ? "null" : `'${note}'`})`,
        );
      expect(await set(U.musicResp, "Llegá a las 9:30")).toBe("ALLOWED");
      expect((await row(s.asg)).manager_note).toBe("Llegá a las 9:30");
      expect(await set(U.programResp, "Traé el trípode")).toBe("ALLOWED");
      expect(await set(U.admin, "Traé el trípode 2")).toBe("ALLOWED");
      for (const user of [U.musicCollab, U.soundResp, U.soundCollab, U.plain])
        expect(await set(user, "No debería")).toMatch(/Forbidden/);
      expect((await row(s.asg)).manager_note).toBe("Traé el trípode 2");
      // Blank clears it; more than 300 characters is refused.
      expect(await set(U.musicResp, "   ")).toBe("ALLOWED");
      expect((await row(s.asg)).manager_note).toBeNull();
      expect(await set(U.musicResp, "a".repeat(301))).toMatch(/Note too long/);
    });

    it("Puestos reads «Aún no sabe» and the note only for those who can assign for the team, and replacing keeps working", async () => {
      const s = await staffed(37, P.musicCollab, x.teams.music);
      await answer(U.musicCollab, P.musicCollab, s.m, s.asg, "unsure");
      await x.outcome(
        U.musicResp,
        `select public.set_assignment_note('${s.asg}','Llegá a las 9:30')`,
      );
      type View = {
        teams: {
          id: string;
          positions: {
            id: string;
            assignment: {
              id: string;
              status: string;
              respondedAt: string | null;
              note: string | null;
            } | null;
          }[];
        }[];
      };
      const seen = async (user: number) => {
        const r = (await x.rows(
          user,
          `select public.get_meeting_staffing('${s.m}') j`,
        )) as { j: View }[];
        return r[0].j.teams
          .flatMap((t) => t.positions)
          .find((p) => p.id === s.pos)?.assignment;
      };
      for (const user of [U.admin, U.programResp, U.musicResp])
        expect(await seen(user)).toMatchObject({
          status: "unsure",
          note: "Llegá a las 9:30",
        });
      // Another team's Responsable does not even see the position.
      expect(await seen(U.soundResp)).toBeUndefined();
      // The stale-answer check of «Reemplazar» takes the real status.
      const current = (await seen(U.musicResp))!;
      expect(
        await x.outcome(
          U.musicResp,
          `select public.staff_meeting_position('${s.pos}',(select version from public.meetings where id='${s.m}'),'${P.musicResp}','${current.id}','unsure','${current.respondedAt}')`,
        ),
      ).toBe("ALLOWED");
    });

    it("the functions patched for Puestos keep their grants, and anon reads nothing", async () => {
      const priv = async (fn: string, role: string) =>
        (
          await x.w.db.query<{ ok: boolean }>(
            `select has_function_privilege('${role}','${fn}','execute') ok`,
          )
        ).rows[0].ok;
      for (const fn of [
        "public.get_meeting_staffing(uuid)",
        "public.get_block_staffing(uuid)",
        "public.get_team_block_responsibles(uuid,uuid)",
      ]) {
        expect(await priv(fn, "anon")).toBe(false);
        expect(await priv(fn, "authenticated")).toBe(true);
      }
      for (const fn of [
        "private.send_assignment_reminders()",
        "private.send_planner_unsure_notices()",
        "private.expire_operational_notices(timestamptz)",
      ])
        expect(await priv(fn, "authenticated")).toBe(false);
    });

    it("Puestos history says WHO replaced someone, and only to those who already see the position", async () => {
      const s = await staffed(39, P.musicCollab, x.teams.music);
      type View = {
        teams: {
          positions: {
            id: string;
            assignment: { id: string; respondedAt: string | null } | null;
            history: {
              personName: string;
              replaced: boolean;
              replacementName?: string | null;
              replacementPersonId?: string | null;
            }[];
          }[];
        }[];
      };
      const read = async (user: number) =>
        (
          (await x.rows(
            user,
            `select public.get_meeting_staffing('${s.m}') j`,
          )) as { j: View }[]
        )[0].j.teams
          .flatMap((t) => t.positions)
          .find((p) => p.id === s.pos);
      const before = (await read(U.musicResp))!;
      expect(before.history.some((h) => h.replaced)).toBe(false);
      await x.outcome(
        U.musicResp,
        `select public.staff_meeting_position('${s.pos}',(select version from public.meetings where id='${s.m}'),'${P.musicResp}','${before.assignment!.id}','pending',${before.assignment!.respondedAt ? `'${before.assignment!.respondedAt}'` : "null"})`,
      );
      const replaced = (await read(U.musicResp))!.history.find(
        (h) => h.replaced,
      );
      expect(replaced).toBeDefined();
      expect(replaced?.replacementPersonId).toBe(P.musicResp);
      expect(replaced?.replacementName).toBeTruthy();
      // Who cannot see the position still cannot see the replacement.
      expect(await read(U.soundResp)).toBeUndefined();
    });

    it("is refused on a closed meeting", async () => {
      const other = await staffed(36, P.musicCollab, x.teams.music);
      await x.w.db.exec(
        `update public.meetings set status='cancelled' where id='${other.m}'`,
      );
      expect(
        await x.outcome(
          U.musicResp,
          `select public.set_assignment_note('${other.asg}','Tarde')`,
        ),
      ).toMatch(/Meeting closed/);
    });

    it("leaves no history row, and the card payload shows it only to the person and the managers", async () => {
      const s = await staffed(37, P.musicCollab, x.teams.music);
      const before = (
        await x.w.db.query<{ c: string }>(
          `select count(*) c from public.assignment_events where assignment_id='${s.asg}'`,
        )
      ).rows[0].c;
      await x.outcome(
        U.musicResp,
        `select public.set_assignment_note('${s.asg}','Llegá temprano')`,
      );
      const after = (
        await x.w.db.query<{ c: string }>(
          `select count(*) c from public.assignment_events where assignment_id='${s.asg}'`,
        )
      ).rows[0].c;
      expect(after).toBe(before);
      const read = async (user: number) =>
        (
          (await x.rows(
            user,
            `select public.get_meeting_confirmations('${s.m}') j`,
          )) as {
            j: {
              assignments: {
                id: string;
                note?: string;
                canEditNote: boolean;
              }[];
            };
          }[]
        )[0].j.assignments.find((a) => a.id === s.asg);
      expect(await read(U.musicCollab)).toMatchObject({
        note: "Llegá temprano",
        canEditNote: false,
      });
      expect(await read(U.musicResp)).toMatchObject({
        note: "Llegá temprano",
        canEditNote: true,
      });
      // Someone with no part in the team reads neither the card nor the table row.
      expect(
        await x.outcome(
          U.soundCollab,
          `select public.get_meeting_confirmations('${s.m}')`,
        ),
      ).toMatch(/Forbidden/);
      expect(
        await x.rows(
          U.soundCollab,
          `select manager_note from public.assignments where id='${s.asg}'`,
        ),
      ).toEqual([]);
      expect(
        await x.rows(
          U.plain,
          `select manager_note from public.assignments where id='${s.asg}'`,
        ),
      ).toEqual([]);
    });

    it("keeps who wrote it and when; a deleted account reads «Cuenta eliminada» and never its real name", async () => {
      const s = await staffed(38, P.musicCollab, x.teams.music);
      const read = async (user: number) =>
        (
          (await x.rows(
            user,
            `select public.get_meeting_confirmations('${s.m}') j`,
          )) as {
            j: {
              assignments: {
                id: string;
                note?: string | null;
                noteBy?: string | null;
                noteAt?: string | null;
              }[];
            };
          }[]
        )[0].j.assignments.find((a) => a.id === s.asg);
      // Before anyone writes: no author, nothing invented.
      expect(await read(U.musicResp)).toMatchObject({ noteBy: null });
      await x.outcome(
        U.musicResp,
        `select public.set_assignment_note('${s.asg}','Llegá temprano')`,
      );
      const written = await read(U.musicResp);
      expect(written?.note).toBe("Llegá temprano");
      expect(written?.noteBy).toBeTruthy();
      expect(written?.noteBy).not.toBe("Cuenta eliminada");
      expect(written?.noteAt).toBeTruthy();
      // Positive control for the next check: another manager rewriting it takes over.
      await x.outcome(
        U.programResp,
        `select public.set_assignment_note('${s.asg}','Llegá 9:30')`,
      );
      const taken = await read(U.musicResp);
      expect(taken?.noteBy).toBeTruthy();
      expect(taken?.noteBy).not.toBe(written?.noteBy);
      // The author's account is deleted: the scrubbed profile still links to the
      // person, but the screen must say «Cuenta eliminada».
      await x.w.db.exec(
        `update public.profiles set display_name='Cuenta eliminada' where user_id='${id(U.programResp)}'`,
      );
      expect((await read(U.musicResp))?.noteBy).toBe("Cuenta eliminada");
      // Clearing the text keeps the row's author: the screen just has no text.
      await x.outcome(
        U.musicResp,
        `select public.set_assignment_note('${s.asg}',null)`,
      );
      const cleared = await read(U.musicResp);
      expect(cleared?.note ?? null).toBeNull();
      expect(cleared?.noteAt).toBeTruthy();
      // The fixture is shared: put the profile back.
      await x.w.db.exec(
        `update public.profiles set display_name='Programa Ficticio' where user_id='${id(U.programResp)}'`,
      );
    });

    it("no one writes it by hand: anonymous calls and direct updates are refused", async () => {
      const s = await staffed(38, P.musicCollab, x.teams.music);
      expect(
        await x.outcome(
          null,
          `select public.set_assignment_note('${s.asg}','Hola')`,
        ),
      ).toMatch(/permission denied|Forbidden/);
      expect(
        await x.outcome(
          null,
          `select manager_note from public.assignments where id='${s.asg}'`,
        ),
      ).toMatch(/permission denied/);
      // Even the Responsable cannot update the column straight on the table.
      expect(
        await x.outcome(
          U.musicResp,
          `update public.assignments set manager_note='directo' where id='${s.asg}'`,
        ),
      ).toMatch(/permission denied/);
      expect((await row(s.asg)).manager_note).toBeNull();
      expect(
        await x.outcome(null, "select private.send_unsure_reminders()"),
      ).toMatch(/permission denied/);
    });

    it("travels in the assignment notice when it was written before the person was told", async () => {
      const k = 1900;
      const m = id(k);
      await x.w.db.exec(`
        insert into public.meetings(id,org_id,title,date,start_local_time) values('${m}','${org}','Con nota',(now() at time zone 'America/Argentina/Buenos_Aires')::date+20,'10:00');
        insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
          values('${id(k + 1)}','${org}','${m}',1,'${id(U.admin)}',now()+interval '20 days','Con nota',(now() at time zone 'America/Argentina/Buenos_Aires')::date+20,'10:00',now());
        update public.meetings set published_revision_id='${id(k + 1)}',draft_revision_id=null,status='published' where id='${m}';
        insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values('${id(k + 2)}','${org}','${m}','${x.teams.music}','${role}','critical',1);
        insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,role_id,manager_note) values('${id(k + 3)}','${org}','${m}','${id(k + 2)}','${P.musicCollab}','${x.teams.music}','${role}','Llegá a las 9:30')`);
      const assigned = (await x.notices(U.musicCollab, "assigned")).filter(
        (r) => r.payload_json.title === "Con nota",
      );
      expect(assigned).toHaveLength(1);
      expect(assigned[0].payload_json).toMatchObject({
        team: "Música",
        role: "Cámara 1",
        note: "Llegá a las 9:30",
      });
      // The notice is the assigned person's alone: nobody else reads it, not even
      // the Responsable who could write the note.
      for (const other of [U.musicResp, U.programResp, U.admin, U.soundCollab])
        expect(
          await x.rows(
            other,
            `select id from public.assignment_notifications where payload_json->>'note'='Llegá a las 9:30'`,
          ),
        ).toEqual([]);
    });
  });

  describe("«Aún no lo sé» reminders (7 and 2 days)", () => {
    it("none while the meeting is more than 7 days away", async () => {
      const s = await staffed(10, P.soundCollab, x.teams.sound);
      await answer(U.soundCollab, P.soundCollab, s.m, s.asg, "unsure");
      await x.w.db.exec("select private.send_assignment_reminders()");
      expect(
        (await reminders(U.soundCollab)).filter((r) => r.reminder === "unsure"),
      ).toEqual([]);
    });

    it("the 7-day one comes with the daily job, once; the 2-day one follows; nothing repeats", async () => {
      const s = await staffed(7, P.musicResp, x.teams.music);
      await x.w.db.exec(
        `update public.assignments set status='unsure',responded_at=now() where id='${s.asg}'`,
      );
      // Setting the status by hand fires the same path as answering: the
      // meeting is 7 days away, so the first one is already due.
      await x.w.db.exec("select private.send_assignment_reminders()");
      await x.w.db.exec("select private.send_assignment_reminders()");
      expect(await reminders(U.musicResp)).toEqual([
        { stage: 7, reminder: "unsure" },
      ]);
      // Two days before: the second one, once.
      await rewrite(
        s.rev,
        "local_date=(now() at time zone 'America/Argentina/Buenos_Aires')::date+2,scheduled_start=now()+interval '2 days'+interval '6 hours'",
      );
      await x.w.db.exec("select private.send_assignment_reminders()");
      await x.w.db.exec("select private.send_assignment_reminders()");
      const all = await x.notices(U.musicResp, "reminder_pending");
      expect(all.map((r) => r.payload_json.stage)).toEqual([7, 2]);
      expect(all[1].payload_json).toMatchObject({
        reminder: "unsure",
        daysLeft: 2,
        role: "Cámara 1",
      });
    });

    it("a person who answers with less than 7 days left gets the first one right then", async () => {
      const s = await staffed(5, P.soundCollab, x.teams.sound);
      const before = (await reminders(U.soundCollab)).length;
      await answer(U.soundCollab, P.soundCollab, s.m, s.asg, "unsure");
      const now = await reminders(U.soundCollab);
      expect(now.length).toBe(before + 1);
      expect(now.at(-1)).toEqual({ stage: 7, reminder: "unsure" });
      // The daily job does not send it again.
      await x.w.db.exec("select private.send_assignment_reminders()");
      expect((await reminders(U.soundCollab)).length).toBe(before + 1);
    });

    it("answering with 2 days left sends the 2-day one, not both", async () => {
      const s = await staffed(2, P.musicCollab, x.teams.music);
      const before = (await reminders(U.musicCollab)).length;
      await answer(U.musicCollab, P.musicCollab, s.m, s.asg, "unsure");
      const added = (await reminders(U.musicCollab)).slice(before);
      expect(added).toEqual([{ stage: 2, reminder: "unsure" }]);
    });

    it("a confirmed person gets none, and going back to pending does not block the usual reminder", async () => {
      const s = await staffed(3, P.soundCollab, x.teams.sound);
      await answer(U.soundCollab, P.soundCollab, s.m, s.asg, "confirmed");
      await x.w.db.exec("select private.send_assignment_reminders()");
      const forThis = async () =>
        (await x.notices(U.soundCollab, "reminder_pending")).filter(
          (r) => r.payload_json.title === "Reunión +3",
        );
      expect(await forThis()).toEqual([]);
      await answer(U.soundCollab, P.soundCollab, s.m, s.asg, "unsure");
      expect(await forThis()).toHaveLength(1);
      await answer(U.soundCollab, P.soundCollab, s.m, s.asg, "pending");
      await x.w.db.exec("select private.send_assignment_reminders()");
      const usual = (await forThis()).filter((r) => !r.payload_json.reminder);
      expect(usual).toHaveLength(1);
    });

    it("a meeting that starts in less than 24 hours gets no reminder", async () => {
      const s = await staffed(1, P.musicResp, x.teams.music);
      await rewrite(s.rev, "scheduled_start=now()+interval '5 hours'");
      const before = (await reminders(U.musicResp)).length;
      await x.w.db.exec(
        `update public.assignments set status='unsure',responded_at=now() where id='${s.asg}'`,
      );
      await x.w.db.exec("select private.send_assignment_reminders()");
      expect((await reminders(U.musicResp)).length).toBe(before);
    });

    it("the reminder jobs are not callable by a signed-in user", async () => {
      await expect(
        x.w.as(U.musicCollab, "select private.send_unsure_reminders()"),
      ).rejects.toThrow(/permission denied/);
    });

    describe("aviso a Producción", () => {
      const planner = async (user: number, title: string) =>
        (await x.notices(user, "planner_unsure_pending")).filter(
          (r) => r.payload_json.title === title,
        );
      const job = () =>
        x.w.db.exec("select private.send_assignment_reminders()");
      // Earlier tests leave «Aún no lo sé» assignments around: start clean.
      beforeEach(async () => {
        await x.w.db.exec(
          `update public.assignments set status='pending' where status='unsure';
           delete from public.assignment_notifications where kind::text='planner_unsure_pending'`,
        );
      });

      it("two days before, Producción is told once, with person, role and meeting; the team's Responsable, once by the team notice", async () => {
        const s = await staffed(2, P.musicCollab, x.teams.music);
        await x.w.db.exec(
          `update public.assignments set status='unsure',responded_at=now() where id='${s.asg}'`,
        );
        await job();
        await job();
        for (const user of [U.admin, U.programResp]) {
          const got = await planner(user, "Reunión +2");
          expect(got).toHaveLength(1);
          expect(got[0].payload_json).toMatchObject({
            role: "Cámara 1",
            daysLeft: 2,
          });
          expect(got[0].payload_json.person).toBeTruthy();
          expect(got[0].payload_json.note).toBeUndefined();
        }
        // The Responsable hears it in the notice of their team, not twice.
        expect(await planner(U.musicResp, "Reunión +2")).toEqual([]);
        // Other tests leave their own «Reunión +2»: only this meeting counts.
        const team = (
          await x.w.db.query<{ payload_json: Record<string, unknown> }>(
            `select payload_json from public.assignment_notifications
              where kind::text='team_pending' and user_id='${id(U.musicResp)}' and meeting_id='${s.m}'`,
          )
        ).rows;
        expect(team).toHaveLength(1);
        expect(team[0].payload_json).toMatchObject({
          teamId: x.teams.music,
          peopleTotal: 1,
          daysLeft: 2,
        });
        // The person who answered does not get the planning notice.
        expect(await planner(U.musicCollab, "Reunión +2")).toEqual([]);
      });

      it("a Responsable of another team does not get it", async () => {
        const s = await staffed(2, P.soundCollab, x.teams.sound);
        await x.w.db.exec(
          `update public.assignments set status='unsure',responded_at=now() where id='${s.asg}'`,
        );
        await job();
        expect(await planner(U.musicResp, "Reunión +2")).toEqual([]);
      });

      it("nothing at 4 days, nothing for a confirmed person, nothing under 24 h", async () => {
        const far = await staffed(4, P.musicCollab, x.teams.music);
        await x.w.db.exec(
          `update public.assignments set status='unsure',responded_at=now() where id='${far.asg}'`,
        );
        const done = await staffed(2, P.soundCollab, x.teams.sound);
        await x.w.db.exec(
          `update public.assignments set status='confirmed',responded_at=now() where id='${done.asg}'`,
        );
        const soon = await staffed(1, P.musicResp, x.teams.music);
        await rewrite(soon.rev, "scheduled_start=now()+interval '5 hours'");
        await x.w.db.exec(
          `update public.assignments set status='unsure',responded_at=now() where id='${soon.asg}'`,
        );
        await job();
        expect(await planner(U.admin, "Reunión +4")).toEqual([]);
        expect(await planner(U.admin, "Reunión +1")).toEqual([]);
        expect((await planner(U.admin, "Reunión +2")).length).toBe(0);
      });

      it("a person who answers before the job gets planning told only if they stay unsure", async () => {
        const s = await staffed(2, P.musicCollab, x.teams.music);
        await x.w.db.exec(
          `update public.assignments set status='unsure',responded_at=now() where id='${s.asg}'`,
        );
        await x.w.db.exec(
          `update public.assignments set status='confirmed' where id='${s.asg}'`,
        );
        const before = (await planner(U.admin, "Reunión +2")).length;
        await job();
        expect((await planner(U.admin, "Reunión +2")).length).toBe(before);
      });

      it("the job is not callable by a signed-in user", async () => {
        await expect(
          x.w.as(U.admin, "select private.send_planner_unsure_notices()"),
        ).rejects.toThrow(/permission denied/);
      });
    });
  });
});
