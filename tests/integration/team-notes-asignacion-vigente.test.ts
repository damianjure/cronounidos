import { afterAll, beforeAll, expect, it } from "vitest";
import {
  Db,
  U,
  as,
  createWorld,
  id,
  meeting,
  org,
  sound,
} from "../helpers/music-fixture";

// Nota de equipo ligada a una reunión (recorrido 19/12/2026, hallazgo 9): la
// lee quien tiene una asignación vigente y no rechazada con ese equipo, no solo
// quien ya confirmó. Esta base lleva TODAS las migraciones; `team-notes.test.ts`
// corre sobre la ventana anterior a la limpieza de Producción.
let db: Db;
beforeAll(async () => {
  db = await createWorld();
  await db.exec(
    `update public.meeting_revisions set published_at=now() where meeting_id='${meeting}'; update public.meetings set published_revision_id=(select id from public.meeting_revisions where meeting_id='${meeting}' limit 1) where id='${meeting}'`,
  );
});
afterAll(async () => await db.close());
const setStatus = (status: string) =>
  db.exec(
    `update public.assignments set status='${status}' where meeting_id='${meeting}'`,
  );
const canOpen = async (user: number, note: string) => {
  try {
    return (
      (await as(db, user, `select public.open_team_note('${note}') as n`))
        .rows[0].n != null
    );
  } catch {
    return false;
  }
};

it("pending and «Aún no lo sé» read the note; «No puedo» does not", async () => {
  const note = (
    await as(
      db,
      U.musicCollab,
      `select public.create_team_note('${org}','${meeting}',array['${sound}']::uuid[],array[]::uuid[],'Ensayamos el jueves') as id`,
    )
  ).rows[0].id as string;
  await setStatus("confirmed");
  expect(await canOpen(U.assigned, note)).toBe(true);
  await setStatus("pending");
  expect(await canOpen(U.assigned, note)).toBe(true);
  await setStatus("unsure");
  expect(await canOpen(U.assigned, note)).toBe(true);
  // Someone with no assignment in the meeting still does not read it…
  expect(await canOpen(U.streamCollab, note)).toBe(false);
  // …except the Responsable of that team (owner, 29/12/2026).
  expect(await canOpen(U.soundResp, note)).toBe(true);
  await setStatus("unavailable");
  expect(await canOpen(U.assigned, note)).toBe(false);
  // Declining and answering again brings the note back.
  await setStatus("pending");
  expect(await canOpen(U.assigned, note)).toBe(true);
});

it("declining takes the notice away and answering again brings it back once", async () => {
  await setStatus("pending");
  const note = (
    await as(
      db,
      U.musicCollab,
      `select public.create_team_note('${org}','${meeting}',array['${sound}']::uuid[],array[]::uuid[],'Otra nota') as id`,
    )
  ).rows[0].id as string;
  const notices = async () =>
    (
      await db.query<{ c: number }>(
        `select count(*)::int c from public.assignment_notifications where user_id='${id(U.assigned)}' and kind='note_received' and payload_json->>'noteId'='${note}'`,
      )
    ).rows[0].c;
  expect(await notices()).toBe(1);
  await setStatus("unavailable");
  expect(await notices()).toBe(0);
  await setStatus("pending");
  expect(await notices()).toBe(1);
  await setStatus("confirmed");
  expect(await notices()).toBe(1);
});
