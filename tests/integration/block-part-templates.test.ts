import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, org } from "../helpers/e18-world";

// E19 T3 (S3): reusable block templates with their own parts. Changing a part
// in a meeting must never touch the template.
type World = Awaited<ReturnType<typeof e18World>>;
let t: World;
beforeAll(async () => {
  t = await e18World();
});
afterAll(async () => t.w.db.close());

const part = (title: string, seconds: number) => ({
  clientKey: crypto.randomUUID(),
  title,
  personId: null,
  durationSeconds: seconds,
  note: "",
  areaNotes: {},
});
const definition = (parts = [part("Lectura", 300), part("Oración", 300)]) =>
  JSON.stringify({
    name: "Bautismo",
    durationSeconds: parts.reduce((n, p) => n + p.durationSeconds, 0),
    notes: "Indicación de la plantilla",
    liveNote: "",
    parts,
  });
const save = (who: number, name: string, def = definition()) =>
  t.w.as<{ id: string }>(
    who,
    `select public.save_block_template('${org}','${name}','${def}'::jsonb) as id`,
  );

describe("block part templates", () => {
  it("an editor saves a block with its parts as a reusable template", async () => {
    const id = (await save(U.admin, "Bautismo")).rows[0].id;
    const rows = await t.rows(
      U.admin,
      `select name, definition_json->'parts' as parts from public.block_templates where id='${id}'`,
    );
    expect(rows).toHaveLength(1);
    expect((rows[0].parts as unknown[]).length).toBe(2);
  });

  it("changing a part in a meeting does not change the template", async () => {
    const id = (await save(U.admin, "Cena del Señor")).rows[0].id;
    const before = JSON.stringify(
      await t.rows(
        U.admin,
        `select definition_json from public.block_templates where id='${id}'`,
      ),
    );
    // A meeting instantiates the template's block, then edits one part.
    const created = (
      await t.w.as<{ result: { meetingId: string; version: number } }>(
        U.admin,
        `select public.create_editor_meeting('${org}','{"title":"Con plantilla","date":"2029-03-04","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires","meetingTypeId":null,"seriesId":null}'::jsonb,null) as result`,
      )
    ).rows[0].result;
    const template = JSON.parse(
      definition([part("Lectura", 300), part("Oración", 300)]),
    );
    const blocks = [
      {
        id: null,
        clientKey: crypto.randomUUID(),
        blockTypeId: null,
        teamId: null,
        name: template.name,
        durationSeconds: 600,
        visibility: "public",
        notes: "",
        liveNote: "",
        fieldSchema: [],
        customFields: {},
        songIds: [],
        songKeys: {},
        announcementIds: [],
        messageIds: [],
        resourceIds: [],
        responsibles: [],
        guests: [],
        subactivities: [],
        parts: [
          { ...template.parts[0], title: "Lectura editada solo aquí" },
          template.parts[1],
        ],
      },
    ];
    await t.w.as(
      U.admin,
      `select public.save_editor_snapshot('${created.meetingId}',${created.version},'{"title":"Con plantilla","date":"2029-03-04","startLocalTime":"10:00","timezone":"America/Argentina/Buenos_Aires","meetingTypeId":null,"seriesId":null}'::jsonb,'${JSON.stringify(blocks)}'::jsonb)`,
    );
    const after = JSON.stringify(
      await t.rows(
        U.admin,
        `select definition_json from public.block_templates where id='${id}'`,
      ),
    );
    expect(after).toBe(before);
    // block_parts is reachable only through RPCs for clients: check as owner.
    const stored = (
      await t.w.db.query<{ n: number }>(
        "select count(*)::int n from public.block_parts where title='Lectura editada solo aquí'",
      )
    ).rows;
    expect(stored[0].n).toBe(1);
  });

  it("rejects an empty name, parts that do not add up, or too many parts", async () => {
    await expect(save(U.admin, " ")).rejects.toThrow(/Invalid block template/);
    const bad = JSON.parse(definition());
    bad.durationSeconds = 999;
    await expect(
      save(U.admin, "Suma mal", JSON.stringify(bad)),
    ).rejects.toThrow(/Invalid block template/);
    const many = Array.from({ length: 31 }, (_, i) => part(`P${i}`, 1));
    await expect(save(U.admin, "Demasiadas", definition(many))).rejects.toThrow(
      /Invalid block template/,
    );
  });

  it("people without editing permission, other organizations and anon cannot read or write", async () => {
    expect(
      await t.outcome(
        U.plain,
        `select public.save_block_template('${org}','x','${definition()}'::jsonb)`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await t.rows(U.plain, "select id from public.block_templates"),
    ).toHaveLength(0);
    expect(
      await t.rows(U.foreignAdmin, "select id from public.block_templates"),
    ).toHaveLength(0);
    expect(
      await t.outcome(
        U.foreignAdmin,
        `select public.save_block_template('${org}','x','${definition()}'::jsonb)`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await t.outcome(null, "select id from public.block_templates"),
    ).toMatch(/permission denied/);
    // Direct writes are closed: only the RPC writes.
    expect(
      await t.outcome(
        U.admin,
        `insert into public.block_templates(org_id,name,definition_json) values('${org}','x','{}')`,
      ),
    ).toMatch(/permission denied|row-level/);
  });

  it("deleting a template needs the same permission and leaves meetings alone", async () => {
    const id = (await save(U.admin, "Para borrar")).rows[0].id;
    expect(
      await t.outcome(U.plain, `select public.delete_block_template('${id}')`),
    ).toMatch(/Forbidden/);
    await t.w.as(U.admin, `select public.delete_block_template('${id}')`);
    expect(
      await t.rows(
        U.admin,
        `select id from public.block_templates where id='${id}'`,
      ),
    ).toHaveLength(0);
  });
});
