import { expect, it } from "vitest";
import { FOR_YOU_LIMIT, ahoraKind, forYou } from "../src/lib/home-groups";

const none = {
  live: false,
  responses: 0,
  showsAssignment: false,
  welcome: false,
  preparing: false,
  canEdit: false,
  permissionsFailed: false,
  forYouTotal: 0,
  readFailed: false,
};

it("«Para vos» shows at most 3, with the total and how many are left", () => {
  expect(FOR_YOU_LIMIT).toBe(3);
  const list = forYou([1, 2, 3, 4, 5]);
  expect(list.shown).toEqual([1, 2, 3]);
  expect(list.total).toBe(5);
  expect(list.more).toBe(2);
  expect(forYou([1, 2]).more).toBe(0);
});

it("«Ahora» takes the first that applies: live, answer, assignment, welcome, preparing", () => {
  const all = {
    ...none,
    live: true,
    responses: 2,
    showsAssignment: true,
    welcome: true,
    preparing: true,
    canEdit: true,
  };
  expect(ahoraKind(all)).toBe("live");
  expect(ahoraKind({ ...all, live: false })).toBe("respond");
  expect(ahoraKind({ ...all, live: false, responses: 0 })).toBe(
    "participation",
  );
  expect(
    ahoraKind({ ...all, live: false, responses: 0, showsAssignment: false }),
  ).toBe("welcome");
  expect(ahoraKind({ ...none, preparing: true, canEdit: true })).toBe(
    "preparing",
  );
});

it("without anything urgent: prepare a meeting, permissions error or «Estás al día»", () => {
  expect(ahoraKind({ ...none, canEdit: true })).toBe("prepare-new");
  expect(ahoraKind({ ...none, permissionsFailed: true })).toBe(
    "permissions-failed",
  );
  expect(ahoraKind(none)).toBe("up-to-date");
});

it("never says «Estás al día» over a pending list or a failed read", () => {
  expect(ahoraKind({ ...none, forYouTotal: 1 })).toBeNull();
  expect(ahoraKind({ ...none, readFailed: true })).toBeNull();
});

it("Ahora: a Responsable's own pending assignment precedes staffing for their team", () => {
  const team = { ...none, teamStaffing: true, showsAssignment: true };
  expect(ahoraKind(team)).toBe("participation");
  expect(ahoraKind({ ...team, showsAssignment: false })).toBe("team");
  // A live meeting, invitation or request to answer still goes first.
  expect(ahoraKind({ ...team, live: true, responses: 1 })).toBe("live");
  expect(ahoraKind({ ...team, responses: 1 })).toBe("respond");
});
