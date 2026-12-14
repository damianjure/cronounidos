import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { actor, bootstrap, createDb, id, ids } from "./support/e20-db";

// Old issue 9 (08/12/2026): the public agenda shows the church name, the
// meeting title and its series, read only through a published meeting.
let db: PGlite;
let as: ReturnType<typeof actor>["as"];
const published = id(7101),
  draft = id(7102),
  rev = id(7103),
  series = id(7104),
  draftRev = id(7105);

const header = async (meeting: string) =>
  (
    await as(
      null,
      `select church, title, series from public.public_meeting_header('${meeting}')`,
    )
  ).rows;

beforeAll(async () => {
  db = await createDb();
  await bootstrap(db);
  ({ as } = actor(db));
  await db.exec(
    `insert into public.series(id,org_id,title) values('${series}','${ids.org}','Serie de prueba');
     insert into public.meetings(id,org_id,title,date,start_local_time,status) values('${published}','${ids.org}','Viejo título',current_date+3,'10:00','draft'),('${draft}','${ids.org}','Borrador',current_date+4,'10:00','draft');
     insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,published_at,title,local_date,start_local_time,series_id)
       values('${rev}','${ids.org}','${published}',1,'${id(1)}',now()+interval '3 days',now(),'Celebración',current_date+3,'10:00','${series}'),
             ('${draftRev}','${ids.org}','${draft}',1,'${id(1)}',now()+interval '4 days',null,'Borrador',current_date+4,'10:00',null);
     update public.meetings set published_revision_id='${rev}',status='published' where id='${published}';`,
  );
});
afterAll(async () => await db.close());

describe("public meeting header", () => {
  it("the anonymous visitor reads church, title and series of a published meeting", async () => {
    const [row] = await header(published);
    expect(row).toEqual({
      church: expect.any(String),
      title: "Celebración",
      series: "Serie de prueba",
    });
    expect((row.church as string).length).toBeGreaterThan(0);
  });

  it("a draft or a missing meeting returns nothing", async () => {
    expect(await header(draft)).toEqual([]);
    expect(await header(id(9999))).toEqual([]);
  });

  it("a newer unpublished revision does not change what the visitor reads", async () => {
    await db.exec(
      `insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,published_at,title,local_date,start_local_time)
         values('${id(7106)}','${ids.org}','${published}',2,'${id(1)}',now()+interval '3 days',null,'Título nuevo en borrador',current_date+3,'10:00');`,
    );
    const [row] = await header(published);
    expect(row.title).toBe("Celebración");
  });

  it("a meeting without series returns a null series", async () => {
    const plain = id(7107),
      plainRev = id(7108);
    await db.exec(
      `insert into public.meetings(id,org_id,title,date,start_local_time,status) values('${plain}','${ids.org}','Sin serie',current_date+5,'10:00','draft');
       insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,published_at,title,local_date,start_local_time)
         values('${plainRev}','${ids.org}','${plain}',1,'${id(1)}',now()+interval '5 days',now(),'Sin serie',current_date+5,'10:00');
       update public.meetings set published_revision_id='${plainRev}',status='published' where id='${plain}';`,
    );
    const [row] = await header(plain);
    expect(row).toMatchObject({ title: "Sin serie", series: null });
  });

  // Same rule as the public agenda: a published rehearsal or parallel program
  // never reaches a visitor, not even with its exact id (F14).
  it.each([
    ["team rehearsal", "owner_team_id", 7111],
    ["parallel program", "parent_meeting_id", 7113],
  ])("a published %s gives neither header nor place", async (_, column, n) => {
    const meeting = id(n),
      revision = id(n + 1),
      team = id(7120);
    await db.exec(
      `update public.organizations set address='Calle Ficticia 1' where id='${ids.org}';
       insert into public.teams(id,org_id,name) values('${team}','${ids.org}','Equipo de prueba F14') on conflict do nothing;
       insert into public.meetings(id,org_id,title,date,start_local_time,status,${column}) values('${meeting}','${ids.org}','Interna',current_date+6,'10:00','draft','${column === "owner_team_id" ? team : published}');
       insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,published_at,title,local_date,start_local_time)
         values('${revision}','${ids.org}','${meeting}',1,'${id(1)}',now()+interval '6 days',now(),'Interna',current_date+6,'10:00');
       update public.meetings set published_revision_id='${revision}',status='published' where id='${meeting}';`,
    );
    const place = async (of: string) =>
      (await as(null, `select public.public_meeting_place('${of}') p`)).rows[0]
        .p;
    expect(await header(meeting)).toEqual([]);
    expect(await place(meeting)).toBeNull();
    // The public meeting next to it keeps answering.
    expect(await place(published)).toBe("Calle Ficticia 1");
  });
});
