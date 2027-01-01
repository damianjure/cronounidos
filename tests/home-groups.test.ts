import { expect, it } from "vitest";
import {
  FOR_YOU_LIMIT,
  ahoraKind,
  bandejaRow,
  forYou,
} from "../src/lib/home-groups";

const none = {
  live: false,
  responses: 0,
  showsAssignment: false,
  preparing: false,
  canEdit: false,
  permissionsFailed: false,
  forYouTotal: 0,
  readFailed: false,
};

it("«Para hacer» shows at most 5, with the total and how many are left", () => {
  expect(FOR_YOU_LIMIT).toBe(5);
  const list = forYou([1, 2, 3, 4, 5, 6, 7]);
  expect(list.shown).toEqual([1, 2, 3, 4, 5]);
  expect(list.total).toBe(7);
  expect(list.more).toBe(2);
  expect(forYou([1, 2]).more).toBe(0);
});

it("the number row says how many wait, never a zero, and a failed read has no number", () => {
  expect(bandejaRow(0)).toBeNull();
  expect(bandejaRow(1)?.label).toBe("1 cosa espera tu respuesta");
  expect(bandejaRow(4)?.label).toBe("4 cosas esperan tu respuesta");
  expect(bandejaRow(4)?.href).toBe("/bandeja");
  expect(bandejaRow(null)?.label).toBe(
    "No pudimos leer lo que espera tu respuesta",
  );
});

it("when «Ahora» already shows one thing waiting, the row counts only the rest", () => {
  expect(bandejaRow(1, true)).toBeNull();
  expect(bandejaRow(2, true)?.label).toBe("1 cosa más espera tu respuesta");
  expect(bandejaRow(5, true)?.label).toBe("4 cosas más esperan tu respuesta");
  expect(bandejaRow(5, false)?.label).toBe("5 cosas esperan tu respuesta");
  expect(bandejaRow(null, true)?.label).toBe(
    "No pudimos leer lo que espera tu respuesta",
  );
});

it("«Ahora» takes the first that applies: live, own assignment, answer, preparing", () => {
  const all = {
    ...none,
    live: true,
    responses: 2,
    showsAssignment: true,
    preparing: true,
    canEdit: true,
  };
  expect(ahoraKind(all)).toBe("live");
  expect(ahoraKind({ ...all, live: false })).toBe("participation");
  expect(ahoraKind({ ...all, live: false, showsAssignment: false })).toBe(
    "respond",
  );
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
  // Only a live meeting goes before the person's own assignment.
  expect(ahoraKind({ ...team, live: true, responses: 1 })).toBe("live");
  expect(ahoraKind({ ...team, responses: 1 })).toBe("participation");
});

it("a post of a draft asked of the team comes after live and the own assignment, before answers and the team card", () => {
  const input = { ...none, openPosts: true, responses: 1, teamStaffing: true };
  expect(ahoraKind(input)).toBe("open-posts");
  expect(ahoraKind({ ...input, showsAssignment: true })).toBe("participation");
  expect(ahoraKind({ ...input, live: true })).toBe("live");
  expect(ahoraKind({ ...input, openPosts: false })).toBe("respond");
});

it("a vacancy of the team in a sooner meeting goes before a draft further ahead", () => {
  const input = {
    ...none,
    openPosts: true,
    responses: 1,
    teamStaffing: true,
    teamSooner: true,
  };
  expect(ahoraKind(input)).toBe("team");
  expect(ahoraKind({ ...input, showsAssignment: true })).toBe("participation");
  expect(ahoraKind({ ...input, live: true })).toBe("live");
  // Without the team card there is nothing to put first.
  expect(ahoraKind({ ...input, teamStaffing: false })).toBe("open-posts");
});
