import { World, U, id, org } from "./access-world";

// E18 fixture on top of the access world: people linked to accounts, a
// published meeting in the future, and small helpers for tasks and notices.
// Fictitious data only.
export { U, id, org };
export const P = {
  musicCollab: id(600),
  soundCollab: id(601),
  plain: id(602),
  musicResp: id(603),
  noAccount: id(604),
} as const;
export const meeting = id(700);

/** `stopBefore`: see `World.create` (`w.applyFrom` adds the migrations held back). */
export async function e18World(stopBefore?: string) {
  const w = await World.create(0, stopBefore);
  const { music, sound, program } = w.teams;
  await w.save(U.programResp, null, [{ team: program, level: "responsible" }]);
  await w.save(U.musicResp, null, [{ team: music, level: "responsible" }]);
  await w.save(U.musicCollab, null, [{ team: music, level: "collaborator" }]);
  await w.save(U.soundResp, null, [{ team: sound, level: "responsible" }]);
  await w.save(U.soundCollab, null, [{ team: sound, level: "collaborator" }]);
  await w.db.exec(`
    insert into public.people(id,org_id,first_name,last_name) values
      ('${P.musicCollab}','${org}','Sofía','Demo'),('${P.soundCollab}','${org}','Luis','Demo'),
      ('${P.plain}','${org}','Ana','Demo'),('${P.musicResp}','${org}','Marta','Demo'),
      ('${P.noAccount}','${org}','Pedro','Sin cuenta');
    update public.profiles set person_id='${P.musicCollab}',org_id='${org}' where user_id='${id(U.musicCollab)}';
    update public.profiles set person_id='${P.soundCollab}',org_id='${org}' where user_id='${id(U.soundCollab)}';
    update public.profiles set person_id='${P.plain}',org_id='${org}' where user_id='${id(U.plain)}';
    update public.profiles set person_id='${P.musicResp}',org_id='${org}' where user_id='${id(U.musicResp)}';
    insert into public.team_memberships(org_id,team_id,person_id) values
      ('${org}','${music}','${P.musicCollab}'),('${org}','${music}','${P.musicResp}'),
      ('${org}','${music}','${P.noAccount}'),('${org}','${sound}','${P.soundCollab}');
    insert into public.meetings(id,org_id,title,date,start_local_time)
      values('${meeting}','${org}','Domingo 1',current_date+14,'10:00');
    insert into public.meeting_revisions(id,org_id,meeting_id,revision,created_by,scheduled_start,title,local_date,start_local_time,published_at)
      values('${id(701)}','${org}','${meeting}',1,'${id(U.admin)}',now()+interval '14 days','Domingo 1',current_date+14,'10:00',now());
    update public.meetings set published_revision_id='${id(701)}',draft_revision_id=null,status='published' where id='${meeting}';`);

  const outcome = (who: number | null, sql: string) =>
    w.as(who, sql).then(
      () => "ALLOWED",
      (e: Error) => e.message,
    );
  const rows = async (who: number | null, sql: string) =>
    (await w.as(who, sql)).rows;
  /** Creates a task through the public RPC as the Responsable of `team`. */
  const task = async (
    team: string,
    title: string,
    people: string[] = [],
    responsible: string | null = null,
    by: number = U.admin,
  ) =>
    (
      await w.as<{ id: string }>(
        by,
        `select public.save_area_task('${meeting}','${team}',null,'${title}',null,true,'${JSON.stringify(people)}'::jsonb,${responsible ? `'${responsible}'` : "null"}) as id`,
      )
    ).rows[0].id;
  const notices = async (user: number, kind?: string) =>
    (
      await w.db.query<{ kind: string; payload_json: Record<string, string> }>(
        `select kind::text, payload_json from public.assignment_notifications where user_id='${id(user)}'${kind ? ` and kind::text='${kind}'` : ""} order by created_at, id`,
      )
    ).rows;
  const status = async (taskId: string) =>
    (
      await w.db.query<{ status: string }>(
        `select status from public.area_tasks where id='${taskId}'`,
      )
    ).rows[0]?.status;
  return { w, outcome, rows, task, notices, status, teams: w.teams };
}
