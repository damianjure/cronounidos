import { describe, expect, it } from "vitest";
import {
  keepNotice,
  noticeFilter,
  noticeLane,
} from "@/lib/notifications/lanes";

const base = { newest: true, waiting: false, swapPending: false };

describe("avisos: de lo que pide una decisión a lo que informa", () => {
  it("an assignment still waiting for my answer needs a decision", () => {
    expect(noticeLane("assigned", true, { ...base, waiting: true })).toBe(
      "decide",
    );
  });
  it("an answered assignment keeps its own actions as a card", () => {
    expect(noticeLane("assigned", true, base)).toBe("card");
  });
  it("an older notice of the same assignment only informs", () => {
    expect(
      noticeLane("assigned", true, { ...base, newest: false, waiting: true }),
    ).toBe("row");
  });
  it("a pending swap request needs a decision, a resolved one is a card", () => {
    expect(
      noticeLane("planner_swap_request", true, { ...base, swapPending: true }),
    ).toBe("decide");
    expect(noticeLane("planner_swap_request", true, base)).toBe("card");
  });
  it("everything else is a row", () => {
    expect(noticeLane("meeting_closed", false, base)).toBe("row");
    expect(noticeLane("request_received", false, base)).toBe("row");
  });
  it("shows unread by default and everything when nothing is unread", () => {
    expect(noticeFilter(undefined, 3)).toBe("sin-leer");
    expect(noticeFilter(undefined, 0)).toBe("todos");
    expect(noticeFilter("todos", 3)).toBe("todos");
    expect(noticeFilter("otra-cosa", 0)).toBe("todos");
  });
  it("the unread filter hides what was read", () => {
    expect(keepNotice("sin-leer", { read_at: null })).toBe(true);
    expect(keepNotice("sin-leer", { read_at: "2026-11-24T10:00:00Z" })).toBe(
      false,
    );
    expect(keepNotice("todos", { read_at: "2026-11-24T10:00:00Z" })).toBe(true);
  });
});

describe("avisos de una reunión cancelada", () => {
  it("never ask for a decision or offer an answer", () => {
    const cancelled = { ...base, waiting: true, cancelled: true };
    expect(noticeLane("assigned", true, cancelled)).toBe("row");
    expect(noticeLane("schedule_changed", true, cancelled)).toBe("row");
    expect(
      noticeLane("planner_swap_request", true, {
        ...cancelled,
        swapPending: true,
      }),
    ).toBe("row");
  });
});
