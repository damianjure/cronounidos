import { afterAll, beforeAll, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Field test (21/12/2026): the Pastor saved a new title and the programme kept
// the old activity name. The name of an activity is stored apart from the
// message, so saving also renames the activities of THIS meeting whose name was
// the automatic one (the old title, or «Mensaje: » + the old title).
let w: World;
const msg = id(951);
const meeting = id(960);
const elsewhere = id(1000);
const me = id(980);

const names = async (revision: string) =>
  (
    await w.db.query<{ name: string }>(
      `select name from public.meeting_blocks where revision_id='${revision}' order by sort_order`,
    )
  ).rows.map((r) => r.name);

beforeAll(async () => {
  w = await World.create(1);
  await w.save(U.pastor, "consulta", []);
  const block = (
    n: number,
    rev: number,
    order: number,
    name: string,
    msgId = msg,
  ) =>
    `insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${id(n)}','${org}','${id(rev)}',${order},'${name}',60,'${id(n + 100)}');
     insert into public.block_messages(org_id,block_id,message_id) values('${org}','${id(n)}','${msgId}');`;
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${me}','${org}','Ana','Pastora');
     update public.profiles set org_id='${org}',person_id='${me}' where user_id='${id(U.pastor)}';
     insert into public.messages(id,org_id,title) values('${msg}','${org}','Vieja');
     insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','R','2031-03-02','10:00'),('${elsewhere}','${org}','Otra','2031-04-02','10:00');
     insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values
       ('${id(961)}','${org}','${meeting}',1,'${id(1)}',now(),'R','2031-03-02','10:00'),
       ('${id(962)}','${org}','${meeting}',2,'${id(1)}',now(),'R','2031-03-02','10:00'),
       ('${id(1001)}','${org}','${elsewhere}',1,'${id(1)}',now(),'Otra','2031-04-02','10:00');
     ${block(963, 961, 0, "Mensaje: Vieja")}
     ${block(964, 961, 1, "Vieja")}
     ${block(965, 961, 2, "Cena de Mensaje: Vieja")}
     ${block(966, 962, 0, "Mensaje: Vieja")}
     ${block(1002, 1001, 0, "Mensaje: Vieja")}
     update public.meeting_revisions set published_at=now() where id in ('${id(961)}','${id(1001)}');
     update public.meetings set published_revision_id='${id(961)}',draft_revision_id='${id(962)}',status='published' where id='${meeting}';
     update public.meetings set published_revision_id='${id(1001)}',status='published' where id='${elsewhere}'`,
  );
  await w.as(
    U.admin,
    `select public.set_message_preacher('${msg}','${me}',false)`,
  );
});
afterAll(async () => await w.db.close());

it("the programme shows the new title after the Pastor saves", async () => {
  await w.as(
    U.pastor,
    `select public.save_my_message('${meeting}','${msg}','Nueva','')`,
  );
  // Automatic names follow the message, in the published and the draft revision.
  expect(await names(id(961))).toEqual([
    "Mensaje: Nueva",
    "Nueva",
    "Cena de Mensaje: Vieja", // typed by hand: left alone
  ]);
  expect(await names(id(962))).toEqual(["Mensaje: Nueva"]);
});

it("does not rename the activity of another meeting that reuses the message", async () => {
  // An open church meeting: the function would accept it, so only the
  // per-meeting filter keeps its activity name.
  const open = await w.db.query<{ ok: boolean }>(
    `select private.open_church_meeting('${elsewhere}') ok`,
  );
  expect(open.rows[0].ok).toBe(true);
  expect(await names(id(1001))).toEqual(["Mensaje: Vieja"]);
});

it("changing only the link leaves every activity name alone", async () => {
  await w.as(
    U.pastor,
    `select public.save_my_message('${meeting}','${msg}','Nueva','https://www.canva.com/x')`,
  );
  expect(await names(id(961))).toEqual([
    "Mensaje: Nueva",
    "Nueva",
    "Cena de Mensaje: Vieja",
  ]);
});

it("the rename flag lets through a change of the name only", async () => {
  await expect(
    w.db.exec(
      `select set_config('app.renaming_message_block','1',false);
       update public.meeting_blocks set duration_seconds=90 where id='${id(963)}'`,
    ),
  ).rejects.toThrow("Published content is immutable");
  await w.db.exec(`select set_config('app.renaming_message_block','',false)`);
});

it("somebody who does not preach the message is refused and nothing is renamed", async () => {
  await expect(
    w.as(
      U.plain,
      `select public.save_my_message('${meeting}','${msg}','Intruso','')`,
    ),
  ).rejects.toMatchObject({ code: "42501" });
  expect(await names(id(961))).toEqual([
    "Mensaje: Nueva",
    "Nueva",
    "Cena de Mensaje: Vieja",
  ]);
});
