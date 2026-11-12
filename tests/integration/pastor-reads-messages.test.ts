import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Cierre V2, D1 (decidido por el propietario): un Pastor sin otros accesos lee
// los mensajes de la agenda PUBLICADA (título y línea del predicador). No
// obtiene facultades: no escribe, no ve borradores y el resto sigue cerrado.
let w: World;
const pub = id(951); // mensaje en un bloque publicado
const draft = id(952); // mensaje solo en un borrador
const song = id(953);
const count = async (user: number | null, table: string) =>
  (
    await w.as<{ c: number }>(
      user,
      `select count(*)::int c from public.${table}`,
    )
  ).rows[0].c;
const ids = async (user: number, table: string, col: string) =>
  (
    await w.as<{ i: string }>(user, `select ${col} i from public.${table}`)
  ).rows.map((r) => r.i);

beforeAll(async () => {
  w = await World.create(1);
  await w.save(U.pastor, "consulta", []);
  await w.db.exec(
    `insert into public.messages(id,org_id,title) values('${pub}','${org}','Publicado'),('${draft}','${org}','Borrador');
     insert into public.songs(id,org_id,title) values('${song}','${org}','Canción');
     insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(960)}','${org}','R','2031-03-02','10:00');
     insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(961)}','${org}','${id(960)}',1,'${id(1)}',now(),'R','2031-03-02','10:00'),('${id(962)}','${org}','${id(960)}',2,'${id(1)}',now(),'R','2031-03-02','10:00');
     insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key,team_id) values('${id(963)}','${org}','${id(961)}',0,'B1',60,'${id(970)}','${w.teams.sound}'),('${id(964)}','${org}','${id(962)}',0,'B2',60,'${id(971)}',null);
     insert into public.block_messages(org_id,block_id,message_id) values('${org}','${id(963)}','${pub}'),('${org}','${id(964)}','${draft}');
     update public.meeting_revisions set published_at=now() where id='${id(961)}';
     update public.meetings set published_revision_id='${id(961)}',status='published' where id='${id(960)}';
     insert into public.people(id,org_id,first_name,last_name) values('${id(980)}','${org}','Ana','Pérez')`,
  );
  await w.as(
    U.admin,
    `select public.set_message_preacher('${pub}','${id(980)}',false)`,
  );
});
afterAll(async () => await w.db.close());

describe("Pastor lee mensajes de la agenda publicada", () => {
  it("ve el mensaje publicado y su vínculo, no el del borrador", async () => {
    expect(await ids(U.pastor, "messages", "id")).toEqual([pub]);
    expect(await ids(U.pastor, "block_messages", "message_id")).toEqual([pub]);
  });
  it("no lee mensajes de un programa paralelo (hija)", async () => {
    await w.db.exec(
      `insert into public.messages(id,org_id,title) values('${id(954)}','${org}','De la hija');
       insert into public.meetings(id,org_id,title,date,start_local_time,parent_meeting_id) values('${id(965)}','${org}','Hija','2031-03-02','10:00','${id(960)}');
       insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(966)}','${org}','${id(965)}',1,'${id(1)}',now(),'Hija','2031-03-02','10:00');
       insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${id(967)}','${org}','${id(966)}',0,'BH',60,'${id(972)}');
       insert into public.block_messages(org_id,block_id,message_id) values('${org}','${id(967)}','${id(954)}');
       update public.meeting_revisions set published_at=now() where id='${id(966)}';
       update public.meetings set published_revision_id='${id(966)}',status='published' where id='${id(965)}'`,
    );
    expect(await ids(U.pastor, "messages", "id")).toEqual([pub]);
  });
  it("no lee mensajes de un ensayo de equipo", async () => {
    await w.db.exec(
      `insert into public.messages(id,org_id,title) values('${id(955)}','${org}','Del ensayo');
       insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values('${id(975)}','${org}','Ensayo','2031-03-03','10:00','${w.teams.sound}');
       insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(976)}','${org}','${id(975)}',1,'${id(1)}',now(),'Ensayo','2031-03-03','10:00');
       insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${id(977)}','${org}','${id(976)}',0,'BE',60,'${id(978)}');
       insert into public.block_messages(org_id,block_id,message_id) values('${org}','${id(977)}','${id(955)}');
       update public.meeting_revisions set published_at=now() where id='${id(976)}';
       update public.meetings set published_revision_id='${id(976)}',status='published' where id='${id(975)}'`,
    );
    expect(await ids(U.pastor, "messages", "id")).toEqual([pub]);
    expect(await ids(U.pastor, "block_messages", "message_id")).toEqual([pub]);
  });
  it("no amplía nada más: canciones cerradas, sin facultad y sin escritura", async () => {
    expect(await count(U.pastor, "songs")).toBe(0);
    expect(await w.can(U.pastor, "read_content")).toBe(false);
    await expect(
      w.as(
        U.pastor,
        `insert into public.messages(org_id,title) values('${org}','x')`,
      ),
    ).rejects.toThrow();
    await expect(
      w.as(U.pastor, `select 1 from public.message_preachers`),
    ).rejects.toThrow();
  });
  it("quien no es Pastor ni lee contenido sigue sin ver mensajes; anon falla", async () => {
    expect(await count(U.plain, "messages")).toBe(0);
    expect(await count(U.plain, "block_messages")).toBe(0);
    await expect(count(null, "messages")).rejects.toThrow();
  });
  it("sin membresía aprobada deja de ser Pastor", async () => {
    await w.db.exec(
      `update public.memberships set status='suspended' where user_id='${id(U.pastor)}'`,
    );
    expect(await count(U.pastor, "messages")).toBe(0);
    await w.db.exec(
      `update public.memberships set status='approved' where user_id='${id(U.pastor)}'`,
    );
  });
  it("conserva la lectura por bloque de quien lee contenido solo en su equipo", async () => {
    // El bloque publicado es del equipo de Sonido.
    await w.save(U.soundResp, null, [
      { team: w.teams.sound, level: "responsible" },
    ]);
    expect(await ids(U.soundResp, "messages", "id")).toContain(pub);
  });
  it("la línea del predicador llega al Pastor", async () => {
    const r = (
      await w.as<{ r: { messageId: string; name: string | null }[] }>(
        U.pastor,
        `select public.message_preachers('${org}') as r`,
      )
    ).rows[0].r;
    expect(r.find((x) => x.messageId === pub)?.name).toContain("Ana");
    expect(r.find((x) => x.messageId === draft)).toBeUndefined();
  });
});
