import { afterAll, beforeAll, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Propietario, 20/12/2026: el Pastor carga el mensaje de la reunión solo si
// figura como predicador, y nada más del programa.
let w: World;
const mine = id(951);
const other = id(952);
const draft = id(953);
const meeting = id(960);
const me = id(980);

const list = async (user: number, m = meeting) =>
  (
    await w.as<{
      r: { id: string; title: string; slidesUrl: string | null }[];
    }>(user, `select public.my_meeting_messages('${m}') r`)
  ).rows[0].r;
const save = (user: number | null, message: string, title = "Nuevo") =>
  w.as(
    user,
    `select public.save_my_message('${meeting}','${message}','${title}','https://www.canva.com/x')`,
  );
const stored = async (message: string) =>
  (
    await w.db.query<{ title: string; slides_url: string | null }>(
      `select title, slides_url from public.messages where id='${message}'`,
    )
  ).rows[0];
const refused = (work: Promise<unknown>) =>
  expect(work).rejects.toMatchObject({ code: "42501" });

beforeAll(async () => {
  w = await World.create(1);
  await w.save(U.pastor, "consulta", []);
  await w.db.exec(
    `insert into public.people(id,org_id,first_name,last_name) values('${me}','${org}','Ana','Pastora'),('${id(981)}','${org}','Luis','Invitado'),('${id(982)}','${org}','Pía','Sin acceso');
     update public.profiles set org_id='${org}',person_id='${me}' where user_id='${id(U.pastor)}';
     update public.profiles set org_id='${org}',person_id='${id(982)}' where user_id='${id(U.plain)}';
     insert into public.messages(id,org_id,title) values('${mine}','${org}','A definir'),('${other}','${org}','De Luis'),('${draft}','${org}','En borrador');
     insert into public.meetings(id,org_id,title,date,start_local_time) values('${meeting}','${org}','R','2031-03-02','10:00');
     insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(961)}','${org}','${meeting}',1,'${id(1)}',now(),'R','2031-03-02','10:00'),('${id(962)}','${org}','${meeting}',2,'${id(1)}',now(),'R','2031-03-02','10:00');
     insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${id(963)}','${org}','${id(961)}',0,'Mensaje',60,'${id(970)}'),('${id(964)}','${org}','${id(962)}',0,'Mensaje',60,'${id(971)}');
     insert into public.block_messages(org_id,block_id,message_id,sort_order) values('${org}','${id(963)}','${mine}',0),('${org}','${id(963)}','${other}',1),('${org}','${id(964)}','${draft}',0);
     update public.meeting_revisions set published_at=now() where id='${id(961)}';
     update public.meetings set published_revision_id='${id(961)}',draft_revision_id='${id(962)}',status='published' where id='${meeting}'`,
  );
  for (const [message, person] of [
    [mine, me],
    [other, id(981)],
    [draft, me],
  ])
    await w.as(
      U.admin,
      `select public.set_message_preacher('${message}','${person}',false)`,
    );
});
afterAll(async () => await w.db.close());

it("the Pastor sees and saves only the message they preach", async () => {
  expect((await list(U.pastor)).map((m) => m.id)).toEqual([mine]);
  await save(U.pastor, mine, "  Raíces  ");
  expect(await stored(mine)).toEqual({
    title: "Raíces",
    slides_url: "https://www.canva.com/x",
  });
});

it("refuses somebody else's message, a draft and any other table", async () => {
  await refused(save(U.pastor, other));
  await refused(save(U.pastor, draft));
  expect((await stored(other)).title).toBe("De Luis");
  await w.as(
    U.pastor,
    `update public.messages set title='x' where id='${mine}'`,
  );
  expect((await stored(mine)).title).toBe("Raíces");
  await expect(
    w.as(
      U.pastor,
      `select public.set_message_preacher('${other}','${me}',null)`,
    ),
  ).rejects.toThrow();
});

it("the preacher without Pastor access, a manager and anon are refused", async () => {
  await w.as(
    U.admin,
    `select public.set_message_preacher('${other}','${id(982)}',false)`,
  );
  expect(await list(U.plain)).toEqual([]);
  await refused(save(U.plain, other));
  expect(await list(U.admin)).toEqual([]);
  await refused(save(U.admin, mine));
  await expect(save(null, mine)).rejects.toThrow();
});

it("refuses an empty title and a link that is not HTTPS", async () => {
  await expect(save(U.pastor, mine, "  ")).rejects.toThrow("Invalid message");
  await expect(
    w.as(
      U.pastor,
      `select public.save_my_message('${meeting}','${mine}','T','http://x.com')`,
    ),
  ).rejects.toThrow();
});

const otherMeeting = async (n: number) => {
  await w.db.exec(
    `insert into public.meetings(id,org_id,title,date,start_local_time) values('${id(n)}','${org}','Otra','2031-04-02','10:00');
     insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${id(n + 1)}','${org}','${id(n)}',1,'${id(1)}','2031-04-02T13:00:00Z','Otra','2031-04-02','10:00');
     insert into public.meeting_blocks(id,org_id,revision_id,sort_order,name,duration_seconds,client_key) values('${id(n + 2)}','${org}','${id(n + 1)}',0,'Mensaje',60,'${id(n + 3)}');
     insert into public.block_messages(org_id,block_id,message_id) values('${org}','${id(n + 2)}','${mine}');
     update public.meeting_revisions set published_at=now() where id='${id(n + 1)}';
     update public.meetings set published_revision_id='${id(n + 1)}',status='published' where id='${id(n)}'`,
  );
};
const locked = async () =>
  (
    await w.as<{ r: { locked: boolean }[] }>(
      U.pastor,
      `select public.my_meeting_messages('${meeting}') r`,
    )
  ).rows[0].r[0].locked;

it("a message reused in another open meeting is still theirs", async () => {
  await otherMeeting(1000);
  expect(await locked()).toBe(false);
  await save(U.pastor, mine, "Reusado");
  expect((await stored(mine)).title).toBe("Reusado");
});

it.each([
  ["closed", "status='finished'"],
  ["parallel", `parent_meeting_id='${meeting}'`],
  ["team", "owner_team_id=(select id from public.teams limit 1)"],
])("never rewrites a %s meeting that reuses it", async (_, extra) => {
  // The kind of a meeting is fixed at birth: the test sets it without triggers.
  const set = (values: string) =>
    w.db.exec(
      `set session_replication_role=replica;update public.meetings set ${values} where id='${id(1000)}';set session_replication_role=default`,
    );
  await set(extra);
  expect(await locked()).toBe(true);
  await refused(save(U.pastor, mine, "Pisado"));
  expect((await stored(mine)).title).toBe("Reusado");
  await set("status='published',parent_meeting_id=null,owner_team_id=null");
});

it("anon cannot list, and losing the Pastor access or the pulpit ends it", async () => {
  await expect(
    w.as(null, `select public.my_meeting_messages('${meeting}')`),
  ).rejects.toMatchObject({ code: "42501" });
  await w.as(
    U.admin,
    `select public.set_message_preacher('${mine}','${id(981)}',false)`,
  );
  await refused(save(U.pastor, mine));
  await w.as(
    U.admin,
    `select public.set_message_preacher('${mine}','${me}',false)`,
  );
  expect(await list(U.pastor)).toHaveLength(1);
  const { rows } = await w.db.query<{ org_id: string }>(
    `delete from public.pastor_access where user_id='${id(U.pastor)}' returning org_id`,
  );
  expect(rows).toHaveLength(1);
  await refused(save(U.pastor, mine));
  await w.db.exec(
    `insert into public.pastor_access(org_id,user_id) values('${org}','${id(U.pastor)}')`,
  );
});

it("stops when the meeting closes or the access is suspended", async () => {
  await w.db.exec(
    `update public.memberships set status='suspended' where user_id='${id(U.pastor)}'`,
  );
  expect(await list(U.pastor)).toEqual([]);
  await refused(save(U.pastor, mine));
  await w.db.exec(
    `update public.memberships set status='approved' where user_id='${id(U.pastor)}';
     update public.meetings set status='finished' where id='${meeting}'`,
  );
  expect(await list(U.pastor)).toEqual([]);
  await refused(save(U.pastor, mine));
});
