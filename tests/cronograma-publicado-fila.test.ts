// Published program (/ver), approved 12/12/2026: the row says who is in charge,
// how many songs and parallel activities it has, and the heading says when the
// meeting ends and how long it lasts.
import { describe, expect, it, vi } from "vitest";
import { editorAgenda } from "@/lib/agenda/model";
import { demoEditor } from "@/lib/editor/demo";
import { prerender } from "react-dom/static";
import { createElement } from "react";

vi.mock("server-only", () => ({}));
vi.mock("@/components/use-mobile-layout", () => ({
  useMobileLayout: () => true,
}));
import { AgendaView } from "../src/components/agenda/agenda-view";
import { MeetingHeading } from "../src/components/meeting/meeting-heading";
import { programSpan, type AgendaBlock } from "../src/lib/agenda/model";

const block = (extra: Partial<AgendaBlock> = {}): AgendaBlock => ({
  id: "b1",
  name: "Alabanza",
  start: "10:00",
  end: "10:25",
  durationSeconds: 1500,
  people: [],
  teams: [{ id: "t1", name: "Música", people: [] }],
  sections: [],
  ...extra,
});
const person = (id: string, name: string) => ({ id, name, role: "Voz" });
const items = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `i${i}`, title: `T${i}` }));
const html = async (el: ReturnType<typeof createElement>) => {
  const { prelude } = await prerender(el);
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
// The row keeps «·» with the word before it (nbsp): read it as a space.
const row = async (b: AgendaBlock) =>
  (await html(createElement(AgendaView, { blocks: [b] }))).replaceAll(
    "\u00a0",
    " ",
  );

describe("/ver program row: who is in charge", () => {
  it("names the person before the teams, under the title", async () => {
    const out = await row(block({ people: [person("p1", "Ana Pérez")] }));
    expect(out).toContain("<small>Ana Pérez · Música");
  });

  it("folds more than one into «y N más», counting each person once", async () => {
    const out = await row(
      block({
        people: [
          person("p1", "Pablo Sosa"),
          person("p1", "Pablo Sosa"),
          person("p2", "Marta Ruiz"),
        ],
      }),
    );
    expect(out).toContain("<small>Pablo Sosa y 1 más · Música");
  });

  it("keeps the guest after the person", async () => {
    const out = await row(
      block({
        people: [person("p1", "Marta Ruiz")],
        guests: [{ name: "Ramiro Luque", role: "Predicación" }],
      }),
    );
    expect(out).toContain("<small>Marta Ruiz · Invitado: Ramiro Luque");
  });
});

describe("/ver program row: songs and parallel activities", () => {
  it("counts the songs of a block without parts", async () => {
    const out = await row(
      block({ sections: [{ title: "Canciones", items: items(4) }] }),
    );
    expect(out).toContain("♪ 4 canciones");
  });

  it("leaves the count out when the parts already name the songs", async () => {
    const out = await row(
      block({
        sections: [{ title: "Canciones", items: items(1) }],
        parts: [
          {
            key: "a",
            title: "Entrada",
            start: "10:00",
            durationSeconds: 1500,
            person: null,
            songs: ["T0"],
          },
        ],
      }),
    );
    expect(out).not.toContain("♪ 1 canción");
  });

  it("counts parallel activities", async () => {
    const out = await row(
      block({
        sections: [{ title: "Actividades en simultáneo", items: items(2) }],
      }),
    );
    expect(out).toContain("Música · 2 en simultáneo");
  });

  it("counts them on the program the editor really builds", async () => {
    const { snapshot, catalog } = demoEditor();
    const sub = {
      clientKey: "s",
      title: "Ofrenda",
      teamId: null,
      personId: null,
      offsetSeconds: 0,
      durationSeconds: 60,
      notes: "",
      fieldSchema: [],
      customFields: {},
    };
    snapshot.blocks[0].subactivities = [sub];
    expect(await row(editorAgenda(snapshot, catalog)[0])).toContain(
      "1 en simultáneo",
    );
  });
});

describe("/ver heading: end time and total", () => {
  const text = (out: string) => out.replace(/<[^>]*>/g, "");
  const nav = {
    title: "Culto",
    date: "2026-12-13",
    time: "10:00",
    status: "scheduled",
    published: true,
  };

  it("adds them after the start time", async () => {
    const span = programSpan([
      block(),
      block({ id: "b2", start: "10:25", end: "11:30", durationSeconds: 3900 }),
    ]);
    const out = await html(createElement(MeetingHeading, { nav, span }));
    // The duration never breaks across two lines.
    expect(text(out)).toContain(
      "Dom 13/12 · 10:00–11:30 · 1 h 30 minPublicada",
    );
  });

  it("keeps the start time alone without activities", async () => {
    const out = await html(
      createElement(MeetingHeading, { nav, span: programSpan([]) }),
    );
    expect(text(out)).toContain("Dom 13/12 · 10:00Publicada");
  });
});
