import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { assignmentNoticeList, noticeText } from "@/lib/notifications/model";
import { U, World, id, org } from "../helpers/access-world";

// Alabanza (S6) 🔒 · «Aviso "alabanza habilitada"». Cuando Música da el OK
// («Compartir», el repertoire_shared de siempre) el aviso nuevo
// alabanza_habilitada va a los Responsables de Multimedia y, si ese día hay
// alguien en la función «Letras» de Multimedia, también a esa persona. Sin
// «Letras» los Responsables lo reciben igual y nada falla. Multimedia recibe
// solo este aviso: el general de «repertorio compartido» sigue llegando al
// resto de la audiencia, sin letras ni acordes en el payload. Datos ficticios.
let w: World;
const withLetras = id(300),
  withoutLetras = id(301),
  blockKey = id(320);
const song1 = id(340),
  song2 = id(341),
  song3 = id(342);
const personA = id(500),
  personB = id(501);
const letrasRole = id(510),
  proyectionRole = id(511),
  posLetras = id(520),
  posProyection = id(521);
// Dos responsables de Multimedia (siempre reciben el aviso) y el resto del
// mundo de la audiencia.
const MM_RESP = 14,
  MM_RESP2 = 15,
  MM_ASSIGNED = U.other,
  MM_COLLAB = U.viewer;
const ALABANZA = "alabanza_habilitada",
  GENERAL = "repertoire_shared";

type Row = {
  user_id: string;
  payload_json: Record<string, unknown>;
  read_at: string | null;
};
const notices = async (kind: string, m = withLetras): Promise<Row[]> =>
  (
    await w.db.query<Row>(
      `select user_id, payload_json, read_at from public.assignment_notifications
      where kind = '${kind}' and meeting_id = '${m}' order by user_id`,
    )
  ).rows;
const recipients = async (kind: string, m = withLetras) =>
  (await notices(kind, m)).map((n) => n.user_id).sort();
const share = (u: number | null, m = withLetras) =>
  w.as(u, `select public.share_repertoire('${m}') r`);
const meetingDate = async (m = withLetras) =>
  (
    await w.db.query<{ d: string }>(
      `select date::text d from public.meetings where id = '${m}'`,
    )
  ).rows[0].d;
// La fila completa, tal como la lee el aviso en la app.
const fullNotices = async (kind: string, m = withLetras): Promise<unknown[]> =>
  (
    await w.db.query<{ n: unknown }>(
      `select to_jsonb(n) n from public.assignment_notifications n
      where n.kind = '${kind}' and n.meeting_id = '${m}' order by n.user_id`,
    )
  ).rows.map((r) => r.n);
// Cada escenario parte de cero: las notificaciones son la única prueba que se
// borra y son datos ficticios de este mundo de PGlite.
const clear = () => w.db.exec(`delete from public.assignment_notifications`);

beforeAll(async () => {
  w = await World.create(2);
  const area = (u: number, team: string, level: string) =>
    w.save(u, null, [{ team: w.teams[team], level }]);
  await area(U.musicResp, "music", "responsible");
  await area(MM_RESP, "multimedia", "responsible");
  await area(MM_RESP2, "multimedia", "responsible");
  await area(MM_COLLAB, "multimedia", "collaborator");
  await w.db.exec(`
insert into public.people(id,org_id,first_name,last_name) values
  ('${personA}','${org}','Mara','Ficticia'),('${personB}','${org}','Nico','Ficticio');
update public.profiles set org_id='${org}', person_id='${personA}' where user_id='${id(MM_ASSIGNED)}';
update public.profiles set org_id='${org}', person_id='${personB}' where user_id='${id(MM_COLLAB)}';
insert into public.meetings(id,org_id,title,date,start_local_time) values
  ('${withLetras}','${org}','Domingo con Letras',current_date+6,'10:00'),
  ('${withoutLetras}','${org}','Domingo sin Letras',current_date+7,'10:00');
insert into public.songs(id,org_id,title,lyrics) values
  ('${song1}','${org}','Canción con letra','Letra de la canción uno'),
  ('${song2}','${org}','Canción sin letra',null),
  ('${song3}','${org}','Canción en blanco','   ');
insert into public.song_private(org_id,song_id,chords) values('${org}','${song1}','Sol La Si');
insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key) values
  ('${withLetras}','${org}','${song1}',0,'${blockKey}'),
  ('${withLetras}','${org}','${song2}',1,'${blockKey}'),
  ('${withLetras}','${org}','${song3}',2,'${blockKey}'),
  ('${withoutLetras}','${org}','${song1}',0,'${blockKey}'),
  ('${withoutLetras}','${org}','${song2}',1,'${blockKey}'),
  ('${withoutLetras}','${org}','${song3}',2,'${blockKey}');
insert into public.roles(id,org_id,team_id,name,role_code) values
  ('${letrasRole}','${org}','${w.teams.multimedia}','LETRAS','letras'),
  ('${proyectionRole}','${org}','${w.teams.multimedia}','Proyección',null);
insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
  ('${posLetras}','${org}','${withLetras}','${w.teams.multimedia}','${letrasRole}','required',1),
  ('${posProyection}','${org}','${withoutLetras}','${w.teams.multimedia}','${proyectionRole}','required',1);
insert into public.assignments(org_id,meeting_id,position_id,person_id,status) values
  ('${org}','${withLetras}','${posLetras}','${personA}','confirmed'),
  ('${org}','${withoutLetras}','${posProyection}','${personB}','confirmed');
`);
});
afterAll(async () => await w.db.close());

describe("destinatarios del aviso «alabanza habilitada»", () => {
  it("sin «Letras» ese día lo reciben los Responsables y nada falla", async () => {
    await clear();
    await expect(share(U.musicResp, withoutLetras)).resolves.toBeDefined();
    expect(await recipients(ALABANZA, withoutLetras)).toEqual(
      [id(MM_RESP), id(MM_RESP2)].sort(),
    );
    // Quien ese día está en otra función de Multimedia no entra al aviso nuevo.
    expect(await recipients(ALABANZA, withoutLetras)).not.toContain(
      id(MM_COLLAB),
    );
  });

  it("con alguien en «Letras» ese día, esa persona también lo recibe una sola vez", async () => {
    await clear();
    await share(U.musicResp);
    expect(await recipients(ALABANZA)).toEqual(
      [id(MM_RESP), id(MM_RESP2), id(MM_ASSIGNED)].sort(),
    );
    // La función se encuentra por nombre normalizado: «LETRAS» también cuenta.
    const rows = await notices(ALABANZA);
    expect(rows.filter((r) => r.user_id === id(MM_ASSIGNED))).toHaveLength(1);
  });

  it("renombrar la función no pierde al destinatario; sin código, el nombre solo no alcanza", async () => {
    await clear();
    await w.db.query(
      `update public.roles set name = 'Proyección de letras' where id = '${letrasRole}'`,
    );
    await share(U.musicResp);
    expect(await recipients(ALABANZA)).toContain(id(MM_ASSIGNED));
    await clear();
    await w.db.query(
      `update public.roles set name = 'Letras', role_code = null where id = '${letrasRole}'`,
    );
    await share(U.musicResp);
    expect(await recipients(ALABANZA)).not.toContain(id(MM_ASSIGNED));
    await w.db.query(
      `update public.roles set name = 'LETRAS', role_code = 'letras' where id = '${letrasRole}'`,
    );
  });

  it("compartir dos veces no duplica el aviso pendiente sin leer", async () => {
    await clear();
    await share(U.musicResp);
    await share(U.musicResp);
    const rows = await notices(ALABANZA);
    expect(rows.map((r) => r.user_id).sort()).toEqual(
      [id(MM_RESP), id(MM_RESP2), id(MM_ASSIGNED)].sort(),
    );
    expect(rows.every((r) => r.read_at === null)).toBe(true);
  });
});

describe("Multimedia recibe solo este aviso", () => {
  it("los destinatarios del aviso nuevo no reciben el general", async () => {
    await clear();
    await share(U.musicResp);
    const general = await recipients(GENERAL);
    for (const u of [MM_RESP, MM_RESP2, MM_ASSIGNED])
      expect(general).not.toContain(id(u));
  });

  it("el resto de la audiencia sigue recibiendo el general", async () => {
    await clear();
    await share(U.musicResp);
    // Admin y una persona de Multimedia que no es Responsable ni está en
    // «Letras»: siguen con el aviso general de siempre.
    expect(await recipients(GENERAL)).toEqual(
      [id(U.admin), id(MM_COLLAB)].sort(),
    );
  });

  it("un Responsable de Multimedia no recibe dos mensajes por el mismo OK", async () => {
    await clear();
    await share(U.musicResp);
    expect((await notices(ALABANZA)).map((r) => r.user_id)).toContain(
      id(MM_RESP),
    );
    expect((await notices(GENERAL)).map((r) => r.user_id)).not.toContain(
      id(MM_RESP),
    );
  });
});

describe("el aviso no filtra y cuenta de verdad", () => {
  it("el payload no lleva letras ni acordes y cuenta las canciones sin letra", async () => {
    await clear();
    await share(U.musicResp);
    const row = (await notices(ALABANZA)).find(
      (r) => r.user_id === id(MM_RESP),
    ) as Row;
    expect(row.payload_json).toEqual({
      title: "Domingo con Letras",
      date: await meetingDate(),
      time: "10:00",
      songsCount: 3,
      lyricsMissing: 2,
    });
    expect(Object.keys(row.payload_json).sort()).toEqual([
      "date",
      "lyricsMissing",
      "songsCount",
      "time",
      "title",
    ]);
    const raw = JSON.stringify(row.payload_json);
    expect(raw).not.toContain("Letra de la canción uno");
    expect(raw).not.toContain("Sol La Si");
  });

  it("el texto del aviso muestra esos números", async () => {
    await clear();
    await share(U.musicResp);
    const [parsed] = assignmentNoticeList.parse(await fullNotices(ALABANZA));
    const text = noticeText(parsed);
    expect(text.title).toBe("Música habilitó la alabanza");
    expect(text.detail).toContain("3 canciones");
    expect(text.detail).toContain("2 sin letra");
    expect(text.detail).toContain("Domingo con Letras");
    expect(JSON.stringify(parsed.payload_json)).not.toContain("Sol La Si");
  });
});

describe("sin acceso para el anónimo", () => {
  it("no ejecuta el aviso nuevo ni lee su audiencia", async () => {
    await expect(share(null)).rejects.toThrow(/permission denied/);
    await expect(
      w.as(
        null,
        `select user_id from private.alabanza_notice_audience('${withLetras}')`,
      ),
    ).rejects.toThrow(/permission denied/);
    const grants = (
      await w.db.query<{ a: boolean; s: boolean; g: boolean }>(
        `select has_function_privilege('anon','private.alabanza_notice_audience(uuid)','execute') a,
                has_function_privilege('anon','public.share_repertoire(uuid)','execute') s,
                has_function_privilege('authenticated','private.alabanza_notice_audience(uuid)','execute') g`,
      )
    ).rows[0];
    expect(grants).toEqual({ a: false, s: false, g: false });
  });
});
