import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { LiveActionsMenu } from "@/components/live/live-actions-menu";
import { liveMenu } from "@/lib/live/menu";

// The menu closed renders nothing: here it is drawn open.
vi.mock("@/components/ui/dropdown-menu", () => {
  const open = ({ children }: { children?: ReactNode }) =>
    createElement("div", null, children);
  return {
    DropdownMenu: open,
    DropdownMenuContent: open,
    DropdownMenuItem: open,
    DropdownMenuLabel: open,
    DropdownMenuSeparator: open,
    DropdownMenuTrigger: open,
  };
});

const base = {
  canLead: false,
  holdsControl: true,
  canRequestInterruption: false,
  canClose: false,
  running: true,
  allDone: false,
};
it("everyone who operates sees «Enviar mensaje» and «Ver indicación»", () => {
  expect(liveMenu(base).everyone).toEqual(["message", "note"]);
  expect(liveMenu(base).leaders).toEqual([]);
});
it("Programa and Admin also hand over control and interrupt the day", () => {
  const menu = liveMenu({
    ...base,
    canLead: true,
    canRequestInterruption: true,
  });
  expect(menu.leaders).toEqual(["handover", "interrupt"]);
});
it("hands over only while holding control and running", () => {
  expect(
    liveMenu({ ...base, canLead: true, holdsControl: false }).leaders,
  ).toEqual([]);
  expect(liveMenu({ ...base, canLead: true, running: false }).leaders).toEqual(
    [],
  );
});
it("never offers actions that do not exist", () => {
  const all = JSON.stringify(
    liveMenu({
      ...base,
      canLead: true,
      canClose: true,
      canRequestInterruption: true,
    }),
  );
  expect(all).not.toMatch(/skip|duration|saltar/i);
});
it("keeps the existing technical actions, closing only when it can", () => {
  expect(liveMenu(base).more).toEqual(["finish_block", "sync", "release"]);
  expect(liveMenu({ ...base, canClose: true }).more).toEqual([
    "finish_block",
    "sync",
    "release",
    "close",
  ]);
  expect(liveMenu({ ...base, canClose: true, allDone: true }).more).toEqual([
    "finish_block",
    "sync",
    "release",
  ]);
  expect(liveMenu({ ...base, running: false }).more).toEqual(["sync"]);
});

it("offers going back first, only with the control, running and with somewhere to go", () => {
  const back = { ...base, canGoBack: true };
  expect(liveMenu(back).more).toEqual([
    "previous",
    "finish_block",
    "sync",
    "release",
  ]);
  for (const no of [
    { canGoBack: false },
    { holdsControl: false },
    { running: false },
  ])
    expect(liveMenu({ ...back, ...no }).more).not.toContain("previous");
});

it("says which activity «Volver» reopens", () => {
  const html = renderToStaticMarkup(
    createElement(LiveActionsMenu, {
      ...liveMenu({ ...base, canGoBack: true }),
      previousName: "Bienvenida",
      disabled: () => false,
      onSelect: () => {},
    }),
  );
  expect(html).toContain("Volver a «Bienvenida»");
});

it("puts «Vista escenario» in the menu of who has it, after message and note", () => {
  expect(liveMenu({ ...base, stage: true }).everyone).toEqual([
    "message",
    "note",
    "stage",
  ]);
  expect(liveMenu(base).everyone).toEqual(["message", "note"]);
});
