import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { U, World, id, org, otherOrg } from "../helpers/access-world";

// V2 E21 T1 (S1, S5, S9): historial de acciones. Administración lo ve completo,
// cada Responsable solo lo de su equipo, nadie lo borra por la app y nunca
// aparece texto privado (notas, feedback, observaciones, letras, motivos).
let w: World;
const ids = {
  pA: id(600), // persona del equipo Música
  pB: id(601), // persona del equipo Sonido
  role: id(610),
  meeting: id(620),
  posMusic: id(630),
  posSound: id(631),
  asgMusic: id(640),
  asgSound: id(641),
  note: id(650),
  song: id(660),
  invitation: id(670),
  foreignMeeting: id(680),
  task: id(690),
};
const SECRET = "SECRETO-";
const at = (n: number) => `'2026-11-01 10:${String(n).padStart(2, "0")}:00+00'`;

type Row = {
  at: string;
  source: string;
  kind: string;
  teamId: string | null;
  actorId: string | null;
  actorName: string | null;
  meetingId: string | null;
};
type Page = { total: number; rows: Row[] };
const history = async (
  who: number | null,
  args = "",
  organization: string = org,
) =>
  (
    await w.as<{ h: Page }>(
      who,
      `select public.action_history('${organization}'${args ? `,${args}` : ""}) as h`,
    )
  ).rows[0].h;
const all = async (who: number) => (await history(who, "p_limit => 100")).rows;

beforeAll(async () => {
  w = await World.create();
  const t = w.teams;
  await w.save(U.musicResp, null, [{ team: t.music, level: "responsible" }]);
  await w.save(U.soundResp, null, [{ team: t.sound, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: t.music, level: "collaborator" }]);
  await w.db.exec(`
    update public.profiles set display_name='Admin Ficticio' where user_id='${id(U.admin)}';
    update public.profiles set display_name='Resp Música' where user_id='${id(U.musicResp)}';
    insert into public.people(id,org_id,first_name,last_name) values
      ('${ids.pA}','${org}','Ana','Ficticia'),('${ids.pB}','${org}','Beto','Ficticio');
    insert into public.roles(id,org_id,team_id,name) values('${ids.role}','${org}',null,'Apoyo');
    insert into public.meetings(id,org_id,title,date,start_local_time) values
      ('${ids.meeting}','${org}','Reunión de prueba',current_date+5,'10:00'),
      ('${ids.foreignMeeting}','${otherOrg}','Reunión ajena',current_date+5,'10:00');
    insert into public.meeting_required_positions(id,org_id,meeting_id,team_id,role_id,priority,quantity_index) values
      ('${ids.posMusic}','${org}','${ids.meeting}','${t.music}','${ids.role}','required',1),
      ('${ids.posSound}','${org}','${ids.meeting}','${t.sound}','${ids.role}','required',2);
    insert into public.assignments(id,org_id,meeting_id,position_id,person_id,team_id,status) values
      ('${ids.asgMusic}','${org}','${ids.meeting}','${ids.posMusic}','${ids.pA}','${t.music}','confirmed'),
      ('${ids.asgSound}','${org}','${ids.meeting}','${ids.posSound}','${ids.pB}','${t.sound}','confirmed');
    delete from public.assignment_events;
    insert into public.assignment_events(org_id,assignment_id,event,actor_user_id,at,details_json) values
      ('${org}','${ids.asgMusic}','changed','${id(U.admin)}',${at(1)},'{"status":"confirmed"}'),
      ('${org}','${ids.asgSound}','changed','${id(U.admin)}',${at(2)},'{"status":"confirmed"}');
    insert into public.team_member_removals(org_id,team_id,person_id,removed_by,at,removed_assignments) values
      ('${org}','${t.music}','${ids.pA}','${id(U.admin)}',${at(3)},1),
      ('${org}','${t.sound}','${ids.pB}','${id(U.admin)}',${at(4)},0);
    insert into private.member_faculty_events(org_id,team_id,user_id,faculty,action,actor_user_id,at) values
      ('${org}','${t.music}','${id(U.musicCollab)}','f','enabled','${id(U.musicResp)}',${at(5)}),
      ('${org}','${t.sound}','${id(U.musicCollab)}','f','enabled','${id(U.soundResp)}',${at(6)});
    insert into public.area_task_events(org_id,task_id,meeting_id,team_id,kind,actor_user_id,reason,created_at) values
      ('${org}','${ids.task}','${ids.meeting}','${t.music}','cancelled','${id(U.musicResp)}','${SECRET}motivo-tarea',${at(7)}),
      ('${org}','${ids.task}','${ids.meeting}','${t.sound}','cancelled','${id(U.soundResp)}','${SECRET}motivo-tarea',${at(8)});
    insert into public.rehearsal_invitations(id,org_id,meeting_id,team_id,status,invited_by) values
      ('${ids.invitation}','${org}','${ids.meeting}','${t.music}','accepted','${id(U.admin)}');
    insert into public.rehearsal_invitation_events(org_id,meeting_id,invitation_id,team_id,event,actor_user_id,at) values
      ('${org}','${ids.meeting}','${ids.invitation}','${t.music}','withdrawn','${id(U.musicResp)}',${at(9)});
    insert into private.participation_events(org_id,meeting_id,team_id,person_id,state,note,actor_user_id,at) values
      ('${org}','${ids.meeting}','${t.music}','${ids.pA}','full','${SECRET}nota-participacion','${id(U.musicResp)}',${at(10)}),
      ('${org}','${ids.meeting}','${t.sound}','${ids.pB}','full','${SECRET}nota-participacion','${id(U.soundResp)}',${at(11)});
    -- solo Administración (sin equipo)
    insert into private.meeting_live_events(meeting_id,request_id,command,expected_version,actor_user_id,at) values
      ('${ids.meeting}','${id(700)}','start',1,'${id(U.admin)}',${at(12)});
    insert into private.live_control_events(meeting_id,user_id,action,at) values('${ids.meeting}','${id(U.admin)}','start',${at(13)});
    insert into private.live_change_events(meeting_id,kind,actor_user_id,summary,at) values
      ('${ids.meeting}','sent','${id(U.admin)}','{"x":"${SECRET}resumen-cambio"}',${at(14)});
    insert into private.participant_events(org_id,meeting_id,participant_id,event,actor_user_id,at,previous,next) values
      ('${org}','${ids.meeting}','${id(701)}','created','${id(U.admin)}',${at(15)},null,'{"name":"${SECRET}invitado"}');
    insert into public.account_status_events(org_id,user_id,status,actor_user_id,at) values
      ('${org}','${id(U.plain)}','suspended','${id(U.admin)}',${at(16)});
    insert into public.team_notes(id,org_id,meeting_id,author_user,body) values
      ('${ids.note}','${org}','${ids.meeting}','${id(U.musicResp)}','${SECRET}cuerpo-nota');
    insert into public.team_note_access_events(org_id,note_id,user_id,kind,reason,created_at) values
      ('${org}','${ids.note}','${id(U.musicCollab)}','lost_team','${SECRET}razon-nota',${at(17)});
    insert into public.songs(id,org_id,title) values('${ids.song}','${org}','Canción ficticia');
    insert into private.song_lyrics_history(org_id,song_id,previous_lyrics,new_lyrics,changed_by,changed_at) values
      ('${org}','${ids.song}','${SECRET}letra-vieja','${SECRET}letra-nueva','${id(U.admin)}',${at(18)});
    -- otra organización: nunca se ve desde esta
    insert into private.meeting_live_events(meeting_id,request_id,command,expected_version,actor_user_id,at) values
      ('${ids.foreignMeeting}','${id(702)}','start',1,'${id(U.foreignAdmin)}',${at(19)});
  `);
});
afterAll(async () => await w.db.close());

describe("action_history · quién lee", () => {
  it("anon no ejecuta la función", async () => {
    await expect(history(null)).rejects.toThrow(/permission denied/);
  });

  it("sin rol de Administración ni de Responsable: Forbidden", async () => {
    for (const who of [U.plain, U.viewer, U.musicCollab, U.pastor])
      await expect(history(who)).rejects.toThrow(/Forbidden/);
  });

  it("Administración de otra organización no lee esta", async () => {
    await expect(history(U.foreignAdmin)).rejects.toThrow(/Forbidden/);
    // y su propia organización no trae filas de la nuestra
    const own = await history(U.foreignAdmin, "p_limit => 100", otherOrg);
    expect(own.rows.every((r) => r.actorId !== id(U.admin))).toBe(true);
    expect(own.total).toBe(1);
  });

  it("Administración ve todas las fuentes de esta organización y ninguna ajena", async () => {
    const page = await history(U.admin, "p_limit => 100");
    const sources = new Set(page.rows.map((r) => r.source));
    expect([...sources].sort()).toEqual(
      [
        "accounts",
        "assignments",
        "faculties",
        "live",
        "lyrics",
        "notes",
        "participants",
        "participation",
        "rehearsals",
        "removals",
        "tasks",
      ].sort(),
    );
    expect(page.total).toBe(page.rows.length);
    expect(page.rows.every((r) => r.actorId !== id(U.foreignAdmin))).toBe(true);
  });

  it("el Responsable de Música ve solo filas de Música y nada sin equipo", async () => {
    const rows = await all(U.musicResp);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.teamId === w.teams.music)).toBe(true);
    expect(new Set(rows.map((r) => r.source))).toEqual(
      new Set([
        "assignments",
        "removals",
        "faculties",
        "tasks",
        "rehearsals",
        "participation",
      ]),
    );
  });

  it("el Responsable de Sonido no ve nada de Música", async () => {
    const rows = await all(U.soundResp);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.teamId === w.teams.sound)).toBe(true);
  });

  it("pedir otro equipo: Forbidden; el propio, filtra", async () => {
    await expect(
      history(U.musicResp, `p_team => '${w.teams.sound}'`),
    ).rejects.toThrow(/Forbidden/);
    const own = await history(U.musicResp, `p_team => '${w.teams.music}'`);
    expect(own.total).toBeGreaterThan(0);
    // Administración también puede filtrar por equipo
    const adm = await history(U.admin, `p_team => '${w.teams.sound}'`);
    expect(adm.rows.every((r) => r.teamId === w.teams.sound)).toBe(true);
  });
});

describe("action_history · ensayos de otro equipo", () => {
  it("un Responsable no ve filas de un ensayo privado de otro equipo aunque lleven su equipo", async () => {
    const priv = id(695);
    await w.db.exec(`
      insert into public.meetings(id,org_id,title,date,start_local_time,owner_team_id) values
        ('${priv}','${org}','Ensayo privado de Sonido',current_date+6,'10:00','${w.teams.sound}');
      insert into public.area_task_events(org_id,task_id,meeting_id,team_id,kind,actor_user_id,created_at) values
        ('${org}','${ids.task}','${priv}','${w.teams.music}','cancelled','${id(U.admin)}',${at(30)});`);
    const music = await all(U.musicResp);
    expect(music.some((r) => r.meetingId === priv)).toBe(false);
    const admin = await all(U.admin);
    expect(admin.some((r) => r.meetingId === priv)).toBe(true);
  });
});

describe("action_history · contenido privado", () => {
  it("ninguna respuesta lleva texto de notas, motivos, letras, resúmenes ni invitados", async () => {
    for (const who of [U.admin, U.musicResp, U.soundResp]) {
      const text = JSON.stringify(await all(who));
      expect(text).not.toContain(SECRET);
    }
  });
});

describe("action_history · filtros y paginado", () => {
  it("ordena de la más reciente a la más antigua y pagina con total estable", async () => {
    const first = await history(U.admin, "p_limit => 5, p_offset => 0");
    const second = await history(U.admin, "p_limit => 5, p_offset => 5");
    expect(first.rows).toHaveLength(5);
    expect(first.total).toBe(second.total);
    const ats = [...first.rows, ...second.rows].map((r) => Date.parse(r.at));
    expect(ats).toEqual([...ats].sort((a, b) => b - a));
    expect(
      new Set([...first.rows, ...second.rows].map((r) => JSON.stringify(r)))
        .size,
    ).toBe(10);
  });

  it("filtra por fuente, por autor y por fechas", async () => {
    const live = await history(U.admin, "p_source => 'live'");
    expect(live.total).toBe(3);
    expect(live.rows.every((r) => r.source === "live")).toBe(true);
    const byActor = await history(U.admin, `p_actor => '${id(U.soundResp)}'`);
    expect(byActor.rows.every((r) => r.actorId === id(U.soundResp))).toBe(true);
    expect(byActor.total).toBeGreaterThan(0);
    const window = await history(
      U.admin,
      `p_from => ${at(5)}, p_to => ${at(8)}`,
    );
    expect(window.rows.map((r) => r.source).sort()).toEqual(
      ["faculties", "faculties", "tasks", "tasks"].sort(),
    );
  });

  it("filtra por una lista de fuentes y cuenta solo esas", async () => {
    const live = await history(U.admin, "p_source => 'live'");
    const tasks = await history(U.admin, "p_source => 'tasks'");
    const both = await history(U.admin, "p_source => 'live,tasks'");
    expect(both.total).toBe(live.total + tasks.total);
    expect(both.rows.every((r) => ["live", "tasks"].includes(r.source))).toBe(
      true,
    );
    // Un tipo desconocido en la lista no suma ni rompe.
    const odd = await history(U.admin, "p_source => 'live,nope'");
    expect(odd.total).toBe(live.total);
  });

  it("limita el tamaño de página a 100 y no acepta valores negativos", async () => {
    const big = await history(U.admin, "p_limit => 100000");
    expect(big.rows.length).toBeLessThanOrEqual(100);
    const neg = await history(U.admin, "p_limit => -5, p_offset => -3");
    expect(neg.rows.length).toBeGreaterThan(0);
  });

  it("devuelve el nombre del autor", async () => {
    const rows = await all(U.admin);
    expect(rows.find((r) => r.actorId === id(U.admin))?.actorName).toBe(
      "Admin Ficticio",
    );
  });
});

const EVENT_TABLES = [
  "public.assignment_events",
  "public.team_member_removals",
  "private.member_faculty_events",
  "public.area_task_events",
  "public.rehearsal_invitation_events",
  "private.participation_events",
  "private.meeting_live_events",
  "private.live_control_events",
  "private.live_change_events",
  "private.participant_events",
  "public.account_status_events",
  "public.team_note_access_events",
  "private.song_lyrics_history",
];

describe("historial de solo lectura (P16)", () => {
  const count = async () =>
    Object.fromEntries(
      await Promise.all(
        EVENT_TABLES.map(async (t) => [
          t,
          Number(
            (await w.db.query<{ n: string }>(`select count(*) n from ${t}`))
              .rows[0].n,
          ),
        ]),
      ),
    );

  it("ningún rol borra ni edita registros del historial (tampoco Administración)", async () => {
    const before = await count();
    for (const who of [U.admin, U.musicResp, U.soundResp, U.plain, null]) {
      for (const table of EVENT_TABLES) {
        for (const stmt of [
          `delete from ${table}`,
          `update ${table} set org_id = org_id`,
          `truncate ${table}`,
        ]) {
          try {
            await w.as(who, stmt);
          } catch {
            /* permiso denegado: lo esperado */
          }
        }
      }
    }
    expect(await count()).toEqual(before);
  });

  it("ninguna función pública borra de las tablas del historial", async () => {
    const bare = EVENT_TABLES.map((t) => t.split(".")[1]);
    const fns = (
      await w.db.query<{ name: string; src: string }>(
        `select p.proname name, p.prosrc src from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private')`,
      )
    ).rows;
    const offenders = fns.filter((f) =>
      bare.some((t) =>
        new RegExp(
          `delete\\s+from\\s+(public\\.|private\\.)?${t}\\b`,
          "i",
        ).test(f.src),
      ),
    );
    // Única excepción (propietario, 12/12/2026; DECISIONS): «Deshacer» de lo
    // que la app cargó sola en un borrador nunca publicado.
    expect(offenders.map((f) => f.name)).toEqual(["undo_auto_load"]);
  });

  it("la función del historial no tiene ninguna variante de borrado", async () => {
    const names = (
      await w.db.query<{ name: string }>(
        `select p.proname name from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname ~* '(history|audit).*(delete|purge|prune|clear)|(delete|purge|prune|clear).*(history|audit)'`,
      )
    ).rows;
    expect(names).toEqual([]);
  });
});
