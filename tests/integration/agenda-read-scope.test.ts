// Review of 10/12/2026 (row 8 of the roles table): what Música and Multimedia read
// of the agenda. Direct table reads only; the RPCs (repertoire, live) are tested elsewhere.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

let w: World;
const M = id(960),
  R = id(961),
  D = id(970),
  DR = id(971);
const BM = id(962),
  BX = id(963),
  BN = id(964),
  BD = id(972);
beforeAll(async () => {
  w = await World.create(1);
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [
    { team: t.multimedia, level: "responsible" },
  ]);
  await w.save(U.soundCollab, null, [
    { team: t.multimedia, level: "collaborator" },
  ]);
  await w.db.exec(`
insert into public.songs(id,org_id,title) values('${id(953)}','${org}','Canción');
insert into public.meetings(id,org_id,title,date,start_local_time) values('${M}','${org}','Publicada','2031-03-02','10:00'),('${D}','${org}','Borrador','2031-03-09','10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${R}','${org}','${M}',1,'${id(1)}',now(),'Publicada','2031-03-02','10:00'),('${DR}','${org}','${D}',1,'${id(1)}',now(),'Borrador','2031-03-09','10:00');
insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key,team_id) values
('${BM}','${org}','${R}',0,'Bloque Música',60,'${id(980)}','${t.music}'),
('${BX}','${org}','${R}',1,'Bloque Multimedia',60,'${id(981)}','${t.multimedia}'),
('${BN}','${org}','${R}',2,'Bloque sin equipo',60,'${id(982)}',null),
('${BD}','${org}','${DR}',0,'Bloque del borrador',60,'${id(983)}','${t.music}');
insert into public.block_details(org_id,block_id,notes) values ('${org}','${BM}','nota música'),('${org}','${BX}','nota multimedia'),('${org}','${BN}','nota sin equipo'),('${org}','${BD}','nota borrador');
insert into public.block_songs(org_id,block_id,song_id) values ('${org}','${BM}','${id(953)}'),('${org}','${BX}','${id(953)}');
update public.meeting_revisions set published_at=now() where id='${R}';
update public.meetings set published_revision_id='${R}',status='published' where id='${M}';`);
});
afterAll(async () => await w.db.close());

const read = async (n: number, sql: string) =>
  (await w.as<{ v: string }>(n, sql)).rows.map((r) => r.v);
const meetings = (n: number) =>
  read(
    n,
    `select title v from public.meetings where org_id='${org}' order by 1`,
  );
const blocks = (n: number) =>
  read(n, `select name v from public.meeting_blocks order by 1`);
const notes = (n: number) =>
  read(n, `select notes v from public.block_details order by 1`);
const songs = (n: number) =>
  read(
    n,
    `select b.name v from public.block_songs s join public.meeting_blocks b on b.id=s.block_id order by 1`,
  );

describe("qué lee Música y Multimedia de la agenda", () => {
  it("los cuatro ven la reunión publicada y todos sus bloques, nunca el borrador", async () => {
    for (const u of [U.musicResp, U.musicCollab, U.soundResp, U.soundCollab]) {
      expect(await meetings(u)).toEqual(["Publicada"]);
      expect(await blocks(u)).toEqual([
        "Bloque Multimedia",
        "Bloque Música",
        "Bloque sin equipo",
      ]);
    }
  });
  it("el Responsable lee notas y canciones solo de los bloques de su equipo", async () => {
    expect(await notes(U.musicResp)).toEqual(["nota música"]);
    expect(await songs(U.musicResp)).toEqual(["Bloque Música"]);
    expect(await notes(U.soundResp)).toEqual(["nota multimedia"]);
    expect(await songs(U.soundResp)).toEqual(["Bloque Multimedia"]);
  });
  it("el Integrante no lee notas ni canciones de los bloques por tabla", async () => {
    for (const u of [U.musicCollab, U.soundCollab]) {
      expect(await notes(u)).toEqual([]);
      expect(await songs(u)).toEqual([]);
    }
  });
  it("una cuenta sin equipo no ve reuniones ni bloques", async () => {
    expect(await meetings(U.plain)).toEqual([]);
    expect(await blocks(U.plain)).toEqual([]);
  });
  it("el Integrante sí lee las notas de su equipo, versión publicada, por get_team_block_notes (decisión 28/11/2026)", async () => {
    const t = w.teams;
    const notesOf = async (u: number, team: string) =>
      JSON.stringify(
        (
          await w.as<{ r: unknown }>(
            u,
            `select public.get_team_block_notes('${M}','${team}') r`,
          )
        ).rows[0].r,
      );
    for (const u of [U.musicResp, U.musicCollab]) {
      const out = await notesOf(u, t.music);
      expect(out).toContain("nota música");
      expect(out).not.toContain("nota multimedia");
    }
    for (const u of [U.soundResp, U.soundCollab]) {
      const out = await notesOf(u, t.multimedia);
      expect(out).toContain("nota multimedia");
      expect(out).not.toContain("nota música");
    }
    await expect(notesOf(U.musicCollab, t.multimedia)).rejects.toThrow(
      /Forbidden/,
    );
    await expect(notesOf(U.soundCollab, t.music)).rejects.toThrow(/Forbidden/);
  });
  it("la nota de un bloque sin equipo no la leen por ahí ni Música ni Multimedia", async () => {
    const t = w.teams;
    for (const [u, team] of [
      [U.musicResp, t.music],
      [U.soundResp, t.multimedia],
    ] as const) {
      const out = JSON.stringify(
        (
          await w.as<{ r: unknown }>(
            u,
            `select public.get_team_block_notes('${M}','${team}') r`,
          )
        ).rows[0].r,
      );
      expect(out).not.toContain("nota sin equipo");
    }
  });
});
