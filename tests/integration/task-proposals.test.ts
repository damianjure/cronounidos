import { beforeAll, afterAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";

// Slice 11 (S7): a task sent from Programa to another area stays «Propuesta»
// until that area's Responsable (or Admin) approves it. A proposal is not a real
// task: it does not count for the area state, gives no task access and sends
// no notice.
const id = (n: number) =>
  `99000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("task proposals", () => {
  let db: PGlite;
  const org = id(100);
  const admin = 1,
    programResp = 2,
    programCollab = 3,
    programViewer = 4,
    musicResp = 5,
    musicCollab = 6,
    soundResp = 7,
    outsider = 8,
    programCollab2 = 9;
  const pMusicCollab = id(300),
    pProgramCollab = id(301);
  const meeting = id(400);
  let program = "",
    music = "",
    sound = "";

  async function actor(n: number | null, sql: string) {
    await db.exec(
      `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
    );
    try {
      return await db.query<Record<string, unknown>>(sql);
    } finally {
      await db.exec(
        "reset role;select set_config('request.jwt.claim.sub','',false)",
      );
    }
  }
  const outcome = (who: number | null, sql: string) =>
    actor(who, sql).then(
      () => "ALLOWED",
      (e: Error) => e.message,
    );
  const save = (user: number, areas: unknown[], person = "null") =>
    actor(
      admin,
      `select public.save_member_access('${org}','${id(user)}',${person},null,'${JSON.stringify(areas)}'::jsonb)`,
    );
  const propose = (who: number | null, team: string, title: string) =>
    actor(
      who,
      `select public.propose_area_task('${meeting}','${team}','${title}',null,true) as id`,
    );
  const newProposal = async (
    title: string,
    team = music,
    who = programCollab,
  ) => (await propose(who, team, title)).rows[0].id as string;
  const saveTask = (
    who: number,
    team: string,
    title: string,
    people: string[] = [],
  ) =>
    actor(
      who,
      `select public.save_area_task('${meeting}','${team}',null,'${title}',null,true,'${JSON.stringify(people)}'::jsonb,null) as id`,
    ).then((r) => r.rows[0].id as string);
  const state = async (team = music) =>
    (
      await db.query<{ state: string }>(
        `select state from public.meeting_area_state where meeting_id='${meeting}' and team_id='${team}'`,
      )
    ).rows[0]?.state ?? "pending";
  const statusOf = async (task: string) =>
    (
      await db.query<{ status: string }>(
        `select status from public.area_tasks where id='${task}'`,
      )
    ).rows[0]?.status;
  const notices = async (user: number) =>
    (
      await db.query<{ kind: string }>(
        `select kind::text from public.assignment_notifications where user_id='${id(user)}' and kind::text like 'task_%'`,
      )
    ).rows;
  const taskAccess = async (user: number) =>
    (
      await actor(
        user,
        `select private.has_task_access('${org}','${meeting}','${music}') r`,
      )
    ).rows[0].r;

  beforeAll(async () => {
    db = await migratedDb(
      `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
    );
    const users = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','proposals');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values ${users.map((n) => `('${org}','${id(n)}','approved')`).join(",")};
 insert into public.people(id,org_id,first_name,last_name) values
  ('${pMusicCollab}','${org}','Sofía','Demo'),('${pProgramCollab}','${org}','Luis','Demo');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values('${org}','${id(admin)}','administer',null);
 insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','Domingo 1','2026-11-08','10:00');
 select private.ensure_base_teams('${org}');`);
    const team = async (key: string) =>
      (
        await db.query<{ id: string }>(
          `select id from public.teams where org_id='${org}' and area_key='${key}'`,
        )
      ).rows[0].id;
    program = await team("program");
    music = await team("music");
    sound = await team("sound");
    await save(programResp, [{ team: program, level: "responsible" }]);
    await save(
      programCollab,
      [{ team: program, level: "collaborator" }],
      `'${pProgramCollab}'`,
    );
    await save(programCollab2, [{ team: program, level: "collaborator" }]);
    await save(programViewer, []);
    await save(musicResp, [{ team: music, level: "responsible" }]);
    await save(
      musicCollab,
      [{ team: music, level: "collaborator" }],
      `'${pMusicCollab}'`,
    );
    await save(soundResp, [{ team: sound, level: "responsible" }]);
  });
  afterAll(async () => await db.close());

  describe("previous behavior of normal tasks", () => {
    it("a normal task still counts, notifies and gives access", async () => {
      const t = await saveTask(musicResp, music, "Ensayo", [pMusicCollab]);
      expect(await state()).toBe("pending");
      expect((await notices(musicCollab)).map((n) => n.kind)).toEqual([
        "task_assigned",
      ]);
      expect(await taskAccess(musicCollab)).toBe(true);
      await actor(musicResp, `select public.set_area_task_done('${t}',true)`);
      expect(await state()).toBe("ready");
      await actor(musicResp, `select public.delete_area_task('${t}')`);
      expect(await state()).toBe("ready");
    });
  });

  describe("who can propose", () => {
    it("lets the Programa Responsable and Colabora propose to another area", async () => {
      for (const who of [programResp, programCollab]) {
        const t = await newProposal(`Idea ${who}`, music, who);
        expect(await statusOf(t)).toBe("proposed");
      }
      const row = (
        await db.query<{ proposed_by: string; required: boolean }>(
          `select proposed_by, required from public.area_tasks where title='Idea ${programCollab}'`,
        )
      ).rows[0];
      expect(row.proposed_by).toBe(id(programCollab));
    });
    it("denies viewers, other areas, outsiders, anon, Programa itself and bad input", async () => {
      for (const who of [
        programViewer,
        musicResp,
        musicCollab,
        soundResp,
        outsider,
        admin,
      ]) {
        const r = await outcome(
          who,
          `select public.propose_area_task('${meeting}','${music}','X',null,true)`,
        );
        expect([who, r]).toEqual([who, expect.stringMatching(/Forbidden/)]);
      }
      expect(
        await outcome(
          null,
          `select public.propose_area_task('${meeting}','${music}','X',null,true)`,
        ),
      ).not.toBe("ALLOWED");
      expect(
        await outcome(
          programCollab,
          `select public.propose_area_task('${meeting}','${program}','X',null,true)`,
        ),
      ).toMatch(/Forbidden/);
      expect(
        await outcome(
          programCollab,
          `select public.propose_area_task('${meeting}','${music}','   ',null,true)`,
        ),
      ).toMatch(/Invalid/);
      expect(
        await outcome(
          programCollab,
          `select public.propose_area_task('${meeting}','${music}','X',null,null)`,
        ),
      ).toMatch(/Invalid/);
    });
  });

  // What /mi-area relies on for a team that is not theirs: proposing is
  // accepted, the preparation is refused and only one's own proposals are read.
  it("a Programa Colabora reads only their own proposals of another team", async () => {
    const mine = await newProposal("Mía", sound);
    await newProposal("Ajena", sound, programCollab2);
    const rows = await actor(
      programCollab,
      `select id from public.area_tasks where team_id='${sound}' and status='proposed' and proposed_by='${id(programCollab)}'`,
    );
    expect(rows.rows.map((r) => r.id)).toEqual([mine]);
    expect(
      (
        await actor(
          programCollab,
          `select title from public.area_tasks where team_id='${sound}'`,
        )
      ).rows,
    ).toEqual([{ title: "Mía" }]);
    expect(
      await outcome(
        programCollab,
        `select public.list_area_prep('${meeting}','${sound}')`,
      ),
    ).toMatch(/Forbidden/);
    for (const [who, call] of [
      [programCollab, `public.accept_area_task_proposal('${mine}')`],
      [programCollab, `public.set_area_state('${meeting}','${sound}','ready')`],
    ] as const)
      expect(await outcome(who, `select ${call}`)).toMatch(/Forbidden/);
  });

  describe("a proposal is not a real task", () => {
    it("does not count for the area state or the overview", async () => {
      const real = await saveTask(musicResp, music, "Real");
      await actor(
        musicResp,
        `select public.set_area_task_done('${real}',true)`,
      );
      expect(await state()).toBe("ready");
      const p = await newProposal("Sin contar");
      expect(await state()).toBe("ready");
      const overview = (
        await actor(admin, `select public.area_overview('${meeting}') r`)
      ).rows[0].r as {
        teamId: string;
        required: number;
        requiredDone: number;
      }[];
      const m = overview.find((o) => o.teamId === music)!;
      expect([Number(m.required), Number(m.requiredDone)]).toEqual([1, 1]);
      // accepting makes it count: the area goes back to pending
      await actor(musicResp, `select public.accept_area_task_proposal('${p}')`);
      expect(await state()).toBe("pending");
      await actor(musicResp, `select public.delete_area_task('${p}')`);
      expect(await state()).toBe("ready");
      await actor(musicResp, `select public.delete_area_task('${real}')`);
    });
    it("gives no task access until accepted", async () => {
      const p = await newProposal("Con asignada");
      // an assignee cannot be set through the API; force one to prove the guard
      await db.exec(
        `insert into public.area_task_assignees(task_id,org_id,person_id,is_responsible) values('${p}','${org}','${pMusicCollab}',false)`,
      );
      expect(await taskAccess(musicCollab)).toBe(false);
      expect(await taskAccess(programCollab)).toBe(false);
      await actor(musicResp, `select public.accept_area_task_proposal('${p}')`);
      expect(await taskAccess(musicCollab)).toBe(true);
      await actor(musicResp, `select public.delete_area_task('${p}')`);
    });
    it("sends no notice while proposed; it notifies once accepted and assigned", async () => {
      const before = (await notices(musicCollab)).length;
      const p = await newProposal("Aviso");
      await actor(musicResp, `select public.reject_area_task_proposal('${p}')`);
      const p2 = await newProposal("Aviso 2");
      expect((await notices(musicCollab)).length).toBe(before);
      await expect(
        actor(
          musicResp,
          `select public.save_area_task('${meeting}','${music}','${p2}','Aviso 2',null,true,'["${pMusicCollab}"]'::jsonb,null)`,
        ),
      ).rejects.toThrow(/Forbidden/);
      expect((await notices(musicCollab)).length).toBe(before);
      await actor(
        musicResp,
        `select public.accept_area_task_proposal('${p2}')`,
      );
      await actor(
        musicResp,
        `select public.save_area_task('${meeting}','${music}','${p2}','Aviso 2',null,true,'["${pMusicCollab}"]'::jsonb,null)`,
      );
      expect((await notices(musicCollab)).length).toBe(before + 1);
      await actor(musicResp, `select public.delete_area_task('${p2}')`);
    });
    it("cannot be closed, edited or deleted as a normal task", async () => {
      const p = await newProposal("Intocable");
      for (const sql of [
        `select public.set_area_task_done('${p}',true)`,
        `select public.delete_area_task('${p}')`,
        `select public.save_area_task('${meeting}','${music}','${p}','Nuevo',null,true,'[]'::jsonb,null)`,
      ])
        expect(await outcome(musicResp, sql)).toMatch(/Forbidden/);
      expect(await statusOf(p)).toBe("proposed");
      await actor(musicResp, `select public.reject_area_task_proposal('${p}')`);
    });
  });

  describe("who sees a proposal", () => {
    it("shows it to its proposer, the area Responsable and Admin only", async () => {
      const p = await newProposal("Visible");
      await db.exec(
        `insert into public.area_task_assignees(task_id,org_id,person_id,is_responsible) values('${p}','${org}','${pMusicCollab}',false)`,
      );
      const seen = async (who: number) =>
        (await actor(who, `select id from public.area_tasks where id='${p}'`))
          .rows.length;
      expect(await seen(programCollab)).toBe(1);
      expect(await seen(musicResp)).toBe(1);
      expect(await seen(admin)).toBe(1);
      for (const who of [programCollab2, musicCollab, soundResp, outsider])
        expect([who, await seen(who)]).toEqual([who, 0]);
      const prep = (
        await actor(
          musicResp,
          `select public.list_area_prep('${meeting}','${music}') r`,
        )
      ).rows[0].r as {
        tasks: { id: string }[];
        proposals: { id: string; canDecide: boolean }[];
      };
      expect(prep.tasks.map((t) => t.id)).not.toContain(p);
      expect(
        prep.proposals.filter((r) => r.id === p).map((r) => r.canDecide),
      ).toEqual([true]);
      await actor(musicResp, `select public.reject_area_task_proposal('${p}')`);
    });
    it("hides proposals from a member who only holds task access", async () => {
      const real = await saveTask(musicResp, music, "Con acceso", [
        pMusicCollab,
      ]);
      const p = await newProposal("Oculta");
      const prep = (
        await actor(
          musicCollab,
          `select public.list_area_prep('${meeting}','${music}') r`,
        )
      ).rows[0].r as { tasks: { id: string }[]; proposals: unknown[] };
      expect(prep.tasks.map((t) => t.id)).toEqual([real]);
      expect(prep.proposals).toEqual([]);
      await actor(musicResp, `select public.reject_area_task_proposal('${p}')`);
      await actor(musicResp, `select public.delete_area_task('${real}')`);
    });
  });

  describe("who accepts and rejects", () => {
    it("lets only the area Responsable and Admin accept or reject", async () => {
      for (const fn of [
        "accept_area_task_proposal",
        "reject_area_task_proposal",
      ]) {
        const p = await newProposal(`Decide ${fn}`);
        for (const who of [
          programCollab,
          programResp,
          programCollab2,
          musicCollab,
          soundResp,
          outsider,
        ]) {
          const r = await outcome(who, `select public.${fn}('${p}')`);
          expect([fn, who, r]).toEqual([
            fn,
            who,
            expect.stringMatching(/Forbidden/),
          ]);
        }
        expect(await outcome(null, `select public.${fn}('${p}')`)).not.toBe(
          "ALLOWED",
        );
        expect(await statusOf(p)).toBe("proposed");
        await actor(admin, `select public.${fn}('${p}')`);
        await db.exec(`delete from public.area_tasks where id='${p}'`);
      }
    });
    it("a proposer cannot approve their own proposal without managing the area", async () => {
      const p = await newProposal("Propia", music, programResp);
      expect(
        await outcome(
          programResp,
          `select public.accept_area_task_proposal('${p}')`,
        ),
      ).toMatch(/Forbidden/);
      await actor(musicResp, `select public.reject_area_task_proposal('${p}')`);
    });
    it("accepting makes a real task and is idempotent", async () => {
      const p = await newProposal("Aceptar");
      await actor(musicResp, `select public.accept_area_task_proposal('${p}')`);
      expect(await statusOf(p)).toBe("active");
      const stamp = async () =>
        (
          await db.query(
            `select updated_at from public.area_tasks where id='${p}'`,
          )
        ).rows[0];
      const first = await stamp();
      await actor(musicResp, `select public.accept_area_task_proposal('${p}')`);
      expect(await stamp()).toEqual(first);
      await actor(musicResp, `select public.set_area_task_done('${p}',true)`);
      expect(await state()).toBe("ready");
      await actor(musicResp, `select public.delete_area_task('${p}')`);
    });
    it("rejecting deletes the proposal, is idempotent and refuses real tasks", async () => {
      const p = await newProposal("Rechazar");
      await actor(musicResp, `select public.reject_area_task_proposal('${p}')`);
      expect(await statusOf(p)).toBeUndefined();
      await actor(musicResp, `select public.reject_area_task_proposal('${p}')`);
      const real = await saveTask(musicResp, music, "Real 2");
      expect(
        await outcome(
          musicResp,
          `select public.reject_area_task_proposal('${real}')`,
        ),
      ).toMatch(/Not a proposal/);
      await actor(musicResp, `select public.delete_area_task('${real}')`);
    });
  });
});
