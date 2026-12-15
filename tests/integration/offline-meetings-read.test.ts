// What the offline copy can read, per access. The queries below are the ones
// `loadOfflineMeetings` (src/lib/offline/meetings.ts) sends through the user's
// own RLS-bound client, written as SQL because this suite runs the migrations in
// PGlite: change one and the other together. The ids come from `meeting_list`,
// as in the snapshot route. Fictitious data.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

let w: World;
const M = id(1000), // published, with a newer draft revision
  R = id(1001), // its published revision
  RD = id(1002), // its newer draft revision
  D = id(1010), // never published
  RDN = id(1011),
  E = id(1020), // rehearsal owned by Multimedia, published
  RE = id(1021),
  F = id(1030), // another organization's meeting, published
  RF = id(1031);

beforeAll(async () => {
  w = await World.create(1);
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [
    { team: t.multimedia, level: "responsible" },
  ]);
  await w.db.exec(`
insert into public.songs(id,org_id,title) values('${id(1050)}','${org}','Canción');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${M}','${org}','Publicada','2031-03-02','10:00'),('${D}','${org}','Solo borrador','2031-03-09','10:00');
insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values('${E}','${org}','Ensayo de Multimedia','2031-03-04','19:00','${t.multimedia}');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${F}','${otherOrg}','De otra organización','2031-03-02','10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
('${R}','${org}','${M}',1,'${id(U.admin)}',now(),'Publicada','2031-03-02','10:00'),
('${RD}','${org}','${M}',2,'${id(U.admin)}',now(),'Publicada','2031-03-02','10:00'),
('${RDN}','${org}','${D}',1,'${id(U.admin)}',now(),'Solo borrador','2031-03-09','10:00'),
('${RE}','${org}','${E}',1,'${id(U.admin)}',now(),'Ensayo de Multimedia','2031-03-04','19:00'),
('${RF}','${otherOrg}','${F}',1,'${id(U.foreignAdmin)}',now(),'De otra organización','2031-03-02','10:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key,team_id) values
('${id(1060)}','${org}','${R}',0,'Bloque Música',60,'${id(1070)}','${t.music}'),
('${id(1061)}','${org}','${R}',1,'Bloque Multimedia',60,'${id(1071)}','${t.multimedia}'),
('${id(1062)}','${org}','${R}',2,'Bloque sin equipo',60,'${id(1072)}',null),
('${id(1063)}','${org}','${RD}',0,'Bloque nuevo del borrador',60,'${id(1073)}','${t.music}'),
('${id(1064)}','${org}','${RDN}',0,'Bloque de reunión sin publicar',60,'${id(1074)}','${t.music}'),
('${id(1065)}','${org}','${RE}',0,'Bloque del ensayo',60,'${id(1075)}','${t.multimedia}'),
('${id(1066)}','${otherOrg}','${RF}',0,'Bloque de otra organización',60,'${id(1076)}',null);
insert into public.block_songs(org_id,block_id,song_id) values ('${org}','${id(1060)}','${id(1050)}'),('${org}','${id(1061)}','${id(1050)}');
update public.meeting_revisions set published_at=now() where id in ('${R}','${RE}','${RF}');
update public.meetings set published_revision_id='${R}',draft_revision_id='${RD}',status='published' where id='${M}';
update public.meetings set draft_revision_id='${RDN}' where id='${D}';
update public.meetings set published_revision_id='${RE}',status='published' where id='${E}';
update public.meetings set published_revision_id='${RF}',status='published' where id='${F}';`);
});
afterAll(async () => await w.db.close());

const list = (ids: string[]) => ids.map((v) => `'${v}'`).join(",");
/** The meetings a person's list shows, as the snapshot route reads them. */
const listed = async (n: number, orgId = org) =>
  (
    await w.as<{ id: string }>(
      n,
      `select id from public.meeting_list where org_id='${orgId}'`,
    )
  ).rows.map((r) => r.id);

/** The three reads of `loadOfflineMeetings`, for `ids`, in `orgId`. */
async function load(n: number, ids: string[], orgId = org) {
  const meetings = (
    await w.as<{ id: string; published_revision_id: string | null }>(
      n,
      `select id,published_revision_id from public.meetings where org_id='${orgId}' and id in (${list(ids)})`,
    )
  ).rows;
  const published = meetings.flatMap((m) =>
    m.published_revision_id ? [m.published_revision_id] : [],
  );
  if (!published.length) return { meetings, revisions: [], blocks: [] };
  const revisions = (
    await w.as<{ id: string }>(
      n,
      `select id from public.meeting_revisions where org_id='${orgId}' and id in (${list(published)})`,
    )
  ).rows.map((r) => r.id);
  // meeting_blocks with its block_songs and songs; an unreadable song leaves
  // the block without it, as the embedded select does.
  const blocks = (
    await w.as<{ name: string; song: string | null }>(
      n,
      `select b.name, s.title as song from public.meeting_blocks b
         left join public.block_songs bs on bs.block_id=b.id
         left join public.songs s on s.id=bs.song_id
        where b.org_id='${orgId}' and b.revision_id in (${list(published)}) order by b.sort_order`,
    )
  ).rows;
  return { meetings, revisions, blocks };
}
const names = (r: { blocks: { name: string }[] }) =>
  r.blocks.map((b) => b.name);

describe("qué lee la copia sin conexión, por acceso", () => {
  it("quien gestiona el plan recibe solo la revisión publicada, aunque haya una revisión de borrador más nueva", async () => {
    const ids = await listed(U.admin);
    expect(ids).toContain(M);
    const out = await load(U.admin, ids);
    expect(out.revisions).toContain(R);
    expect(out.revisions).not.toContain(RD);
    expect(names(out)).toContain("Bloque Música");
    expect(names(out)).not.toContain("Bloque nuevo del borrador");
  });

  it("la revisión de borrador existe y la ve quien gestiona el plan: lo que la deja afuera es pedir la publicada", async () => {
    const read = async (n: number) =>
      (
        await w.as<{ v: string }>(
          n,
          `select name v from public.meeting_blocks where revision_id='${RD}'`,
        )
      ).rows.map((r) => r.v);
    expect(await read(U.admin)).toEqual(["Bloque nuevo del borrador"]);
    expect(await read(U.musicResp)).toEqual([]);
  });

  it("una reunión sin revisión publicada queda afuera: no tiene qué copiar", async () => {
    const out = await load(U.admin, [D]);
    expect(out.meetings.map((m) => m.published_revision_id)).toEqual([null]);
    expect(out.revisions).toEqual([]);
    expect(out.blocks).toEqual([]);
  });

  it("Música lee los tres bloques publicados y la canción solo en el de su equipo", async () => {
    const out = await load(U.musicResp, await listed(U.musicResp));
    expect(out.revisions).toEqual([R]);
    expect(names(out)).toEqual([
      "Bloque Música",
      "Bloque Multimedia",
      "Bloque sin equipo",
    ]);
    expect(Object.fromEntries(out.blocks.map((b) => [b.name, b.song]))).toEqual(
      {
        "Bloque Música": "Canción",
        "Bloque Multimedia": null,
        "Bloque sin equipo": null,
      },
    );
  });

  it("un Integrante recibe los bloques sin canciones", async () => {
    const out = await load(U.musicCollab, await listed(U.musicCollab));
    expect(names(out)).toEqual([
      "Bloque Música",
      "Bloque Multimedia",
      "Bloque sin equipo",
    ]);
    expect(out.blocks.every((b) => b.song === null)).toBe(true);
  });

  it("el ensayo de un equipo lo recibe ese equipo y no otro", async () => {
    expect(await listed(U.soundResp)).toContain(E);
    expect(await listed(U.musicResp)).not.toContain(E);
    // Pedido a mano, tampoco: la política de las tablas lo corta.
    const out = await load(U.musicResp, [M, E]);
    expect(out.meetings.map((m) => m.id)).toEqual([M]);
    expect(names(out)).not.toContain("Bloque del ensayo");
  });

  it("una cuenta sin equipo no recibe nada", async () => {
    expect(await listed(U.plain)).toEqual([]);
    const out = await load(U.plain, [M, E]);
    expect(out).toEqual({ meetings: [], revisions: [], blocks: [] });
  });

  it("alguien de otra organización no recibe nada de la nuestra, ni pidiendo sus ids con nuestra organización", async () => {
    expect(await listed(U.foreignAdmin)).not.toContain(M);
    for (const orgId of [org, otherOrg]) {
      const out = await load(U.foreignAdmin, [M, E, D], orgId);
      expect(out).toEqual({ meetings: [], revisions: [], blocks: [] });
    }
  });

  it("nadie de nuestra organización recibe lo de otra, ni pidiendo su id", async () => {
    for (const n of [U.admin, U.musicResp]) {
      expect(await listed(n)).not.toContain(F);
      expect(await load(n, [F])).toEqual({
        meetings: [],
        revisions: [],
        blocks: [],
      });
    }
  });

  it("sin sesión no se lee ninguna de las tablas", async () => {
    for (const table of ["meetings", "meeting_revisions", "meeting_blocks"])
      await expect(
        w.as(null, `select id from public.${table}`),
      ).rejects.toThrow(/permission denied/);
  });
});
