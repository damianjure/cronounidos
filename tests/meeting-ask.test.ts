import { describe, expect, it } from "vitest";
import { assignmentMail } from "@/lib/notifications/assignment-email";
import { noticeText, parseNoticeList } from "@/lib/notifications/model";
import { askCount, askLabels, loadAskStates } from "@/lib/staffing/asks";

const id = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("Preguntar a N personas", () => {
  it("counts people, not assignments, and labels every state", () => {
    const states = [
      { assignment_id: id(1), person_id: id(9), state: "askable" as const },
      { assignment_id: id(2), person_id: id(9), state: "askable" as const },
      { assignment_id: id(3), person_id: id(8), state: "asked" as const },
      { assignment_id: id(4), person_id: id(7), state: "no_account" as const },
    ];
    expect(askCount(states)).toBe(1);
    expect([...askLabels(states).values()]).toEqual([
      "Sin preguntar",
      "Sin preguntar",
      "Esperando respuesta",
      "Sin cuenta",
    ]);
  });

  it("the notice and the mail say only the date, or also what is new", () => {
    const [notice] = parseNoticeList([
      {
        id: id(1),
        kind: "availability_asked",
        assignment_id: id(2),
        meeting_id: id(3),
        payload_json: { date: "2099-01-04" },
        created_at: "2099-01-01T00:00:00Z",
        read_at: null,
      },
    ]);
    expect(noticeText(notice).title).toMatch(/^¿Podés el .*4/);
    const message = {
      kind: "availability_asked" as const,
      meetingId: id(3),
      date: "2099-01-04",
      roles: [],
    };
    const first = assignmentMail(message, "https://x.invalid");
    expect(first.subject).toBe("¿Podés el domingo, 4 de enero?");
    expect(first.text).not.toContain("Es por");
    expect(
      assignmentMail({ ...message, roles: ["Bienvenida"] }, "https://x.invalid")
        .text,
    ).toContain("Es por: Bienvenida.");
  });
});

describe("loadAskStates", () => {
  const client = (answer: unknown) =>
    ({ rpc: async () => answer }) as unknown as Parameters<
      typeof loadAskStates
    >[0];
  it("tells a failed read from nobody left to ask", async () => {
    expect(await loadAskStates(client({ data: [], error: null }), "m")).toEqual(
      [],
    );
    expect(
      await loadAskStates(client({ data: null, error: { message: "x" } }), "m"),
    ).toBeNull();
  });
});
