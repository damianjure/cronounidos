import { beforeAll, afterAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { migratedDb } from "./support/migrated-db";
// Etapa 11: inventario de listados. Una hija con título testigo no puede aparecer
// como reunión aparte; y todo lector org-wide de `meetings` debe llevar el criterio
// `parent_meeting_id` o estar clasificado aquí con su motivo.
let db: PGlite;
const id = (n: number) =>
  `98100000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const org = id(100),
  admin = id(1),
  pAna = id(400),
  main = id(300),
  mainRev = id(310),
  childId = id(301),
  childRev = id(311);
const WITNESS = "Testigo-Hija-Visible";
// Org-wide readers of `meetings` WITHOUT the parent criterion, reviewed by hand.
// Anything new that reads meetings org-wide and is not here (or guarded) fails.
const REVIEWED_UNGUARDED: Record<string, string> = {
  "public.confirmation_meetings":
    "deber de la persona: sus propias confirmaciones, también de la hija",
  "public.my_assignment_calendar":
    "deber de la persona: sus propias asignaciones, también de la hija",
  "private.calendar_person_assignments":
    "deber de la persona: las asignaciones propias del feed (sin sesión), también de la hija (5.3)",
  "public.my_open_tasks":
    "deber de la persona: sus propias tareas asignadas, también de la hija (R-15)",
  "public.my_feedback_requests":
    "deber de la persona: feedback propio por programa (S2)",
  "public.my_participation_count":
    "deber de la persona: cuenta sus propias participaciones del año, por programa, igual que la lista de fechas (29/11)",
  "public.my_rehearsal_invitations":
    "ensayos de equipo (owner_team_id), nunca hijas",
  "public.list_pending_reviews":
    "revisión de publicación por programa: cada hija se revisa por sí misma",
  "public.list_requests":
    "pedidos entre equipos; la reunión es solo contexto del pedido",
  "public.list_team_notes":
    "notas dirigidas; la reunión es solo contexto de la nota, filtrada por rehearsal_audience",
  "public.remove_team_member":
    "retira a una persona de su equipo en todos los programas: sus asignaciones futuras del equipo no dependen de la hija",
  "public.account_deletion_preview":
    "cuenta las asignaciones futuras de una persona, en todos los programas; no lista reuniones",
  "private.can_view_directory_person":
    "directorio de nombres: comparte reunión con una asignación propia, de cualquier programa de la misma reunión",
  "public.timing_report":
    "informe de tiempos por programa cerrado (S2: cierre propio)",
  "private.staffing_slots":
    "conflictos de la etapa 4: debe comparar todos los programas",
  "private.backfill_general_indications": "migración de datos, no un listado",
  "private.send_assignment_reminders":
    "avisos al asignado de su propio programa",
  "private.send_planner_unsure_notices":
    "avisos a planificación de la asignación de su propio programa (misma regla que send_assignment_reminders)",
  "private.dispatch_lyrics_reminders":
    "recordatorio del repertorio de cada reunión, también de la hija: el repertorio pertenece a la reunión concreta",
  "private.meetings_with_song":
    "reuniones que tienen una canción, para avisar que cambió su letra o su título: cada programa, hija incluida, tiene su propia lista; no la ejecuta ningún cliente",
  "private.dispatch_meeting_reminders":
    "correo de la víspera a cada asignado de su propio programa, también de la hija: lugar y compañeros salen de esa misma reunión publicada",
  "private.dispatch_no_answer_mails":
    "correo a quien no respondió su propia asignación, también de la hija (misma regla que send_assignment_reminders)",
  "private.dispatch_week_mails":
    "resumen de los lunes a cada persona con algo esa semana, de cualquier programa, también la hija: lugares y tareas salen de cada reunión publicada y su fecha, sin depender del programa (misma regla que dispatch_meeting_reminders)",
  "private.review_mail_open":
    "no lista reuniones: dice si el envío a revisión o la devolución de UN programa sigue vigente para esa persona; cada hija se revisa por sí misma",
  "private.team_published_mail_open":
    "no lista reuniones: dice si el aviso de UNA reunión y equipo sigue vigente para esa persona, también de la hija",
  "public.list_left_posts":
    "los puestos que nombran mis propios avisos «dejó el equipo», también los de una hija: cada reunión pasa por revision_visible, que mira parent_meeting_id",
  "private.expire_team_left_notices":
    "no lista reuniones: retira el aviso «dejó el equipo» cuando cerraron todas las reuniones que nombra, también las hijas",
  "private.send_team_pending_notices":
    "aviso al Responsable de quién no respondió en su equipo, por programa publicado, también la hija: los lugares son de esa reunión concreta (misma regla que send_assignment_reminders)",
  "private.team_pending_mail_open":
    "no lista reuniones: dice si el aviso de UNA reunión, equipo y fecha sigue vigente para esa persona, también de la hija",
  "private.team_cancelled_mail_open":
    "no lista reuniones: dice si la cancelación de UNA reunión sigue vigente para esa persona, también de la hija",
  "private.prune_request_notices":
    "no lista reuniones: borra los avisos de pedidos que su dueño ya no puede leer; las respuestas, solo las de ensayos de equipo (owner_team_id), nunca hijas",
  "private.dispatch_task_reminders":
    "avisos a las personas de una tarea: la fecha de la tarea no depende del programa de la reunión",
  "public.remove_unavailability":
    "carga a quien había dicho «puedo» en las reuniones de los días de la ausencia, de cualquier programa (el puesto ya pertenece a una reunión concreta)",
  "public.set_day_answers":
    "igual que remove_unavailability: carga a quien había dicho «puedo» en las reuniones de los días que dejan de ser «no puedo», de cualquier programa (el puesto ya pertenece a una reunión concreta)",
  "public.respond_availability":
    "asigna a quien dijo «puedo» al puesto libre de su función en las reuniones de ese día, de cualquier programa (el puesto ya pertenece a una reunión concreta)",
  "private.has_team_post":
    "no lista reuniones: dice sí o no, si la persona ya tiene puesto con ese equipo ese día, en cualquier programa (la regla que respond_availability repetía)",
  "public.team_day_posts":
    "la misma regla que private.has_team_post: persona, día y función del propio equipo, sin título ni id de la reunión, de cualquier programa",
  "public.team_asked_days":
    "no lista reuniones: el día de la reunión por la que se preguntó, y request_availability nunca liga una hija",
  "public.my_live_replacement_proposals":
    "propuestas dirigidas a la propia persona, en cualquier programa de la reunión",
  "public.meeting_time_overlaps":
    "aviso al crear: reuniones del mismo día en cualquier programa que ocupan ese horario",
  "private.message_used_elsewhere":
    "solo responde sí o no: busca el mensaje también en la hija, para no dejar cambiarlo si se usa ahí",
  "private.live_topic_readable": "autoriza un tópico por id",
  "public.my_mentioned_feedback":
    "feedback propio por programa: la persona lee lo que la mencionó, también de la hija (E20)",
  "public.list_advance_repertoires":
    "repertorios por adelantado: la reunión es solo contexto del pedido (E20 T8)",
  "public.list_my_open_posts":
    "puestos pedidos al equipo de quien mira: el puesto pertenece a una reunión concreta, también de la hija, y lleva a su pantalla de Personas",
  "public.live_replacements_to_choose":
    "puestos que alguien dejó en vivo, para quien elige el reemplazo en su equipo: el puesto pertenece a una reunión concreta, también de la hija, y lleva a su pantalla de Personas (misma regla que list_my_open_posts)",
  "private.advance_candidates":
    "candidatas a recibir un repertorio por adelantado: cada programa, hija incluida, tiene su propio repertorio (E20 T8)",
};
async function as(n: number | null, sql: string) {
  await db.exec(
    `set role ${n === null ? "anon" : "authenticated"};select set_config('request.jwt.claim.sub','${n === null ? "" : id(n)}',false)`,
  );
  try {
    return await db.query(sql);
  } finally {
    await db.exec("reset role");
  }
}
beforeAll(async () => {
  db = await migratedDb(
    `create role service_role nologin;create role supabase_realtime_admin nologin;create role anon nologin;create role authenticated nologin;create schema auth;create table auth.users(id uuid primary key,email text default 'ficticio@example.invalid',raw_user_meta_data jsonb not null default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`,
  );
  await db.exec(`insert into public.organizations(id,name,slug) values('${org}','Inventario','inv-a');
insert into auth.users(id) values('${admin}');
update public.profiles set approved_at=now();
insert into public.memberships(org_id,user_id,status) values('${org}','${admin}','approved');
insert into public.people(id,org_id,first_name,last_name) values('${pAna}','${org}','Ana','Ficticia');
update public.profiles set person_id='${pAna}',org_id='${org}' where user_id='${admin}';
insert into public.permission_grants(org_id,subject_user_id,permission,team_id) select '${org}','${admin}',p::public.permission_action,null from unnest(array['administer','plan','read_agenda','read_content','read_people','assign','edit_schedule']) p;
insert into public.meetings(id,org_id,title,date,start_local_time) values('${main}','${org}','Domingo',current_date+3,'10:00');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${mainRev}','${org}','${main}',1,'${admin}',now()+interval '3 days','Domingo',current_date+3,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,name,kind,visibility,duration_seconds,sort_order) values('${id(320)}','${org}','${mainRev}','Alabanza','activity','public',600,1);
update public.meeting_revisions set published_at=now() where id='${mainRev}';
update public.meetings set published_revision_id='${mainRev}',status='published' where id='${main}';
insert into public.meetings(id,org_id,title,date,start_local_time,parent_meeting_id) values('${childId}','${org}','${WITNESS}',current_date+3,'10:00','${main}');
insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time) values('${childRev}','${org}','${childId}',1,'${admin}',now()+interval '3 days','${WITNESS}',current_date+3,'10:00');
insert into public.meeting_blocks(id,org_id,revision_id,name,kind,visibility,duration_seconds,sort_order) values('${id(321)}','${org}','${childRev}','${WITNESS}','activity','public',600,1);
update public.meeting_revisions set published_at=now() where id='${childRev}';
update public.meetings set published_revision_id='${childRev}',status='published' where id='${childId}';`);
}, 120000);
afterAll(async () => await db.close());

it("todo lector org-wide de meetings lleva el criterio de hija o está clasificado", async () => {
  const rows = (
    await db.query<{
      sig: string;
    }>(`select n.nspname||'.'||p.proname sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','private') and p.prokind='f' and p.prorettype <> 'trigger'::regtype and p.prosrc ~* '(from|join) +(public\\.)?meetings\\M' and p.prosrc !~ 'parent_meeting_id'
    and pg_get_function_arguments(p.oid) !~* '(meeting|revision|block|note|assignment|request|swap|position|template|invitation|task|material|series|participant|link|source)'
    order by 1`)
  ).rows.map((r) => r.sig);
  const unclassified = rows.filter((s) => !(s in REVIEWED_UNGUARDED));
  expect(
    unclassified,
    "listados nuevos sin criterio parent_meeting_id",
  ).toEqual([]);
  const stale = Object.keys(REVIEWED_UNGUARDED).filter(
    (s) => !rows.includes(s),
  );
  expect(stale, "entradas clasificadas que ya no aplican").toEqual([]);
});
it("la vista meeting_list excluye las hijas", async () => {
  const v = (
    await db.query<{ d: string }>(
      `select definition d from pg_views where schemaname='public' and viewname='meeting_list'`,
    )
  ).rows[0].d;
  expect(v).toMatch(/parent_meeting_id IS NULL/i);
});
it("con una hija testigo, ningún listado de la organización la devuelve como reunión aparte", async () => {
  const fns = (
    await db.query<{
      sig: string;
      n: string;
      a: string;
    }>(`select p.proname n, pg_get_function_identity_arguments(p.oid) a, p.proname sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prokind='f' and p.prosrc ~ 'parent_meeting_id' and pg_get_function_identity_arguments(p.oid) in ('p_org uuid','')`)
  ).rows;
  expect(fns.length).toBeGreaterThan(2);
  for (const f of fns) {
    if (f.n === "create_parallel_program" || f.n === "parallel_programs")
      continue;
    const call = f.a ? `public.${f.n}('${org}')` : `public.${f.n}()`;
    const out = await as(1, `select to_jsonb(t) j from ${call} t`)
      .catch(async () => as(1, `select to_jsonb(${call}) j`))
      .catch(() => ({ rows: [] }));
    expect(JSON.stringify(out.rows), f.n).not.toContain(WITNESS);
  }
  expect(
    JSON.stringify((await as(1, `select * from public.meeting_list`)).rows),
  ).not.toContain(WITNESS);
  expect(
    JSON.stringify(
      (await as(null, `select * from public.public_agenda('${childId}')`)).rows,
    ),
  ).not.toContain(WITNESS);
  expect(
    JSON.stringify(
      (await as(null, `select * from public.public_now('${childId}')`)).rows,
    ),
  ).not.toContain(WITNESS);
});
it("abrir por id sigue funcionando para quien planifica", async () => {
  expect(
    (await as(1, `select title from public.meetings where id='${childId}'`))
      .rows,
  ).toEqual([{ title: WITNESS }]);
});
