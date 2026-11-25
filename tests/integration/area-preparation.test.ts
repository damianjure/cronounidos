import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// Area preparation (A16–A27, A35–A36): tasks per meeting, area state apart from
// staffing coverage, notices, template copy. Only RPCs write; RLS limits reads.
let db: PGlite;
const id = (n: number) =>
  `91000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  media = id(200),
  sound = id(201),
  foreignTeam = id(202),
  meeting = id(400),
  meeting2 = id(401),
  foreignMeeting = id(402),
  template = id(500),
  foreignTemplate = id(501);
// users
const admin = 1,
  resp = 2,
  collab = 3,
  viewer = 4,
  prod = 5,
  foreignAdmin = 6,
  outsider = 7,
  collab2 = 8,
  soundResp = 9;
// people: pCollab linked to collab, pCollab2 to collab2, pRespP to resp,
// pNoAccount has no account, pForeign belongs to the other org
const pCollab = id(300),
  pCollab2 = id(301),
  pRespP = id(302),
  pNoAccount = id(303),
  pForeign = id(304);

async function actor(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query<Record<string, unknown>>(sql);
  } finally {
    await db.exec("reset role");
  }
}
const save = (
  user: number,
  special: string | null,
  areas: { team: string; level: string }[] = [],
  p = "null",
) =>
  `select public.save_member_access('${org}','${id(user)}',${p},${special ? `'${special}'` : "null"},'${JSON.stringify(areas)}'::jsonb)`;
const uuidList = (people: string[]) => `'${JSON.stringify(people)}'::jsonb`;
const saveTask = (
  m: string,
  team: string,
  task: string | null,
  title: string,
  opts: {
    note?: string | null;
    required?: boolean;
    people?: string[];
    responsible?: string | null;
  } = {},
) =>
  `select public.save_area_task('${m}','${team}',${task ? `'${task}'` : "null"},'${title}',${opts.note ? `'${opts.note}'` : "null"},${opts.required ?? true},${uuidList(opts.people ?? [])},${opts.responsible ? `'${opts.responsible}'` : "null"}) as id`;
const newTask = async (
  who: number,
  title: string,
  opts: Parameters<typeof saveTask>[4] = {},
  m = meeting,
) =>
  (await actor(who, saveTask(m, media, null, title, opts))).rows[0]
    .id as string;
const state = async (m = meeting, team = media) =>
  (
    await db.query<{ state: string }>(
      `select state from public.meeting_area_state where meeting_id='${m}' and team_id='${team}'`,
    )
  ).rows[0]?.state ?? "pending";
const done = (who: number, task: string, value = true) =>
  actor(who, `select public.set_area_task_done('${task}',${value})`);
const notices = async (user: number) =>
  (
    await db.query<{ kind: string; activity: string | null }>(
      `select kind::text, payload_json->>'activity' activity from public.assignment_notifications where user_id='${id(user)}' and kind::text like 'task_%' order by created_at, kind::text`,
    )
  ).rows;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  // Historical window: Producción cannot exist after the cleanup migration.
  for (const f of readdirSync("supabase/migrations").sort())
    if (f < PRODUCTION_CLEANUP)
      await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
  const users = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','prep-demo'),('${otherOrg}','Otra','prep-otra');
 insert into auth.users(id) values ${users.map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values
  ${[1, 2, 3, 4, 5, 7, 8, 9].map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${otherOrg}','${id(foreignAdmin)}','approved');
 insert into public.teams(id,org_id,name) values('${media}','${org}','Multimedia'),('${sound}','${org}','Sonido'),('${foreignTeam}','${otherOrg}','Multimedia');
 insert into public.people(id,org_id,first_name,last_name) values
  ('${pCollab}','${org}','Sofía','Demo'),('${pCollab2}','${org}','Luis','Demo'),('${pRespP}','${org}','Rosa','Demo'),
  ('${pNoAccount}','${org}','Pedro','SinCuenta'),('${pForeign}','${otherOrg}','Otra','Persona');
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values
  ('${org}','${id(admin)}','administer',null),('${otherOrg}','${id(foreignAdmin)}','administer',null);
 insert into public.meetings(id,org_id,title,date,start_local_time) values
  ('${meeting}','${org}','Domingo 1','2026-11-01','10:00'),('${meeting2}','${org}','Domingo 2','2026-11-08','10:00'),
  ('${foreignMeeting}','${otherOrg}','Ajena','2026-11-01','10:00');
 insert into public.meeting_templates(id,org_id,name) values('${template}','${org}','Domingo'),('${foreignTemplate}','${otherOrg}','Ajena');`);
  for (const [who, special, areas, p] of [
    [resp, null, [{ team: media, level: "responsible" }], `'${pRespP}'`],
    [collab, null, [{ team: media, level: "collaborator" }], `'${pCollab}'`],
    [collab2, null, [{ team: media, level: "collaborator" }], `'${pCollab2}'`],
    [viewer, null, [], "null"],
    [prod, "production", [], "null"],
    [soundResp, null, [{ team: sound, level: "responsible" }], "null"],
  ] as const)
    await actor(admin, save(who, special, [...areas], p));
});
afterAll(async () => await db.close());

describe("who manages tasks", () => {
  it("lets the area Responsable and Admin create tasks, nobody else", async () => {
    await newTask(resp, "Letras en pantalla");
    await newTask(admin, "Probar proyector");
    for (const who of [
      collab,
      viewer,
      prod,
      outsider,
      soundResp,
      foreignAdmin,
    ]) {
      const r = await actor(
        who,
        saveTask(meeting, media, null, "Intruso"),
      ).then(
        () => "ALLOWED",
        (e: Error) => e.message,
      );
      expect([who, r]).toEqual([who, expect.stringMatching(/Forbidden/)]);
    }
    await expect(
      actor(null, saveTask(meeting, media, null, "Anon")),
    ).rejects.toThrow();
    const { rows } = await db.query<{ title: string }>(
      `select title from public.area_tasks where meeting_id='${meeting}' order by title`,
    );
    expect(rows.map((r) => r.title)).toEqual([
      "Letras en pantalla",
      "Probar proyector",
    ]);
  });
  it("rejects invalid input: title, assignees from another org, responsible outside the assignees", async () => {
    await expect(
      actor(resp, saveTask(meeting, media, null, "   ")),
    ).rejects.toThrow(/Invalid/);
    await expect(
      actor(resp, saveTask(meeting, media, null, "X", { people: [pForeign] })),
    ).rejects.toThrow(/Invalid/);
    await expect(
      actor(
        resp,
        saveTask(meeting, media, null, "X", {
          people: [pCollab],
          responsible: pCollab2,
        }),
      ),
    ).rejects.toThrow(/Invalid/);
  });
  it("keeps one responsible per task at the database level", async () => {
    const t = await newTask(resp, "Doble", {
      people: [pCollab, pNoAccount],
      responsible: pCollab,
    });
    await expect(
      db.exec(
        `update public.area_task_assignees set is_responsible=true where task_id='${t}' and person_id='${pNoAccount}'`,
      ),
    ).rejects.toThrow();
  });
});

describe("who sees tasks (A23, A27)", () => {
  it("shows nothing to area members without a task in that meeting", async () => {
    for (const who of [collab2, viewer, outsider, foreignAdmin]) {
      const { rows } = await actor(who, `select id from public.area_tasks`);
      expect(rows).toHaveLength(0);
      await expect(
        actor(who, `select public.list_area_prep('${meeting}','${media}')`),
      ).rejects.toThrow(/Forbidden/);
    }
    await expect(
      actor(null, `select id from public.area_tasks`),
    ).rejects.toThrow();
  });
  it("lets a Colabora with an assigned task see ALL the area's tasks in that meeting only", async () => {
    await newTask(resp, "Asignada a Sofía", { people: [pCollab] });
    const all = (
      await db.query<{ n: number }>(
        `select count(*)::int n from public.area_tasks where meeting_id='${meeting}'`,
      )
    ).rows[0].n;
    const mine = await actor(collab, `select id from public.area_tasks`);
    expect(mine.rows).toHaveLength(all);
    const listed = await actor(
      collab,
      `select public.list_area_prep('${meeting}','${media}') as r`,
    );
    const body = listed.rows[0].r as { tasks: unknown[] };
    expect(body.tasks).toHaveLength(all);
    // A27: the task opens this meeting only.
    await newTask(resp, "Otra reunión", {}, meeting2);
    const other = await actor(
      collab,
      `select id from public.area_tasks where meeting_id='${meeting2}'`,
    );
    expect(other.rows).toHaveLength(0);
    await expect(
      actor(collab, `select public.list_area_prep('${meeting2}','${media}')`),
    ).rejects.toThrow(/Forbidden/);
  });
  it("shows the area to its Responsable, Producción and Admin without a task", async () => {
    for (const who of [resp, prod, admin]) {
      const { rows } = await actor(
        who,
        `select public.list_area_prep('${meeting}','${media}') as r`,
      );
      expect((rows[0].r as { tasks: unknown[] }).tasks.length).toBeGreaterThan(
        0,
      );
    }
    // Another area's Responsable does not see Multimedia.
    await expect(
      actor(soundResp, `select public.list_area_prep('${meeting}','${media}')`),
    ).rejects.toThrow(/Forbidden/);
  });
  it("blocks direct writes for every API role", async () => {
    for (const who of [admin, resp, collab, null])
      await expect(
        actor(
          who,
          `insert into public.area_tasks(org_id,meeting_id,team_id,title) values('${org}','${meeting}','${media}','x')`,
        ),
      ).rejects.toThrow();
  });
});

describe("closing tasks (A19, A21, A35)", () => {
  it("lets only the responsible person close; assigned-only Colabora cannot", async () => {
    const t = await newTask(resp, "Cerrar", {
      people: [pCollab, pCollab2],
      responsible: pCollab,
    });
    await expect(done(collab2, t)).rejects.toThrow(/Forbidden/);
    await expect(done(viewer, t)).rejects.toThrow(/Forbidden/);
    await expect(done(prod, t)).rejects.toThrow(/Forbidden/);
    await expect(done(null as never, t)).rejects.toThrow();
    await done(collab, t);
    const row = (
      await db.query<{ done: boolean; done_by_production: boolean }>(
        `select done, done_by_production from public.area_tasks where id='${t}'`,
      )
    ).rows[0];
    expect(row).toEqual({ done: true, done_by_production: false });
    // Reopen is allowed to the same actor.
    await done(collab, t, false);
  });
  it("lets the area Responsable and Admin close any task of the area", async () => {
    const t = await newTask(resp, "Por el responsable", {
      people: [pCollab],
      responsible: pCollab,
    });
    await done(resp, t);
    await done(admin, t, false);
    await done(admin, t);
  });
  it("lets Producción mark «Listo · Producción» only when the responsible has no account", async () => {
    const withAccount = await newTask(resp, "Con cuenta", {
      people: [pCollab],
      responsible: pCollab,
    });
    await expect(done(prod, withAccount)).rejects.toThrow(/Forbidden/);
    const noAccount = await newTask(resp, "Sin cuenta", {
      people: [pNoAccount],
      responsible: pNoAccount,
    });
    await done(prod, noAccount);
    const row = (
      await db.query<{ done: boolean; done_by_production: boolean }>(
        `select done, done_by_production from public.area_tasks where id='${noAccount}'`,
      )
    ).rows[0];
    expect(row).toEqual({ done: true, done_by_production: true });
  });
  it("does not let Producción close a task with no designated responsible", async () => {
    const t = await newTask(resp, "Sin responsable", { people: [pCollab] });
    await expect(done(prod, t)).rejects.toThrow(/Forbidden/);
    await done(resp, t);
    await done(admin, t, false);
    await done(admin, t);
  });
  it("rejects a task from another organization", async () => {
    const t = await newTask(resp, "Ajena al otro", {
      people: [pCollab],
      responsible: pCollab,
    });
    await expect(done(foreignAdmin, t)).rejects.toThrow(/Forbidden/);
  });
});

describe("area state (A04, A10, A17, A26, A36)", () => {
  it("becomes Lista when every Necesaria is done; Opcionales do not count", async () => {
    await db.exec(
      `delete from public.area_task_assignees;delete from public.area_tasks;delete from public.meeting_area_state`,
    );
    const a = await newTask(resp, "N1", {
      people: [pCollab],
      responsible: pCollab,
    });
    const b = await newTask(resp, "N2", {
      people: [pCollab],
      responsible: pCollab,
    });
    await newTask(resp, "Opcional", { required: false });
    expect(await state()).toBe("pending");
    await done(collab, a);
    expect(await state()).toBe("pending");
    await done(collab, b);
    expect(await state()).toBe("ready");
    await done(collab, b, false);
    expect(await state()).toBe("pending");
  });
  it("returns to Pendiente when a Lista task is edited and notifies the assignees (A22)", async () => {
    await db.exec(
      `delete from public.assignment_notifications where kind::text like 'task_%'`,
    );
    const t = await newTask(resp, "Editable", {
      people: [pCollab],
      responsible: pCollab,
    });
    await done(collab, t);
    // other tasks from the previous test are not done, so state stays pending;
    // make this the only required task for a clean read
    await db.exec(
      `update public.area_tasks set required=false where id<>'${t}'`,
    );
    await actor(
      admin,
      `select public.set_area_state('${meeting}','${media}','pending')`,
    );
    await done(collab, t, false);
    await done(collab, t);
    expect(await state()).toBe("ready");
    await actor(
      resp,
      saveTask(meeting, media, t, "Editable", {
        note: "nuevo material",
        people: [pCollab],
        responsible: pCollab,
      }),
    );
    const row = (
      await db.query<{ done: boolean }>(
        `select done from public.area_tasks where id='${t}'`,
      )
    ).rows[0];
    expect(row.done).toBe(false);
    expect(await state()).toBe("pending");
    expect((await notices(collab)).map((n) => n.kind)).toContain("task_reset");
  });
  it("does not reset a pending task nor notify when nothing changed", async () => {
    const t = await newTask(resp, "Sin cambios", {
      people: [pCollab2],
      responsible: pCollab2,
    });
    await db.exec(
      `delete from public.assignment_notifications where user_id='${id(collab2)}'`,
    );
    await actor(
      resp,
      saveTask(meeting, media, t, "Sin cambios", {
        people: [pCollab2],
        responsible: pCollab2,
      }),
    );
    expect(await notices(collab2)).toEqual([]);
  });
  it("lets only Responsable and Admin set the state; Producción and Colabora cannot (A26)", async () => {
    await actor(
      resp,
      `select public.set_area_state('${meeting}','${media}','not_involved')`,
    );
    expect(await state()).toBe("not_involved");
    await actor(
      admin,
      `select public.set_area_state('${meeting}','${media}','ready')`,
    );
    expect(await state()).toBe("ready");
    for (const who of [prod, collab, viewer, outsider, soundResp, foreignAdmin])
      await expect(
        actor(
          who,
          `select public.set_area_state('${meeting}','${media}','pending')`,
        ),
      ).rejects.toThrow(/Forbidden/);
    await expect(
      actor(
        null,
        `select public.set_area_state('${meeting}','${media}','pending')`,
      ),
    ).rejects.toThrow();
    await expect(
      actor(
        resp,
        `select public.set_area_state('${meeting}','${media}','nope')`,
      ),
    ).rejects.toThrow(/Invalid/);
  });
  it("goes back to Pendiente when work appears in a No interviene area (A36)", async () => {
    await actor(
      resp,
      `select public.set_area_state('${meeting}','${media}','not_involved')`,
    );
    await newTask(resp, "Trabajo nuevo");
    expect(await state()).toBe("pending");
  });
  it("is independent per area and per meeting", async () => {
    await actor(
      admin,
      `select public.set_area_state('${meeting}','${media}','ready')`,
    );
    expect(await state(meeting2, media)).toBe("pending");
    expect(await state(meeting, sound)).toBe("pending");
  });
  it("never touches staffing coverage tables", async () => {
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int n from public.assignments where meeting_id='${meeting}'`,
    );
    expect(rows[0].n).toBe(0);
  });
});

describe("notices (A24, in-app only)", () => {
  it("tells assigned and removed people with an account; people without account get none", async () => {
    await db.exec(`delete from public.assignment_notifications`);
    const t = await newTask(resp, "Avisos", {
      people: [pCollab, pNoAccount],
      responsible: pCollab,
    });
    expect(await notices(collab)).toEqual([
      { kind: "task_assigned", activity: "Avisos" },
    ]);
    await actor(
      resp,
      saveTask(meeting, media, t, "Avisos", {
        people: [pCollab2],
        responsible: pCollab2,
      }),
    );
    expect((await notices(collab)).map((n) => n.kind)).toEqual([
      "task_assigned",
      "task_removed",
    ]);
    expect((await notices(collab2)).map((n) => n.kind)).toEqual([
      "task_assigned",
    ]);
    await actor(resp, `select public.delete_area_task('${t}')`);
    expect((await notices(collab2)).map((n) => n.kind)).toContain(
      "task_removed",
    );
  });
  it("keeps notices private to their owner", async () => {
    const { rows } = await actor(
      collab2,
      `select user_id from public.assignment_notifications`,
    );
    expect(rows.every((r) => r.user_id === id(collab2))).toBe(true);
  });
});

describe("deleting and templates (A18)", () => {
  it("only the Responsable or Admin delete tasks", async () => {
    const t = await newTask(resp, "Borrable");
    for (const who of [collab, prod, viewer, soundResp, foreignAdmin])
      await expect(
        actor(who, `select public.delete_area_task('${t}')`),
      ).rejects.toThrow(/Forbidden/);
    await actor(admin, `select public.delete_area_task('${t}')`);
  });
  it("copies template tasks empty and never changes the template when a task is removed", async () => {
    await db.exec(`delete from public.area_task_assignees;delete from public.area_tasks;delete from public.meeting_area_state;
      insert into public.template_area_tasks(org_id,template_id,team_id,title,note,required) values
      ('${org}','${template}','${media}','Proyectar letras','nota',true),('${org}','${template}','${media}','Ensayo opcional',null,false)`);
    await actor(
      admin,
      `select public.copy_template_area_prep('${meeting}','${template}',true)`,
    );
    const { rows } = await db.query<{
      title: string;
      done: boolean;
      n: number;
    }>(
      `select t.title, t.done, (select count(*)::int from public.area_task_assignees a where a.task_id=t.id) n from public.area_tasks t where meeting_id='${meeting}' order by title`,
    );
    expect(rows).toEqual([
      { title: "Ensayo opcional", done: false, n: 0 },
      { title: "Proyectar letras", done: false, n: 0 },
    ]);
    const first = (
      await db.query<{ id: string }>(
        `select id from public.area_tasks where title='Proyectar letras'`,
      )
    ).rows[0].id;
    await actor(resp, `select public.delete_area_task('${first}')`);
    const tpl = await db.query(
      `select 1 from public.template_area_tasks where template_id='${template}'`,
    );
    expect(tpl.rows).toHaveLength(2);
    // second copy is refused, not duplicated
    await expect(
      actor(
        admin,
        `select public.copy_template_area_prep('${meeting}','${template}',true)`,
      ),
    ).rejects.toThrow(/Already/);
  });
  it("rejects copying by non-planners and from another organization's template", async () => {
    for (const who of [collab, viewer, resp])
      await expect(
        actor(
          who,
          `select public.copy_template_area_prep('${meeting2}','${template}',true)`,
        ),
      ).rejects.toThrow(/Forbidden/);
    await expect(
      actor(
        admin,
        `select public.copy_template_area_prep('${meeting2}','${foreignTemplate}',true)`,
      ),
    ).rejects.toThrow(/Invalid|Forbidden/);
  });
});

describe("overview for Producción (state apart from coverage)", () => {
  it("returns every area state to Admin and Producción only", async () => {
    await actor(
      admin,
      `select public.set_area_state('${meeting}','${media}','ready')`,
    );
    for (const who of [prod, admin]) {
      const { rows } = await actor(
        who,
        `select public.area_overview('${meeting}') as r`,
      );
      const areas = rows[0].r as { teamId: string; state: string }[];
      expect(areas.find((a) => a.teamId === media)?.state).toBe("ready");
      expect(areas.find((a) => a.teamId === sound)?.state).toBe("pending");
      expect(areas.some((a) => a.teamId === foreignTeam)).toBe(false);
    }
    for (const who of [collab, resp, viewer, outsider, foreignAdmin])
      await expect(
        actor(who, `select public.area_overview('${meeting}')`),
      ).rejects.toThrow(/Forbidden/);
  });
});
