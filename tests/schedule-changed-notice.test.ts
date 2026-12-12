import { describe, expect, it } from "vitest";
import { noticeText, parseNoticeList } from "@/lib/notifications/model";

const notice = (payload: Record<string, unknown>) =>
  parseNoticeList([
    {
      id: "6f1f5d0e-7b8e-4c52-9d3e-1b2f3a4b5c6d",
      kind: "schedule_changed",
      assignment_id: "6f1f5d0e-7b8e-4c52-9d3e-1b2f3a4b5c6e",
      meeting_id: "6f1f5d0e-7b8e-4c52-9d3e-1b2f3a4b5c6f",
      payload_json: {
        title: "Reunión de domingo",
        date: "2026-12-27",
        time: "10:00",
        ...payload,
      },
      created_at: "2026-12-09T10:00:00Z",
      read_at: null,
    },
  ])[0];

describe("aviso «Cambió el horario»", () => {
  it("does not say «antes» when only the duration changed", () => {
    const text = noticeText(
      notice({
        previousDate: "2026-12-27",
        previousTime: "10:00",
        previousDurationMin: 10,
        durationMin: 15,
      }),
    );
    expect(text.detail).not.toContain("antes");
    expect(text.title).not.toContain("horario");
    expect(text.detail).toContain("Duración: de 10 a 15 min");
  });
  it("still shows «Ahora … (antes …)» for a real time change", () => {
    const text = noticeText(
      notice({ previousDate: "2026-12-27", previousTime: "09:00" }),
    );
    expect(text.title).toContain("Cambió el horario");
    expect(text.detail).toMatch(/Ahora .*10:00 \(antes .*09:00\)/);
  });
  it("says «la fecha» when the meeting went to another day", () => {
    const text = noticeText(
      notice({ previousDate: "2026-12-20", previousTime: "10:00" }),
    );
    expect(text.title).toContain("Cambió la fecha de");
  });
});
