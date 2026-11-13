import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { e18World, U, org } from "../helpers/e18-world";

// E19 T7/T8 (S7): series by name (found case-insensitively, renamed as a
// whole only by someone who sees every meeting of it) and their numbering.
// P13: the public agenda shows neither the series name nor its number.
type World = Awaited<ReturnType<typeof e18World>>;
let t: World;
beforeAll(async () => {
  t = await e18World();
});
afterAll(async () => t.w.db.close());

const meta = (date: string, seriesId: string | null, time = "10:00") =>
  JSON.stringify({
    title: "Reunión de serie",
    date,
    startLocalTime: time,
    timezone: "America/Argentina/Buenos_Aires",
    meetingTypeId: null,
    seriesId,
  });
const serie = async (who: number, name: string) =>
  (
    await t.w.as<{ id: string }>(
      who,
      `select public.find_or_create_series('${org}','${name}') as id`,
    )
  ).rows[0].id;
const meeting = async (series: string | null, date: string, time = "10:00") =>
  (
    await t.w.as<{ r: { meetingId: string } }>(
      U.admin,
      `select public.create_editor_meeting('${org}','${meta(date, series, time)}'::jsonb,null) r`,
    )
  ).rows[0].r.meetingId;
const numbers = async (series: string) =>
  (
    await t.w.db.query<{ date: string; n: number | null }>(
      `select date::text, series_number n from public.meetings where series_id='${series}' order by date, start_local_time, id`,
    )
  ).rows.map((r) => [r.date, r.n]);
// «finished» needs a published revision (existing guard): publish through the
// public RPC first, then close the meeting the way the live console would.
const setStatus = async (id: string, status: string) => {
  if (status === "finished") {
    const m = (
      await t.w.db.query<{
        date: string;
        time: string;
        series: string | null;
        version: number;
      }>(
        `select date::text, start_local_time::text time, series_id series, version from public.meetings where id='${id}'`,
      )
    ).rows[0];
    await t.w.as(
      U.admin,
      `select public.publish_editor_snapshot('${id}',${m.version},'${meta(m.date, m.series, m.time.slice(0, 5))}'::jsonb,'[]'::jsonb)`,
    );
  }
  await t.w.db.exec(
    `update public.meetings set status='${status}' where id='${id}'`,
  );
};

describe("series by name", () => {
  it("finds an existing series ignoring case and spaces, creates otherwise", async () => {
    const a = await serie(U.admin, "Fe en acción");
    expect(await serie(U.programResp, "  FE EN ACCIÓN ")).toBe(a);
    expect(await serie(U.admin, "Otra serie")).not.toBe(a);
    expect(
      await t.outcome(
        U.plain,
        `select public.find_or_create_series('${org}','Intrusa')`,
      ),
    ).toMatch(/Forbidden/);
    await expect(serie(U.admin, " ")).rejects.toThrow(/Invalid series name/);
    // never merges or duplicates: still one row for that name
    expect(
      (
        await t.w.db.query(
          `select 1 from public.series where lower(btrim(title))='fe en acción'`,
        )
      ).rows,
    ).toHaveLength(1);
  });

  it("renames the whole series, with the confirmed count, when every meeting is visible", async () => {
    const s = await serie(U.admin, "Serie a renombrar");
    await meeting(s, "2031-02-02");
    const done = await meeting(s, "2031-02-09");
    await setStatus(done, "finished");
    const summary = (
      await t.rows(U.programResp, `select public.series_summary('${s}') r`)
    )[0].r as { count: number; canRename: boolean };
    expect(summary).toMatchObject({ count: 2, canRename: true });
    expect(
      await t.outcome(
        U.programResp,
        `select public.rename_series('${s}','Nueva serie',3)`,
      ),
    ).toMatch(/Series changed/);
    await t.w.as(
      U.programResp,
      `select public.rename_series('${s}','Nueva serie',2)`,
    );
    expect(
      (
        await t.w.db.query<{ title: string }>(
          `select title from public.series where id='${s}'`,
        )
      ).rows[0].title,
    ).toBe("Nueva serie");
    // The finished meeting keeps pointing at the same series: its revisions are untouched.
    expect(
      (
        await t.w.db.query(
          `select 1 from public.meetings where series_id='${s}' and status='finished'`,
        )
      ).rows,
    ).toHaveLength(1);
  });

  it("someone who cannot see every meeting of the series cannot rename it, and learns nothing about the hidden ones", async () => {
    const s = await serie(U.admin, "Serie con ensayo privado");
    await meeting(s, "2031-03-02");
    const hidden = await meeting(s, "2031-03-09");
    await t.w.db.exec(
      `update public.meetings set owner_team_id='${t.teams.sound}' where id='${hidden}'`,
    );
    const seen = (
      await t.rows(U.programResp, `select public.series_summary('${s}') r`)
    )[0].r as { count: number; canRename: boolean };
    expect(seen.canRename).toBe(false);
    expect(seen.count).toBe(1);
    expect(
      await t.outcome(
        U.programResp,
        `select public.rename_series('${s}','Robada',1)`,
      ),
    ).toMatch(/Series has private meetings/);
    expect(
      (
        await t.w.db.query<{ title: string }>(
          `select title from public.series where id='${s}'`,
        )
      ).rows[0].title,
    ).toBe("Serie con ensayo privado");
  });

  it("people without planning rights cannot rename or archive", async () => {
    const s = await serie(U.admin, "Serie protegida");
    expect(
      await t.outcome(U.plain, `select public.rename_series('${s}','X',0)`),
    ).toMatch(/Forbidden/);
    expect(
      await t.outcome(
        U.plain,
        `select public.set_series_archived('${s}',true)`,
      ),
    ).toMatch(/Forbidden/);
    expect(
      await t.outcome(
        U.foreignAdmin,
        `select public.rename_series('${s}','X',0)`,
      ),
    ).toMatch(/Forbidden/);
  });

  it("an archived series is kept, and naming it again asks to reactivate instead of duplicating", async () => {
    const s = await serie(U.admin, "Serie archivada");
    await t.w.as(U.admin, `select public.set_series_archived('${s}',true)`);
    expect(
      await t.outcome(
        U.admin,
        `select public.find_or_create_series('${org}','serie archivada')`,
      ),
    ).toMatch(/Series archived/);
    await t.w.as(U.admin, `select public.set_series_archived('${s}',false)`);
    expect(await serie(U.admin, "serie archivada")).toBe(s);
  });
});

describe("series numbering", () => {
  it("numbers meetings by date and time, then renumbers the future ones from the last finished", async () => {
    const s = await serie(U.admin, "Serie numerada");
    const a = await meeting(s, "2032-01-04");
    await meeting(s, "2032-01-11");
    await meeting(s, "2032-01-25");
    expect(await numbers(s)).toEqual([
      ["2032-01-04", 1],
      ["2032-01-11", 2],
      ["2032-01-25", 3],
    ]);
    await setStatus(a, "finished");
    // A future meeting between the 2nd and 3rd renumbers the later ones only.
    await meeting(s, "2032-01-18");
    expect(await numbers(s)).toEqual([
      ["2032-01-04", 1],
      ["2032-01-11", 2],
      ["2032-01-18", 3],
      ["2032-01-25", 4],
    ]);
  });

  it("a finished meeting keeps its number when something earlier changes", async () => {
    const s = await serie(U.admin, "Serie histórica");
    const a = await meeting(s, "2032-03-07");
    const b = await meeting(s, "2032-03-14");
    await meeting(s, "2032-03-21");
    await setStatus(a, "finished");
    await setStatus(b, "finished");
    // An insertion dated before the last finished one is the exceptional case:
    // it gets no number and nothing already numbered changes.
    await meeting(s, "2032-03-01");
    expect(await numbers(s)).toEqual([
      ["2032-03-01", null],
      ["2032-03-07", 1],
      ["2032-03-14", 2],
      ["2032-03-21", 3],
    ]);
  });

  it("cancelling closes the gap; moving a date reorders; changing series renumbers both", async () => {
    const s = await serie(U.admin, "Serie móvil");
    const other = await serie(U.admin, "Serie destino");
    await meeting(s, "2032-05-02");
    const b = await meeting(s, "2032-05-09");
    const c = await meeting(s, "2032-05-16");
    await setStatus(b, "cancelled");
    expect(await numbers(s)).toEqual([
      ["2032-05-02", 1],
      ["2032-05-09", null],
      ["2032-05-16", 2],
    ]);
    await t.w.db.exec(
      `update public.meetings set date='2032-04-25' where id='${c}'`,
    );
    expect(await numbers(s)).toEqual([
      ["2032-04-25", 1],
      ["2032-05-02", 2],
      ["2032-05-09", null],
    ]);
    await t.w.db.exec(
      `update public.meetings set series_id='${other}' where id='${c}'`,
    );
    expect(await numbers(s)).toEqual([
      ["2032-05-02", 1],
      ["2032-05-09", null],
    ]);
    expect(await numbers(other)).toEqual([["2032-04-25", 1]]);
  });

  it("warns how many meetings would change number before confirming", async () => {
    const s = await serie(U.admin, "Serie con aviso");
    await meeting(s, "2032-07-04");
    await meeting(s, "2032-07-11");
    await meeting(s, "2032-07-18");
    const count = async (date: string) =>
      (
        await t.rows(
          U.admin,
          `select public.series_renumber_preview('${s}','${date}','10:00',null) n`,
        )
      )[0].n;
    expect(await count("2032-07-25")).toBe(0);
    expect(await count("2032-07-06")).toBe(2);
    expect(await count("2032-06-30")).toBe(3);
  });

  it("a meeting without a series has no number", async () => {
    const id = await meeting(null, "2032-09-05");
    expect(
      (
        await t.w.db.query<{ n: number | null }>(
          `select series_number n from public.meetings where id='${id}'`,
        )
      ).rows[0].n,
    ).toBeNull();
  });
});

describe("P13: the public agenda shows neither name nor number of the series", () => {
  it("anon cannot read series data and the public agenda keeps its columns", async () => {
    const s = await serie(U.admin, "Serie pública prohibida");
    const m = await meeting(s, "2032-11-07");
    expect(
      await t.outcome(null, "select series_number from public.meetings"),
    ).toMatch(/permission denied/);
    expect(await t.outcome(null, "select title from public.series")).toMatch(
      /permission denied/,
    );
    const rows = (
      await t.w.as(null, `select * from public.public_agenda('${m}')`)
    ).fields.map((f) => f.name);
    expect(rows).toEqual([
      "meeting_id",
      "activity",
      "starts_at",
      "duration_seconds",
      "timezone",
      "sort_order",
      "is_free",
    ]);
  });
});

describe("review fixes (rls-reviewer and independent verifier)", () => {
  it("series cannot be written directly: only the RPCs rename, create or archive", async () => {
    const s = await serie(U.admin, "Serie sin escritura directa");
    expect(
      await t.outcome(
        U.programResp,
        `update public.series set title='Hackeada' where id='${s}'`,
      ),
    ).toMatch(/permission denied/);
    expect(
      await t.outcome(
        U.admin,
        `insert into public.series(org_id,title) values('${org}','HACKEADA')`,
      ),
    ).toMatch(/permission denied/);
    expect(
      await t.outcome(U.admin, `delete from public.series where id='${s}'`),
    ).toMatch(/permission denied/);
    expect(
      (
        await t.w.db.query<{ title: string }>(
          `select title from public.series where id='${s}'`,
        )
      ).rows[0].title,
    ).toBe("Serie sin escritura directa");
  });

  it("an empty series can be deleted through its RPC; one with meetings cannot", async () => {
    const empty = await serie(U.admin, "Serie vacía");
    await t.w.as(
      U.programResp,
      `select public.delete_empty_series('${empty}')`,
    );
    expect(
      (await t.w.db.query(`select 1 from public.series where id='${empty}'`))
        .rows,
    ).toHaveLength(0);
    const used = await serie(U.admin, "Serie con reuniones");
    await meeting(used, "2033-04-03");
    await expect(
      t.w.as(U.admin, `select public.delete_empty_series('${used}')`),
    ).rejects.toThrow();
    expect(
      await t.outcome(U.plain, `select public.delete_empty_series('${used}')`),
    ).toMatch(/Forbidden/);
  });

  it("the preview counts only visible meetings and numbering skips team meetings", async () => {
    const s = await serie(U.admin, "Serie con ensayo oculto");
    await meeting(s, "2033-02-01");
    await meeting(s, "2033-02-08");
    const hidden = await meeting(s, "2033-02-15");
    await t.w.db.exec(
      `update public.meetings set owner_team_id='${t.teams.sound}' where id='${hidden}'`,
    );
    expect(await numbers(s)).toEqual([
      ["2033-02-01", 1],
      ["2033-02-08", 2],
      ["2033-02-15", null],
    ]);
    const preview = async (date: string) =>
      (
        await t.rows(
          U.programResp,
          `select public.series_renumber_preview('${s}','${date}','10:00',null) n`,
        )
      )[0].n;
    expect(await preview("2033-01-25")).toBe(2);
    expect(await preview("2033-02-20")).toBe(0);
  });

  it("anon and people without planning rights cannot call the series functions", async () => {
    const s = await serie(U.admin, "Serie para anon");
    for (const sql of [
      `select public.find_or_create_series('${org}','x')`,
      `select public.series_summary('${s}')`,
      `select public.rename_series('${s}','x',0)`,
      `select public.set_series_archived('${s}',true)`,
      `select public.series_renumber_preview('${s}','2033-01-01','10:00',null)`,
      `select public.delete_empty_series('${s}')`,
    ])
      expect(await t.outcome(null, sql)).toMatch(/permission denied/);
    expect(
      await t.outcome(
        U.plain,
        `select public.series_renumber_preview('${s}','2033-01-01','10:00',null)`,
      ),
    ).toMatch(/Forbidden/);
  });
});
