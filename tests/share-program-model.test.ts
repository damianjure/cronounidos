import { describe, expect, it } from "vitest";
import {
  activeCount,
  defaultTeamOptions,
  publicDocument,
  publicWhen,
  teamDocument,
  type PublishedProgram,
} from "@/lib/share-program/model";

const program: PublishedProgram = {
  meetingId: "11111111-1111-4111-8111-111111111111",
  title: "Domingo 8/11",
  churchName: "Iglesia Ficticia",
  meetingType: "Reunión general",
  date: "2029-11-08",
  timezone: "America/Argentina/Buenos_Aires",
  scheduledStart: "2029-11-08T13:00:00Z",
  revision: 3,
  publishedAt: "2029-11-07T21:30:00Z",
  blocks: [
    {
      id: "a",
      name: "Ensayo técnico",
      durationSeconds: 1800,
      visibility: "internal",
      free: false,
      people: [{ name: "Ana Ficticia", role: "Sonido" }],
      guests: [],
      subactivities: [],
      songs: [],
    },
    {
      id: "b",
      name: "Alabanza",
      durationSeconds: 1200,
      visibility: "public",
      free: false,
      people: [
        { name: "Beto Prueba", role: "Voz" },
        { name: "Caro Demo", role: "Teclado" },
      ],
      guests: [{ name: "Dante Invitado", role: "Predicador" }],
      subactivities: [
        {
          title: "Kids",
          offsetSeconds: 300,
          durationSeconds: 600,
          person: "Eva Muestra",
        },
      ],
      songs: ["Canción Uno"],
    },
    {
      id: "c",
      name: "Hueco",
      durationSeconds: 300,
      visibility: "public",
      free: true,
      people: [],
      guests: [],
      subactivities: [],
      songs: [],
    },
  ],
};
const generatedAt = new Date("2029-11-08T12:05:00Z");
const text = (value: unknown) => JSON.stringify(value);

describe("public document", () => {
  const doc = publicDocument(program);
  it("lists only public blocks with time and duration, keeping the real clock", () => {
    expect(doc.rows).toEqual([
      { time: "10:30", name: "Alabanza", duration: "20 min", details: [] },
      { time: "10:50–10:55", name: "Libre", duration: "5 min", details: [] },
    ]);
    expect(doc.meta).toEqual(["8 de noviembre de 2029"]);
    expect(doc.fileName).toBe("programa-publico-2029-11-08.pdf");
  });
  it("never carries internal blocks, names, songs, subactivities or the internal title", () => {
    const all = text(doc);
    for (const secret of [
      "Ensayo técnico",
      "Ana Ficticia",
      "Beto Prueba",
      "Dante Invitado",
      "Kids",
      "Canción Uno",
      "Domingo 8/11",
      "Uso interno",
    ])
      expect(all).not.toContain(secret);
  });
});

describe("team document", () => {
  it("applies the A57 preset: header, every block with both times, people and role", () => {
    const doc = teamDocument(program, defaultTeamOptions(program.title), {
      generatedAt,
    });
    expect(doc.title).toBe("Domingo 8/11");
    expect(doc.overline).toBeUndefined();
    expect(doc.logo).toBe(false);
    expect(doc.meta).toEqual([
      "Reunión general",
      "8 de noviembre de 2029",
      "10:00–10:55",
      "Duración total 55 min",
    ]);
    expect(doc.rows[0]).toEqual({
      number: undefined,
      time: "10:00–10:30",
      name: "Ensayo técnico",
      duration: "30 min",
      details: ["Ana Ficticia · Sonido"],
    });
    expect(doc.rows[1].details).toEqual([
      "Beto Prueba · Voz, Caro Demo · Teclado",
      "Invitado: Dante Invitado · Predicador",
    ]);
    expect(doc.footer).toEqual(["Generado el 08/11/2029 09:05", "Uso interno"]);
    expect(doc.fileName).toBe("programa-equipo-2029-11-08.pdf");
  });
  it("adds optional A56 fields only when chosen", () => {
    const options = defaultTeamOptions("Programa especial");
    options.header.churchName = true;
    options.header.logo = true;
    options.blocks.subactivities = true;
    options.blocks.songs = true;
    options.blocks.numbering = true;
    options.footer.version = true;
    options.footer.publicLink = true;
    const doc = teamDocument(program, options, {
      generatedAt,
      publicLink: "https://example.test/reuniones/x",
    });
    expect(doc.title).toBe("Programa especial");
    expect(doc.overline).toBe("Iglesia Ficticia");
    expect(doc.logo).toBe(true);
    expect(doc.rows[1].number).toBe("2.");
    expect(doc.rows[1].details).toContain(
      "En simultáneo: Kids (desde +5 min · 10 min) · Eva Muestra",
    );
    expect(doc.rows[1].details).toContain("Canciones: Canción Uno");
    expect(doc.footer).toEqual([
      "Generado el 08/11/2029 09:05",
      "Versión publicada n.º 3 · 07/11/2029 18:30",
      "Programa público: https://example.test/reuniones/x",
      "Uso interno",
    ]);
  });
  it("shows only roles when people are hidden, and nothing about people when both are off", () => {
    const options = defaultTeamOptions(program.title);
    options.blocks.people = false;
    expect(
      teamDocument(program, options, { generatedAt }).rows[1].details,
    ).toEqual(["Voz, Teclado", "Invitado: Predicador"]);
    options.blocks.role = false;
    options.blocks.subactivities = true;
    const all = text(teamDocument(program, options, { generatedAt }));
    for (const name of [
      "Ana Ficticia",
      "Beto Prueba",
      "Dante Invitado",
      "Eva Muestra",
    ])
      expect(all).not.toContain(name);
  });
  it("with every optional field off is still the ordered list of block names", () => {
    const options = defaultTeamOptions(program.title);
    for (const group of ["header", "blocks", "footer"] as const)
      for (const key of Object.keys(options[group]))
        (options[group] as Record<string, boolean>)[key] = false;
    const doc = teamDocument(program, options, { generatedAt });
    expect(doc.title).toBe("Programa del equipo");
    expect(doc.meta).toEqual([]);
    expect(doc.footer).toEqual([]);
    expect(doc.rows.map((r) => r.name)).toEqual([
      "Ensayo técnico",
      "Alabanza",
      "Libre",
    ]);
    expect(
      doc.rows.every((r) => !r.time && !r.duration && !r.details.length),
    ).toBe(true);
  });
  it("keeps notes out because the published input has no field for them", () => {
    const withNotes = {
      ...program,
      blocks: program.blocks.map((b) => ({
        ...b,
        notes: "Nota privada",
        indications: "Indicación de Sonido",
        phone: "+54 11 5555-0000",
      })),
    };
    const all = text(
      teamDocument(withNotes, defaultTeamOptions(program.title), {
        generatedAt,
      }),
    );
    expect(all).not.toContain("Nota privada");
    expect(all).not.toContain("Indicación de Sonido");
    expect(all).not.toContain("5555");
  });
  it("counts active fields per group like the collapsed summary", () => {
    const options = defaultTeamOptions();
    expect(activeCount(options, "header")).toBe(6);
    expect(activeCount(options, "blocks")).toBe(6);
    expect(activeCount(options, "footer")).toBe(2);
  });
});

it("the shared message gives the start of the first public activity, never the internal call time", () => {
  // The meeting opens at 10:00 with a 30 min internal rehearsal.
  expect(publicWhen(program)).toBe("Jueves 8 de noviembre, 10:30");
  const internal = program.blocks.filter((b) => b.visibility === "internal");
  expect(publicWhen({ ...program, blocks: internal })).toBe(
    "Jueves 8 de noviembre",
  );
});
