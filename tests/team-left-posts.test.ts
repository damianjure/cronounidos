import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { NoticeRow } from "@/components/bandeja/notice-row";
import { loadLeerData, NOTICE_ROLE } from "@/lib/bandeja-lectura";
import { MAIL_KINDS } from "@/lib/mail/kinds";
import {
  noticeLink,
  noticeText,
  parseNoticeList,
} from "@/lib/notifications/model";
import { fakeClient, ME, notice, ORG } from "./bandeja-leer-fake";

// Someone taken out of a team: one notice and one mail with every post they
// left, each with its own link. Fictitious data only.
const asg = (n: number) => `40000000-0000-4000-8000-00000000000${n}`;
const meeting = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
const post = (n: number, role: string | undefined, date: string) => ({
  assignmentId: asg(n),
  meetingId: meeting(n),
  title: "Culto",
  date,
  time: "10:00",
  ...(role ? { role } : {}),
});
const posts = [
  post(1, "Guitarra", "2099-01-04"),
  post(2, "Bajo", "2099-01-11"),
  post(3, undefined, "2099-01-18"),
];
const left = (list: unknown[] | undefined, over = {}) =>
  notice(1, "team_left_posts", {
    meeting_id: null,
    payload_json: {
      date: "2098-12-29",
      person: "Ana Ficticia",
      team: "Música",
      ...(list ? { count: list.length, posts: list } : {}),
      ...over,
    },
  });
const parsed = (raw: unknown) => parseNoticeList([raw])[0];
const href = (n: number) =>
  `/cronograma/${meeting(n)}/personas?asignar=${asg(n)}`;
const hrefs = (html: string) =>
  [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

describe("the notice", () => {
  it("only informs, and says who left which team and how many posts", () => {
    expect(NOTICE_ROLE.team_left_posts).toBe("lectura");
    expect(noticeText(parsed(left(posts)))).toEqual({
      title: "Ana Ficticia dejó el equipo Música",
      detail: "Quedaron 3 puestos sin cubrir",
    });
  });

  it("lists every post with its own link", () => {
    const html = renderToStaticMarkup(
      NoticeRow({ notice: parsed(left(posts)) }),
    );
    expect(hrefs(html)).toEqual([href(1), href(2), href(3)]);
    expect(html).toContain("Guitarra");
    expect(html).toContain("Bajo");
    expect(html).toContain("10:00");
    expect(html.match(/Ana Ficticia/g)).toHaveLength(1);
  });

  it("with one post, the whole row leads to it", () => {
    const one = parsed(left(posts.slice(0, 1)));
    expect(noticeText(one).detail).toMatch(
      /^Quedó sin cubrir: Guitarra · Culto · .*10:00$/,
    );
    expect(hrefs(renderToStaticMarkup(NoticeRow({ notice: one })))).toEqual([
      href(1),
    ]);
    expect(
      noticeLink("team_left_posts", null, null, one.payload_json)?.href,
    ).toBe(href(1));
  });

  it("with no post the reader may see, it counts none and leads nowhere", () => {
    const none = parsed(left(undefined));
    expect(noticeText(none).detail).toBe("");
    expect(hrefs(renderToStaticMarkup(NoticeRow({ notice: none })))).toEqual(
      [],
    );
  });

  it("a post the reader may not see is only in the number", () => {
    const some = parsed(left(posts.slice(0, 1), { count: 3 }));
    expect(noticeText(some).detail).toBe("Quedaron 3 puestos sin cubrir");
    const html = renderToStaticMarkup(NoticeRow({ notice: some }));
    expect(hrefs(html)).toEqual([href(1)]);
    expect(html).toContain("Puestos sin cubrir");
    const hidden = parsed(left([], { count: 1 }));
    expect(noticeText(hidden).detail).toBe("Quedó 1 puesto sin cubrir");
    expect(hrefs(renderToStaticMarkup(NoticeRow({ notice: hidden })))).toEqual(
      [],
    );
  });

  it("the posts come from what may be read now, never from the row", async () => {
    const load = async (rpc: object) =>
      loadLeerData(
        fakeClient(
          { assignment_notifications: { data: [left(posts)] } },
          { list_left_posts: rpc },
        ).client,
        ORG,
        ME,
      );
    const read = (list: unknown[]) => ({
      data: [{ noticeId: left(posts).id, posts: list }],
    });
    const one = await load(read(posts.slice(1, 2)));
    expect(one.notices[0].notice.payload_json.posts).toEqual([posts[1]]);
    expect(noticeText(one.notices[0].notice).detail).toBe(
      "Quedaron 3 puestos sin cubrir",
    );
    expect(one.failed.state).toBe(false);
    for (const bad of [{ data: null, error: { message: "x" } }, { data: 3 }]) {
      const failed = await load(bad);
      expect(failed.notices[0].notice.payload_json.posts).toEqual([]);
      expect(failed.failed.state).toBe(true);
    }
    // Nothing is asked for when there is no such notice.
    const { client, calls } = fakeClient({
      assignment_notifications: { data: [notice(9, "replacement_needed")] },
    });
    await loadLeerData(client, ORG, ME);
    expect(calls).not.toContain("rpc:list_left_posts");
  });

  it("never shows a reason, and an odd list does not hide the notice", () => {
    const raw = left(posts, { reason: "Motivo privado" });
    expect(
      renderToStaticMarkup(NoticeRow({ notice: parsed(raw) })),
    ).not.toContain("Motivo privado");
    expect(parsed(left([{ role: 3 }]))).toBeDefined();
  });

  it("the notices written before still read as they did", () => {
    expect(
      noticeText(
        parsed(
          notice(2, "replacement_needed", {
            meeting_id: null,
            payload_json: {
              title: "Buscá reemplazo en Música",
              date: "2098-12-29",
              message: "Ana dejó el equipo y quedaron 3 asignaciones.",
            },
          }),
        ),
      ).title,
    ).toBe("Buscá reemplazo en Música");
    expect(
      noticeText(
        parsed(
          notice(3, "planner_unavailable_response", {
            assignment_id: asg(1),
            payload_json: {
              title: "Culto",
              date: "2099-01-04",
              person: "Ana",
              leftTeam: true,
            },
          }),
        ),
      ).title,
    ).toBe("Ana dejó el equipo");
  });

  it("the post of a cancelled or past meeting only informs", async () => {
    const { client } = fakeClient(
      {
        assignment_notifications: { data: [left(posts)] },
        meetings: {
          data: [
            { id: meeting(1), status: "cancelled", date: "2099-01-04" },
            { id: meeting(2), status: "published", date: "2099-01-11" },
            { id: meeting(3), status: "finished", date: "2099-01-18" },
          ],
        },
      },
      { list_left_posts: { data: [{ noticeId: left(posts).id, posts }] } },
    );
    const [row] = (await loadLeerData(client, ORG, ME)).notices;
    expect(row.closed).toEqual({
      [meeting(1)]: "cancelled",
      [meeting(3)]: "past",
    });
    const html = renderToStaticMarkup(NoticeRow(row));
    expect(hrefs(html)).toEqual([href(2)]);
    expect(html).toContain("Reunión cancelada");
    expect(html).toContain("Reunión pasada");
  });
});

describe("the mail", () => {
  const origin = "https://crono.example.invalid";
  const payload = { person: "Ana Ficticia", team: "Música", posts };
  const kind = MAIL_KINDS.team_left_posts;

  it("is one, with every post and the link to each", () => {
    const { subject, text, page } = kind.render(payload, origin);
    expect(subject).toBe("Ana Ficticia dejó Música: 3 puestos sin cubrir");
    expect(page.title).toBe("Quedaron 3 puestos sin cubrir");
    expect(text).toContain("Guitarra: Domingo 4 de enero · 10:00 · Culto");
    for (const n of [1, 2, 3]) {
      expect(text).toContain(`Buscar reemplazo: ${origin}${href(n)}`);
      expect(JSON.stringify(page.blocks)).toContain(href(n));
    }
    expect(text).toContain("Te llega porque sos Responsable de Música.");
  });

  it("with one post it speaks in singular, and says why a stand-in gets it", () => {
    const one = kind.render(
      { ...payload, posts: posts.slice(0, 1), standIn: true },
      origin,
    );
    expect(one.subject).toBe("Ana Ficticia dejó Música: 1 puesto sin cubrir");
    expect(one.page.title).toBe("Quedó 1 puesto sin cubrir");
    expect(one.text).toContain("no tiene Responsable disponible");
  });

  it("refuses a payload with a reason or without posts", () => {
    expect(() => kind.render({ ...payload, reason: "x" }, origin)).toThrow();
    expect(() => kind.render({ ...payload, posts: [] }, origin)).toThrow();
  });
});
