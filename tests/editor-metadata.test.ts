// «Datos de la reunión»: where it sits on a computer and when it asks for the
// time zone. The phone order is in editor-mobile-header.test.ts.
import "./helpers/editor-mocks";
import { beforeEach, describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { CancelMeetingForm } from "@/components/editor/cancel-meeting-form";
import { MeetingEditor } from "@/components/editor/meeting-editor";
import { demoEditor } from "@/lib/editor/demo";
import { DEFAULT_TIMEZONE, type EditorSnapshot } from "@/lib/editor/model";
import {
  env,
  mount,
  resetEnv,
  type Node,
  type Screen,
} from "./helpers/editor-harness";

const { snapshot, catalog } = demoEditor();
const SANTIAGO = "America/Santiago";
const inZone = (timezone: string): EditorSnapshot => ({
  ...snapshot,
  metadata: { ...snapshot.metadata, timezone },
});
const open = (initial = snapshot) =>
  mount(h(MeetingEditor, { initial, catalog }));
const zoneField = (screen: Screen) =>
  screen.all(
    (node) =>
      node.type === "label" && screen.text(node).startsWith("Zona horaria"),
  );
const select = (field: Node) =>
  field.children.find(
    (child): child is Node =>
      typeof child !== "string" && child.type === "select",
  )!;
const sent = () => env.actions.saveMeeting.mock.lastCall![0] as EditorSnapshot;

beforeEach(() => {
  resetEnv();
  env.actions.saveMeeting.mockImplementation(async (next: EditorSnapshot) => ({
    ok: true,
    snapshot: { ...next, version: next.version + 1 },
  }));
});

it("on a computer it stays between the heading and the activities", async () => {
  const screen = await open();
  const order = screen
    .all((node) =>
      /page-heading|editor-metadata|editor-layout/.test(
        String(node.props.className),
      ),
    )
    .map((node) => String(node.props.className).split(" ").pop());
  expect(order).toEqual(["editor-heading", "editor-metadata", "editor-layout"]);
});

describe("the time zone", () => {
  it("is not asked while the meeting uses the usual one", async () => {
    expect(snapshot.metadata.timezone).toBe(DEFAULT_TIMEZONE);
    expect(zoneField(await open())).toHaveLength(0);
  });

  it("is shown when the meeting has another one, and saving keeps it", async () => {
    const screen = await open(inZone(SANTIAGO));
    expect(select(zoneField(screen)[0]).props.value).toBe(SANTIAGO);
    await screen.fire(screen.byType("SortableBlock")[0], "onMove", 1);
    expect(sent().metadata.timezone).toBe(SANTIAGO);
  });

  it("can go to the usual one and back without leaving", async () => {
    const screen = await open(inZone(SANTIAGO));
    const change = (value: string) =>
      screen.fire(select(zoneField(screen)[0]), "onChange", {
        target: { value },
      });
    await change(DEFAULT_TIMEZONE);
    const field = select(zoneField(screen)[0]);
    expect(field.props.value).toBe(DEFAULT_TIMEZONE);
    expect(screen.text(field)).toContain(SANTIAGO);
    await change(SANTIAGO);
    expect(select(zoneField(screen)[0]).props.value).toBe(SANTIAGO);
  });
});

it("«¿Cancelar esta reunión?» says who hears it before it is done", async () => {
  env.confirm.mockResolvedValue(false);
  const screen = await mount(
    h(CancelMeetingForm, { id: "a", version: 1, published: true, past: false }),
  );
  await screen.fire(screen.buttons("Cancelar reunión")[0], "onClick");
  const { title, description } = env.confirm.mock.calls[0][0] as {
    title: string;
    description: { props: { children: string } }[];
  };
  expect(title).toBe("¿Cancelar esta reunión?");
  expect(description[0].props.children).toBe(
    "Se avisa a quienes confirmaron o están pendientes y a los Responsables de equipo.",
  );
});
