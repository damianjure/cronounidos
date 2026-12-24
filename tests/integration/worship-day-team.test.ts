import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org } from "../helpers/access-world";

// Alabanza (S4) 🔒 · «Carga en Música»: el equipo de alabanza del día y quién
// lidera, más la aclaración de salida. Es opcional —sin nadie elegido la pantalla
// funciona— y lo escriben los mismos que cargan el repertorio (Responsable de
// Música, Colabora y Admin), sin permiso nuevo. No toca asignaciones,
// participantes ni la privacidad de los cifrados. Datos ficticios.
let w: World;
const meeting = id(300),
  closedMeeting = id(302),
  spareMeeting = id(303);
const rev = id(310),
  closedRev = id(311);
const memberA = id(330),
  memberB = id(331),
  memberC = id(332),
  outsider = id(333),
  foreignPerson = id(334);
const song = id(340);

type Person = { personId: string; name: string | null };
type Day = {
  canWrite: boolean;
  team: (Person & { leads: boolean })[];
  candidates: Person[];
  note: string | null;
};

const day = async (u: number | null, target: string = meeting): Promise<Day> =>
  (await w.as<{ r: Day }>(u, `select public.get_worship_day('${target}') r`))
    .rows[0].r;
const saveTeam = (
  u: number | null,
  people: string[],
  leader: string | null,
  target: string = meeting,
) =>
  w.as(
    u,
    `select public.save_worship_day_team('${target}',${
      people.length
        ? `array[${people.map((p) => `'${p}'`).join(",")}]::uuid[]`
        : "'{}'::uuid[]"
    },${leader === null ? "null" : `'${leader}'`}) r`,
  );
const saveNote = (u: number | null, note: string | null) =>
  w.as(
    u,
    `select public.save_worship_note('${meeting}',${note === null ? "null" : `'${note.replaceAll("'", "''")}'`}) r`,
  );
const stored = async () =>
  (
    await w.db.query<{ person_id: string; position: number; leads: boolean }>(
      `select person_id, position, leads from public.meeting_worship_team where meeting_id='${meeting}' order by position`,
    )
  ).rows;

beforeAll(async () => {
  w = await World.create();
  const area = (u: number, team: string, level: string) =>
    w.save(u, null, [{ team: w.teams[team], level }]);
  await area(U.musicResp, "music", "responsible");
  await area(U.musicCollab, "music", "collaborator");
  await area(U.soundResp, "sound", "responsible");
  await area(U.viewer, "multimedia", "responsible");
  await w.db.exec(`
insert into public.people(id,org_id,first_name,last_name) values
  ('${memberA}','${org}','Ana','Martínez'),('${memberB}','${org}','Luis','Pérez'),
  ('${memberC}','${org}','Carla','Gómez'),('${outsider}','${org}','Tomás','Benítez'),
  ('${foreignPerson}','${id(101)}','Ajena','Ficticia');
insert into public.team_memberships(org_id,team_id,person_id) values
  ('${org}','${w.teams.music}','${memberA}'),('${org}','${w.teams.music}','${memberB}'),
  ('${org}','${w.teams.music}','${memberC}');
insert into public.songs(id,org_id,title) values('${song}','${org}','Canción sin letra ni enlaces');
insert into public.meetings(id,org_id,title,date,start_local_time) values
  ('${meeting}','${org}','Domingo ficticio',current_date+6,'10:00'),
  ('${closedMeeting}','${org}','Domingo cerrado',current_date+6,'10:00'),
  ('${spareMeeting}','${org}','Domingo libre',current_date+13,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at) values
  ('${rev}','${org}','${meeting}',1,'${id(U.admin)}',now()+interval '6 days','Domingo ficticio',current_date+6,'10:00',null),
  ('${closedRev}','${org}','${closedMeeting}',1,'${id(U.admin)}',now()+interval '6 days','Domingo cerrado',current_date+6,'10:00',now());
update public.meetings set draft_revision_id='${rev}' where id='${meeting}';
update public.meetings set published_revision_id='${closedRev}',status='finished' where id='${closedMeeting}';
insert into public.meeting_blocks(id,org_id,revision_id,block_type_id,sort_order,name,duration_seconds,client_key) values
  ('${id(321)}','${org}','${rev}',null,0,'Alabanza',1200,'${id(322)}');
insert into public.repertoire_items(meeting_id,org_id,song_id,position,block_key) values
  ('${meeting}','${org}','${song}',0,'${id(322)}');`);
});
afterAll(async () => await w.db.close());

describe("el equipo del día: opcional y sin permiso nuevo", () => {
  it("sin nadie elegido la lectura funciona y no inventa un equipo", async () => {
    const empty = await day(U.musicResp);
    expect(empty.team).toEqual([]);
    expect(empty.note).toBeNull();
    expect(empty.canWrite).toBe(true);
  });

  it("Música Responsable, Colabora y Admin guardan el equipo y marcan al líder", async () => {
    for (const u of [U.musicResp, U.musicCollab, U.admin]) {
      await saveTeam(u, [memberB, memberA], memberA);
      expect(await stored()).toEqual([
        { person_id: memberB, position: 0, leads: false },
        { person_id: memberA, position: 1, leads: true },
      ]);
    }
    expect((await day(U.musicResp)).team).toEqual([
      { personId: memberB, name: "Luis Pérez", leads: false },
      { personId: memberA, name: "Ana Martínez", leads: true },
    ]);
  });

  it("el equipo se reemplaza entero y se puede vaciar", async () => {
    await saveTeam(U.musicResp, [memberA, memberB, memberC], memberB);
    expect((await stored()).map((r) => r.person_id)).toEqual([
      memberA,
      memberB,
      memberC,
    ]);
    await saveTeam(U.musicResp, [], null);
    expect(await stored()).toEqual([]);
    expect((await day(U.musicResp)).team).toEqual([]);
  });

  // «Quién lidera» es opcional en la pantalla: sin elegir a nadie se guarda igual.
  it("sin líder guarda a todos y nadie queda marcado", async () => {
    await saveTeam(U.musicResp, [memberA, memberB], memberA);
    await saveTeam(U.musicResp, [memberB, memberC], null);
    expect(await stored()).toEqual([
      { person_id: memberB, position: 0, leads: false },
      { person_id: memberC, position: 1, leads: false },
    ]);
    expect((await day(U.musicResp)).team.map((p) => p.leads)).toEqual([
      false,
      false,
    ]);
    await saveTeam(U.musicResp, [], null);
  });

  it("el líder tiene que ser del equipo y solo puede haber uno", async () => {
    await saveTeam(U.musicResp, [memberA], memberA);
    await expect(saveTeam(U.musicResp, [memberA], memberB)).rejects.toThrow(
      /Invalid leader/,
    );
    await expect(saveTeam(U.musicResp, [], memberA)).rejects.toThrow(
      /Invalid leader/,
    );
    expect(await stored()).toEqual([
      { person_id: memberA, position: 0, leads: true },
    ]);
    // Al cambiar de líder el anterior deja de serlo: hay uno solo por reunión.
    await saveTeam(U.musicResp, [memberA, memberB], memberB);
    expect((await stored()).filter((r) => r.leads)).toEqual([
      { person_id: memberB, position: 1, leads: true },
    ]);
    // La base también lo impide.
    await expect(
      w.db.exec(
        `insert into public.meeting_worship_team(org_id,meeting_id,person_id,position,leads) values('${org}','${meeting}','${memberC}',5,true)`,
      ),
    ).rejects.toThrow(/meeting_worship_team_leader|duplicate key/i);
  });

  it("rechaza repetidos, nulos, gente de otra iglesia y listas enormes sin tocar lo guardado", async () => {
    // Una persona de la iglesia que no es del equipo de Música se puede marcar:
    // el equipo lo elige Música, no la nómina.
    await saveTeam(U.musicResp, [memberA, outsider], outsider);
    expect((await stored()).map((r) => r.person_id)).toEqual([
      memberA,
      outsider,
    ]);
    await saveTeam(U.musicResp, [memberA], memberA);
    const before = await stored();
    await expect(
      saveTeam(U.musicResp, [memberA, memberA], null),
    ).rejects.toThrow(/Invalid worship team/);
    await expect(
      w.as(
        U.musicResp,
        `select public.save_worship_day_team('${meeting}',array['${memberA}',null]::uuid[],null)`,
      ),
    ).rejects.toThrow(/Invalid worship team/);
    await expect(saveTeam(U.musicResp, [foreignPerson], null)).rejects.toThrow(
      /Invalid person/,
    );
    await expect(
      saveTeam(
        U.musicResp,
        Array.from({ length: 21 }, (_, i) => id(600 + i)),
        null,
      ),
    ).rejects.toThrow(/Invalid worship team/);
    expect(await stored()).toEqual(before);
  });

  it("solo Música escribe: Sonido, un miembro sin área y el anónimo no pueden", async () => {
    await saveTeam(U.musicResp, [memberA], memberA);
    for (const u of [U.soundResp, U.plain, U.viewer, U.pastor])
      await expect(saveTeam(u, [memberB], null)).rejects.toThrow(/Forbidden/);
    await expect(saveTeam(null, [memberB], null)).rejects.toThrow(
      /permission denied/,
    );
    expect(await stored()).toEqual([
      { person_id: memberA, position: 0, leads: true },
    ]);
  });

  it("en una reunión cerrada no se toca ni el equipo ni la nota", async () => {
    await expect(
      saveTeam(U.musicResp, [memberA], memberA, closedMeeting),
    ).rejects.toThrow(/Live started/);
    await expect(
      w.as(
        U.musicResp,
        `select public.save_worship_note('${closedMeeting}','tarde') r`,
      ),
    ).rejects.toThrow(/Live started/);
  });

  it("el equipo y su líder se leen con la audiencia del repertorio, no con cualquiera", async () => {
    await saveTeam(U.musicResp, [memberA, memberB], memberA);
    expect((await day(U.admin)).team).toHaveLength(2);
    expect((await day(U.musicCollab)).team).toHaveLength(2);
    await expect(day(U.plain)).rejects.toThrow(/Forbidden/);
    await expect(day(U.foreignAdmin)).rejects.toThrow(/Forbidden/);
    await expect(day(null)).rejects.toThrow(/permission denied/);
    // Un nombre que esta sesión no puede ver llega como id, sin error (S3).
    await saveTeam(U.musicResp, [memberA, outsider], outsider);
    expect((await day(U.musicCollab)).team).toEqual([
      { personId: memberA, name: "Ana Martínez", leads: false },
      { personId: outsider, name: null, leads: true },
    ]);
    expect((await day(U.admin)).team[1].name).toBe("Tomás Benítez");
  });

  it("las personas para elegir son el equipo de Música de esta iglesia", async () => {
    const { candidates } = await day(U.musicResp);
    expect(candidates.map((c) => c.personId).sort()).toEqual(
      [memberA, memberB, memberC].sort(),
    );
    expect(candidates.every((c) => c.name !== null)).toBe(true);
  });
});

describe("la aclaración de salida", () => {
  it("Música la guarda, la corrige y la puede borrar", async () => {
    await saveNote(U.musicResp, "  Faltan las letras de la 2 y la 3. ");
    expect((await day(U.musicResp)).note).toBe(
      "Faltan las letras de la 2 y la 3.",
    );
    await saveNote(U.musicCollab, "Ya están todas.");
    expect((await day(U.musicResp)).note).toBe("Ya están todas.");
    await saveNote(U.musicResp, "   ");
    expect((await day(U.musicResp)).note).toBeNull();
  });

  it("una nota enorme se rechaza sin tocar la que había", async () => {
    await saveNote(U.musicResp, "Corta.");
    await expect(saveNote(U.musicResp, "a".repeat(501))).rejects.toThrow(
      /Invalid note/,
    );
    expect((await day(U.musicResp)).note).toBe("Corta.");
  });

  it("la nota es de Música: Multimedia lee el equipo pero no la aclaración", async () => {
    await saveNote(U.musicResp, "Solo para Música.");
    await expect(saveNote(U.soundResp, "intruso")).rejects.toThrow(/Forbidden/);
    // Multimedia está en la audiencia de la reunión: ve el equipo, no la nota.
    expect((await day(U.viewer)).team.length).toBeGreaterThan(0);
    expect((await day(U.viewer)).note).toBeNull();
    expect(
      (
        await w.as(
          U.viewer,
          `select note from public.meeting_worship_note where meeting_id='${meeting}'`,
        )
      ).rows,
    ).toEqual([]);
    expect((await day(U.musicCollab)).note).toBe("Solo para Música.");
  });

  it("no bloquea compartir: se comparte igual con faltantes y con aclaración", async () => {
    await saveNote(U.musicResp, "Faltan letras, se comparte igual.");
    const shared = await w.as<{ r: number }>(
      U.musicResp,
      `select public.share_repertoire('${meeting}') r`,
    );
    expect(shared.rows[0].r).toBe(1);
    // La aclaración no viaja dentro de la copia compartida: no es letra ni canción.
    const items = (
      await w.db.query<{ items: string }>(
        `select items::text from public.repertoire_shared where meeting_id='${meeting}'`,
      )
    ).rows[0].items;
    expect(items).toContain("Canción sin letra ni enlaces");
    expect(items).not.toContain("Faltan letras");
  });
});

describe("sin acceso para el anónimo y sin escritura directa", () => {
  it("el anónimo no lee ni ejecuta nada de lo nuevo", async () => {
    await expect(
      w.as(
        null,
        `select person_id from public.meeting_worship_team where meeting_id='${meeting}'`,
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(
      w.as(null, `select public.get_worship_day('${meeting}')`),
    ).rejects.toThrow(/permission denied/);
    await expect(saveNote(null, "x")).rejects.toThrow(/permission denied/);
    const grants = (
      await w.db.query<{
        t: boolean;
        n: boolean;
        g: boolean;
        s: boolean;
        w: boolean;
      }>(
        `select has_table_privilege('anon','public.meeting_worship_team','select') t,
                has_table_privilege('anon','public.meeting_worship_note','select') n,
                has_function_privilege('anon','public.get_worship_day(uuid)','execute') g,
                has_function_privilege('anon','public.save_worship_day_team(uuid,uuid[],uuid)','execute') s,
                has_function_privilege('anon','public.save_worship_note(uuid,text)','execute') w`,
      )
    ).rows[0];
    expect(grants).toEqual({
      t: false,
      n: false,
      g: false,
      s: false,
      w: false,
    });
  });

  it("nadie escribe las tablas directamente: solo por las funciones", async () => {
    const before = await stored();
    for (const u of [U.admin, U.musicResp, U.musicCollab, U.plain]) {
      await expect(
        w.as(
          u,
          `insert into public.meeting_worship_team(org_id,meeting_id,person_id,position) values('${org}','${meeting}','${memberC}',9)`,
        ),
      ).rejects.toThrow(/permission denied/);
      await expect(
        w.as(
          u,
          `update public.meeting_worship_note set note='cambiada' where meeting_id='${meeting}'`,
        ),
      ).rejects.toThrow(/permission denied/);
    }
    expect(await stored()).toEqual(before);
  });

  it("las dos tablas tienen RLS y borran con la reunión", async () => {
    const flags = (
      await w.db.query<{ t: boolean; n: boolean }>(
        `select (select relrowsecurity from pg_class where oid='public.meeting_worship_team'::regclass) t,
                (select relrowsecurity from pg_class where oid='public.meeting_worship_note'::regclass) n`,
      )
    ).rows[0];
    expect(flags).toEqual({ t: true, n: true });
    await w.db.exec(
      `insert into public.meeting_worship_team(org_id,meeting_id,person_id,position) values('${org}','${spareMeeting}','${memberA}',0);
       insert into public.meeting_worship_note(meeting_id,org_id,note) values('${spareMeeting}','${org}','nota');
       delete from public.meetings where id='${spareMeeting}';`,
    );
    expect(
      (
        await w.db.query(
          `select 1 from public.meeting_worship_team where meeting_id='${spareMeeting}'`,
        )
      ).rows,
    ).toEqual([]);
    expect(
      (
        await w.db.query(
          `select 1 from public.meeting_worship_note where meeting_id='${spareMeeting}'`,
        )
      ).rows,
    ).toEqual([]);
  });
});
