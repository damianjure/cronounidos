import { PRODUCTION_CLEANUP } from "../helpers/legacy-production";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

// U4: one general indication (Producción, kept in meeting_blocks.live_note and
// mirrored with its author) plus one per area per block, 140 characters max.
let db: PGlite;
const id = (n: number) =>
  `92000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  otherOrg = id(101),
  media = id(200),
  sound = id(201),
  meeting = id(400),
  legacyMeeting = id(401),
  freshMeeting = id(402),
  rev = id(600),
  legacyRev = id(601),
  freshRev = id(602),
  keyA = id(700),
  keyB = id(701),
  legacyKey = id(702),
  legacyKeyEmpty = id(703),
  freshKey = id(704),
  template = id(500),
  pCollab = id(300);
const admin = 1,
  resp = 2,
  collab = 3,
  collabNoTask = 4,
  prod = 5,
  foreignAdmin = 6,
  soundResp = 7,
  outsider = 8;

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
const saveInd = (key: string, team: string | null, body: string) =>
  `select public.save_block_indication('${meeting}','${key}',${team ? `'${team}'` : "null"},'${body}')`;
const list = async (who: number | null) =>
  (await actor(who, `select public.list_block_indications('${meeting}') as r`))
    .rows[0].r as {
    blockKey: string;
    teamId: string | null;
    body: string;
    updatedByName: string | null;
  }[];
const rows = async () =>
  (
    await db.query<{
      block_key: string;
      team_id: string | null;
      body: string;
      updated_by: string | null;
    }>(
      `select block_key, team_id, body, updated_by from public.block_indications where meeting_id='${meeting}' order by body`,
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
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Demo','ind-demo'),('${otherOrg}','Otra','ind-otra');
 insert into auth.users(id) values ${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `('${id(n)}')`).join(",")};
 update public.profiles set approved_at=now();
 insert into public.memberships(org_id,user_id,status) values
  ${[1, 2, 3, 4, 5, 7, 8].map((n) => `('${org}','${id(n)}','approved')`).join(",")},('${otherOrg}','${id(foreignAdmin)}','approved');
 insert into public.teams(id,org_id,name) values('${media}','${org}','Multimedia'),('${sound}','${org}','Sonido');
 insert into public.people(id,org_id,first_name,last_name) values('${pCollab}','${org}','Sofía','Demo');
 update public.profiles set display_name='Admin Demo' where user_id='${id(admin)}';
 insert into public.permission_grants(org_id,subject_user_id,permission,team_id) values
  ('${org}','${id(admin)}','administer',null),('${otherOrg}','${id(foreignAdmin)}','administer',null);
 insert into public.meetings(id,org_id,title,date,start_local_time) values
  ('${meeting}','${org}','Domingo','2026-11-01','10:00'),('${legacyMeeting}','${org}','Antigua','2026-10-25','10:00'),('${freshMeeting}','${org}','Nueva','2026-11-08','10:00');
 insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start) values
  ('${rev}','${org}','${meeting}',1,'${id(admin)}',now()),('${legacyRev}','${org}','${legacyMeeting}',1,'${id(admin)}',now()),('${freshRev}','${org}','${freshMeeting}',1,'${id(admin)}',now());
 update public.meetings set draft_revision_id='${rev}' where id='${meeting}';
 update public.meetings set draft_revision_id='${freshRev}' where id='${freshMeeting}';
 update public.meeting_revisions set published_at=now() where id='${legacyRev}';
 update public.meetings set published_revision_id='${legacyRev}', status='published' where id='${legacyMeeting}';
 insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key) values
  ('${org}','${rev}',0,'Bienvenida',300,'${keyA}'),('${org}','${rev}',1,'Canciones',600,'${keyB}');`);
  await actor(admin, save(resp, null, [{ team: media, level: "responsible" }]));
  await actor(
    admin,
    save(
      collab,
      null,
      [{ team: media, level: "collaborator" }],
      `'${pCollab}'`,
    ),
  );
  await actor(
    admin,
    save(collabNoTask, null, [{ team: media, level: "collaborator" }]),
  );
  await actor(admin, save(prod, "production"));
  await actor(
    admin,
    save(soundResp, null, [{ team: sound, level: "responsible" }]),
  );
  // A27: only collab has a task in this meeting.
  await actor(
    resp,
    `select public.save_area_task('${meeting}','${media}',null,'Letras',null,true,'["${pCollab}"]'::jsonb,'${pCollab}')`,
  );
});
afterAll(async () => await db.close());

describe("legacy live_note data is preserved", () => {
  it("backfills the general indication from existing notes without touching them", async () => {
    await db.exec(`alter table public.meeting_blocks disable trigger user;
      insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key,live_note) values
       ('${org}','${legacyRev}',0,'Predicación',1800,'${legacyKey}','Subir luz del púlpito'),
       ('${org}','${legacyRev}',1,'Cierre',300,'${legacyKeyEmpty}',null);
      alter table public.meeting_blocks enable trigger user;`);
    await db.exec(`select private.backfill_general_indications()`);
    await db.exec(`select private.backfill_general_indications()`); // idempotent
    const r = await db.query<{
      body: string;
      updated_by: string | null;
      team_id: string | null;
    }>(
      `select body, updated_by, team_id from public.block_indications where meeting_id='${legacyMeeting}'`,
    );
    expect(r.rows).toEqual([
      { body: "Subir luz del púlpito", updated_by: null, team_id: null },
    ]);
    const src = await db.query<{ live_note: string | null }>(
      `select live_note from public.meeting_blocks where client_key='${legacyKey}'`,
    );
    expect(src.rows[0].live_note).toBe("Subir luz del púlpito");
  });
});

describe("general indication keeps its author", () => {
  it("records who saved live_note and keeps the author when the text is unchanged", async () => {
    await actor(
      admin,
      `update public.meeting_blocks set live_note='Cortar música al orar' where client_key='${keyA}' and revision_id='${rev}'`,
    ).catch(async () => {
      // blocks are not directly writable by API roles: write as the editor RPC would
      await db.exec(`select set_config('request.jwt.claim.sub','${id(admin)}',false);
        update public.meeting_blocks set live_note='Cortar música al orar' where client_key='${keyA}' and revision_id='${rev}'`);
    });
    expect(await rows()).toEqual([
      expect.objectContaining({
        block_key: keyA,
        team_id: null,
        body: "Cortar música al orar",
        updated_by: id(admin),
      }),
    ]);
    await db.exec(`select set_config('request.jwt.claim.sub','${id(prod)}',false);
      update public.meeting_blocks set live_note='Cortar música al orar' where client_key='${keyA}' and revision_id='${rev}'`);
    expect((await rows())[0].updated_by).toBe(id(admin));
    await db.exec(
      `update public.meeting_blocks set live_note='Cortar música y luz' where client_key='${keyA}' and revision_id='${rev}'`,
    );
    expect((await rows())[0]).toMatchObject({
      body: "Cortar música y luz",
      updated_by: id(prod),
    });
    await db.exec(
      `update public.meeting_blocks set live_note=null where client_key='${keyA}' and revision_id='${rev}'`,
    );
    expect(await rows()).toEqual([]);
    await db.exec(
      `update public.meeting_blocks set live_note='Cortar música y luz' where client_key='${keyA}' and revision_id='${rev}'`,
    );
  });
});

describe("area indications (writes)", () => {
  it("lets the area Responsable and Admin write their area's indication", async () => {
    await actor(resp, saveInd(keyA, media, "Mostrar letra 1"));
    await actor(admin, saveInd(keyB, media, "Fondo azul"));
    const r = (await rows()).filter((x) => x.team_id === media);
    expect(r.map((x) => [x.block_key, x.body, x.updated_by])).toEqual([
      [keyB, "Fondo azul", id(admin)],
      [keyA, "Mostrar letra 1", id(resp)],
    ]);
    // upsert: one per area per block
    await actor(resp, saveInd(keyA, media, "Mostrar letra 2"));
    expect(
      (await rows()).filter((x) => x.block_key === keyA && x.team_id === media),
    ).toHaveLength(1);
  });
  it("enforces 140 characters and deletes on empty", async () => {
    await actor(resp, saveInd(keyA, media, "x".repeat(140)));
    await expect(
      actor(resp, saveInd(keyA, media, "x".repeat(141))),
    ).rejects.toThrow(/Invalid/);
    await actor(resp, saveInd(keyA, media, "   "));
    expect(
      (await rows()).filter((x) => x.block_key === keyA && x.team_id === media),
    ).toHaveLength(0);
    await actor(resp, saveInd(keyA, media, "Mostrar letra 2"));
  });
  it("rejects Colabora, Producción, other areas, outsiders, other orgs and anon", async () => {
    for (const who of [
      collab,
      collabNoTask,
      prod,
      soundResp,
      outsider,
      foreignAdmin,
    ])
      await expect(actor(who, saveInd(keyA, media, "No"))).rejects.toThrow(
        /Forbidden/,
      );
    await expect(actor(null, saveInd(keyA, media, "No"))).rejects.toThrow();
  });
  it("rejects the general scope (edited through the editor), unknown blocks and bad teams", async () => {
    await expect(actor(admin, saveInd(keyA, null, "General"))).rejects.toThrow(
      /Invalid/,
    );
    await expect(
      actor(resp, saveInd(id(999), media, "Fantasma")),
    ).rejects.toThrow(/Invalid/);
  });
  it("blocks direct writes for every API role", async () => {
    for (const who of [admin, resp, collab, null])
      await expect(
        actor(
          who,
          `insert into public.block_indications(org_id,meeting_id,block_key,team_id,body) values('${org}','${meeting}','${keyA}','${media}','x')`,
        ),
      ).rejects.toThrow();
  });
});

describe("who sees what (D04)", () => {
  it("gives Admin and Producción every indication", async () => {
    await actor(soundResp, saveInd(keyA, sound, "Subir bajo")).catch(
      () => undefined,
    );
    await actor(admin, saveInd(keyA, sound, "Subir bajo"));
    for (const who of [admin, prod]) {
      const r = await list(who);
      expect(r.map((x) => x.body).sort()).toEqual(
        [
          "Cortar música y luz",
          "Fondo azul",
          "Mostrar letra 2",
          "Subir bajo",
        ].sort(),
      );
    }
  });
  it("gives an area the general indication plus its own, never another area's", async () => {
    for (const who of [resp, collab]) {
      const r = await list(who);
      expect(r.map((x) => x.body).sort()).toEqual(
        ["Cortar música y luz", "Fondo azul", "Mostrar letra 2"].sort(),
      );
      const sel = await actor(
        who,
        `select body from public.block_indications where meeting_id='${meeting}'`,
      );
      expect(sel.rows).toHaveLength(r.length);
    }
    const s = await list(soundResp);
    expect(s.map((x) => x.body).sort()).toEqual(
      ["Cortar música y luz", "Subir bajo"].sort(),
    );
  });
  it("includes who edited it", async () => {
    const r = await list(resp);
    expect(r.find((x) => x.body === "Fondo azul")?.updatedByName).toBe(
      "Admin Demo",
    );
  });
  it("shows nothing to an area member without a task here, outsiders, other orgs or anon", async () => {
    await expect(list(foreignAdmin)).rejects.toThrow(/Forbidden/);
    for (const who of [collabNoTask, outsider, foreignAdmin]) {
      if (who !== foreignAdmin) expect(await list(who)).toEqual([]);
      expect(
        (await actor(who, `select 1 from public.block_indications`)).rows,
      ).toHaveLength(0);
    }
    await expect(
      actor(null, `select 1 from public.block_indications`),
    ).rejects.toThrow();
    await expect(
      actor(null, `select public.list_block_indications('${meeting}')`),
    ).rejects.toThrow();
  });
});

describe("template: Copiarlas / Empezar vacías", () => {
  const defn = JSON.stringify({
    blocks: [
      {
        name: "Bienvenida",
        areaIndications: {
          [media]: "Logo en pantalla",
          [sound]: "Micrófono 1",
        },
      },
    ],
  });
  it("copies area indications and keeps the general ones when asked to copy", async () => {
    await db.exec(
      `insert into public.meeting_templates(id,org_id,name,definition_json) values('${template}','${org}','Domingo','${defn}')`,
    );
    await db.exec(
      `insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key,live_note) values('${org}','${freshRev}',0,'Bienvenida',300,'${freshKey}','General de plantilla')`,
    );
    await actor(
      admin,
      `select public.copy_template_area_prep('${freshMeeting}','${template}',true)`,
    );
    const r = await db.query<{ team_id: string | null; body: string }>(
      `select team_id, body from public.block_indications where meeting_id='${freshMeeting}' order by body`,
    );
    expect(r.rows).toEqual([
      { team_id: null, body: "General de plantilla" },
      { team_id: media, body: "Logo en pantalla" },
      { team_id: sound, body: "Micrófono 1" },
    ]);
  });
  it("starts empty when asked: no area indications and the general note cleared", async () => {
    const m2 = id(403),
      r2 = id(603),
      k2 = id(705);
    await db.exec(`insert into public.meetings(id,org_id,title,date,start_local_time) values('${m2}','${org}','Otra nueva','2026-11-15','10:00');
      insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start) values('${r2}','${org}','${m2}',1,'${id(admin)}',now());
      update public.meetings set draft_revision_id='${r2}' where id='${m2}';
      insert into public.meeting_blocks(org_id,revision_id,sort_order,name,duration_seconds,client_key,live_note) values('${org}','${r2}',0,'Bienvenida',300,'${k2}','General de plantilla')`);
    await actor(
      admin,
      `select public.copy_template_area_prep('${m2}','${template}',false)`,
    );
    expect(
      (
        await db.query(
          `select 1 from public.block_indications where meeting_id='${m2}'`,
        )
      ).rows,
    ).toHaveLength(0);
    const n = await db.query<{ live_note: string | null }>(
      `select live_note from public.meeting_blocks where client_key='${k2}'`,
    );
    expect(n.rows[0].live_note).toBeNull();
  });
  it("refuses to wipe a meeting that already has edits", async () => {
    await db.exec(
      `update public.meetings set version=2 where id='${freshMeeting}'`,
    );
    await expect(
      actor(
        admin,
        `select public.copy_template_area_prep('${freshMeeting}','${template}',false)`,
      ),
    ).rejects.toThrow(/Already/);
  });
});

describe("blocks an area can annotate", () => {
  const blocks = async (who: number | null) =>
    (
      await actor(
        who,
        `select public.list_area_blocks('${meeting}','${media}') as r`,
      )
    ).rows[0].r as { blockKey: string; name: string }[];
  it("lists the meeting's blocks in order for people who see the area", async () => {
    for (const who of [resp, collab, prod, admin])
      expect((await blocks(who)).map((b) => b.name)).toEqual([
        "Bienvenida",
        "Canciones",
      ]);
  });
  it("refuses everyone else, other orgs and anon", async () => {
    for (const who of [collabNoTask, soundResp, outsider, foreignAdmin])
      await expect(blocks(who)).rejects.toThrow(/Forbidden/);
    await expect(blocks(null)).rejects.toThrow();
  });
});
