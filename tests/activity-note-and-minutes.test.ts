import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DetailActivityTab } from "@/components/editor/detail-activity-tab";
import { DetailParallel } from "@/components/editor/detail-parallel";
import { MinutesStepper } from "@/components/editor/minutes-stepper";
import { emptyBlock, emptyCatalog } from "@/lib/editor/model";
import { exactDuration, minutesValue } from "@/lib/editor/duration-step";

const team = "20000000-0000-4000-8000-000000000001";
const catalog = { ...emptyCatalog, teams: [{ id: team, name: "Música" }] };

type Props = Record<string, unknown> & { children?: ReactNode };
function elements(node: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<Props>(node)) return [];
  return [node, ...elements(node.props.children)];
}

describe("nota de la actividad", () => {
  const tab = (teamId: string | null, notes: string) =>
    renderToStaticMarkup(
      h(DetailActivityTab, {
        active: { ...emptyBlock("Alabanza"), teamId, notes },
        activeFree: false,
        activeHeader: false,
        activeLean: false,
        busy: false,
        catalog,
        edit: vi.fn(),
        hidden: false,
        minutesId: "m",
        noteFor: null,
        setNoteFor: vi.fn(),
      }),
    ).replace(/<!-- -->/g, "");

  it("con equipo: «Nota para el equipo» y el nombre de quien la lee", () => {
    expect(tab(team, "")).toContain("+ Nota para el equipo");
    const html = tab(team, "Entrar suave");
    expect(html).toContain('aria-label="Nota para el equipo"');
    expect(html).toContain(
      "Pueden leerla todo el equipo Música, Coordinación y Admin.",
    );
  });

  it("sin equipo: «Nota para Coordinación», y no promete un equipo", () => {
    expect(tab(null, "")).toContain("+ Nota para Coordinación");
    const html = tab(null, "Entrar suave");
    expect(html).toContain('aria-label="Nota para Coordinación"');
    expect(html).toContain("Pueden leerla Coordinación y Admin.");
    expect(html).not.toContain("todo el equipo");
  });

  // The sentence is only true while the database lets the whole team read it.
  it("la base deja leerla a todo el equipo", () => {
    const dir = "supabase/migrations";
    const latest = readdirSync(dir)
      .sort()
      .map((file) => readFileSync(join(dir, file), "utf8"))
      .filter((sql) =>
        /function public\.get_team_block_notes\(p_meeting/.test(sql),
      )
      .at(-1)!;
    expect(latest).toContain("private.note_user_in_team(m.org_id, auth.uid()");
    expect(latest).toContain("not (can_edit or is_member)");
  });
});

describe("actividades en simultáneo, en minutos", () => {
  const sub = {
    clientKey: "s1",
    title: "Ofrenda",
    teamId: null,
    personId: null,
    offsetSeconds: 90,
    durationSeconds: 300,
    notes: "",
    fieldSchema: [],
    customFields: {},
  };
  const steppers = (editSub = vi.fn()) => ({
    editSub,
    found: elements(
      DetailParallel({
        active: { ...emptyBlock("Alabanza"), subactivities: [sub] },
        busy: false,
        catalog,
        conduct: { chosen: new Set(), add: vi.fn() },
        edit: vi.fn(),
        editSub,
      }),
    ).filter((e) => e.type === MinutesStepper) as ReactElement<
      Parameters<typeof MinutesStepper>[0]
    >[],
  });

  it("guarda segundos, y solo el campo que se tocó", () => {
    const { found, editSub } = steppers();
    expect(found.map((e) => [e.props.of, e.props.seconds])).toEqual([
      ["Empieza a los", 90],
      ["Dura", 300],
    ]);
    // Drawing it changes nothing: 90 s stays 90 s.
    expect(editSub).not.toHaveBeenCalled();
    const inside = elements(MinutesStepper(found[1].props));
    const plus = inside.find(
      (e) => e.props["aria-label"] === "Sumar 5 minutos en «Dura»",
    )!;
    (plus.props.onClick as () => void)();
    expect(editSub).toHaveBeenLastCalledWith(0, { durationSeconds: 600 });
    const input = inside.find((e) => e.type === "input")!;
    (input.props.onChange as (e: unknown) => void)({
      target: { value: "2.5" },
    });
    expect(editSub).toHaveBeenLastCalledWith(0, { durationSeconds: 150 });
    expect(editSub).toHaveBeenCalledTimes(2);
  });

  it("un valor que no es minuto entero se dice sin redondear", () => {
    expect(exactDuration(90)).toBe("1 min 30 s");
    expect(exactDuration(50)).toBe("50 s");
    expect(exactDuration(0)).toBe("0 min");
    expect(exactDuration(3930)).toBe("1 h 5 min 30 s");
    expect(minutesValue(50)).toBe(0.83);
  });

  it("«No aparecen en En vivo»: el vivo no las lee", () => {
    const live = ["src/lib/live", "src/components/live"].flatMap((dir) =>
      readdirSync(dir).map((file) => join(dir, file)),
    );
    expect(
      live.filter((file) =>
        /subactivit|en simultáneo/i.test(readFileSync(file, "utf8")),
      ),
    ).toEqual([]);
  });
});
