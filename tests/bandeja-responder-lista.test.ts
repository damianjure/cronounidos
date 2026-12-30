import { describe, expect, it } from "vitest";
import { BANDEJA_KINDS, bandejaList, type BandejaInput } from "@/lib/bandeja";

const id = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (status: "pending" | "confirmed") => ({
  id: id(900),
  status,
  respondedAt: null,
  personId: id(1),
  personName: "Alex Ejemplo",
  teamName: "Música",
  roleName: "Voz",
  activity: "Puesto de la reunión",
  history: [],
});
const meeting = (n: number, date: string, status: "pending" | "confirmed") => ({
  meetingId: id(n),
  title: `Reunión ${n}`,
  date,
  own: [row(status)],
  managesOthers: false,
});

// One of everything in the B1 table, undated things first on purpose.
const everything: BandejaInput = {
  proposals: [{ id: id(10) }],
  offers: [{ id: id(11) }],
  rehearsals: [{ invitation_id: id(12), date: "2099-03-10" }],
  responsible: [{ id: id(13) }],
  feedback: [{ id: id(14) }],
  people: [{ id: id(15) }],
  accounts: [{ userId: id(16) }],
  accountReviews: [{ userId: id(17) }],
  meetings: [meeting(20, "2099-03-03", "pending")],
  availability: [{ team_id: id(21), date: "2099-03-17" }],
  asks: [{ meeting_id: id(22), date: "2099-03-24" }],
  requests: [{ id: id(23), date: "2099-03-31" }],
  reviews: [{ meetingId: id(24), date: "2099-04-07" }],
  returned: [{ meetingId: id(25), date: "2099-04-14" }],
  gaps: [{ meetingId: id(26), teamId: id(27), date: "2099-04-21" }],
  swaps: [{ notice: { id: id(28) }, date: "2099-04-28" }],
  stepDowns: [{ id: id(29) }],
};

describe("bandejaList", () => {
  it("puts meeting-dated things first, nearest to farthest, then the rest", () => {
    // What a running meeting needs now goes before any date.
    const [now, ...list] = bandejaList(everything);
    expect(now.kind).toBe("vivo");
    const dated = list.filter((i) => i.date);
    expect(dated.map((i) => i.date)).toEqual(
      [...dated.map((i) => i.date)].sort(),
    );
    const firstUndated = list.findIndex((i) => !i.date);
    expect(list.slice(0, firstUndated).every((i) => i.date)).toBe(true);
    expect(list.slice(firstUndated).every((i) => !i.date)).toBe(true);
    expect(list[0]).toMatchObject({ kind: "turno", date: "2099-03-03" });
  });

  it("covers every kind of the table exactly once, with unique keys", () => {
    const list = bandejaList(everything);
    // «¿Podés el…?» comes from two readers (a team's date and a meeting's ask).
    expect([...new Set(list.map((i) => i.kind))].sort()).toEqual(
      [...BANDEJA_KINDS].sort(),
    );
    expect(list).toHaveLength(BANDEJA_KINDS.length + 1);
    expect(new Set(list.map((i) => i.key)).size).toBe(list.length);
  });

  it("leaves out what is already answered", () => {
    const list = bandejaList({
      meetings: [meeting(30, "2099-03-03", "confirmed")],
      availability: [],
    });
    expect(list).toEqual([]);
  });

  it("keeps the order of equal dates stable", () => {
    const list = bandejaList({
      requests: [
        { id: id(40), date: "2099-03-03" },
        { id: id(41), date: "2099-03-03" },
      ],
    });
    expect(list.map((i) => i.key)).toEqual([
      `pedido-${id(40)}`,
      `pedido-${id(41)}`,
    ]);
  });
});
