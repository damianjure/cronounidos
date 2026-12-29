import { describe, expect, it } from "vitest";
import {
  consultationRevision,
  editorAgenda,
  freeTimeLabel,
  guestLabel,
  resourceHref,
} from "../src/lib/agenda/model";
import { freeBlock } from "../src/lib/editor/model";
import { demoEditor } from "../src/lib/editor/demo";
describe("consulta interna", () => {
  it("prefiere lo publicado y solo usa borrador antes de la primera publicación", () => {
    expect(
      consultationRevision({
        published_revision_id: "publicado",
        draft_revision_id: "privado",
      }),
    ).toBe("publicado");
    expect(
      consultationRevision({
        published_revision_id: null,
        draft_revision_id: "borrador",
      }),
    ).toBe("borrador");
    expect(
      consultationRevision({
        published_revision_id: null,
        draft_revision_id: null,
      }),
    ).toBeNull();
  });
  it("solo muestra asignados de la actividad y oculta secciones vacías", () => {
    const { snapshot, catalog } = demoEditor();
    const block = snapshot.blocks[0];
    block.teamId = catalog.teams[0].id;
    block.responsibles = [
      {
        assignmentId: null,
        personId: catalog.people[0].id,
        teamId: block.teamId,
        roleId: catalog.roles[0].id,
      },
    ];
    block.songIds = [catalog.songs[0].id];
    block.notes = "Indicaciones ficticias";
    const rows = editorAgenda(snapshot, catalog);
    expect(rows[0].teams[0].people[0].name).toBe("Alex Ejemplo");
    expect(rows[0].sections.map((s) => s.title)).toEqual([
      "Notas",
      "Canciones",
    ]);
    // The note carries the one name it has everywhere.
    expect(rows[0].sections[0].items[0].title).toBe("Nota para el equipo");
    block.teamId = null;
    expect(editorAgenda(snapshot, catalog)[0].sections[0].items[0].title).toBe(
      "Nota para Coordinación",
    );
    expect(rows[1].sections).toEqual([]);
    expect(rows[1].people).toEqual([]);
  });
  it("recursos privados conservan ruta autorizada y bloquea enlaces peligrosos", () => {
    expect(
      resourceHref(
        "90000000-0000-4000-8000-000000000001",
        "https://example.invalid",
        true,
      ),
    ).toMatch(/^\/recursos\//);
    expect(resourceHref("id", "javascript:alert(1)", false)).toBeUndefined();
    expect(
      resourceHref("id", "https://user:pass@example.invalid", false),
    ).toBeUndefined();
    expect(resourceHref("id", "https://example.invalid/video", false)).toBe(
      "https://example.invalid/video",
    );
  });
});
describe("tonalidad por interpretación", () => {
  it("la consulta muestra el tono elegido junto a la canción", () => {
    const { snapshot, catalog } = demoEditor();
    const block = snapshot.blocks[0];
    const song = catalog.songs[0];
    block.songIds = [song.id];
    block.songKeys = { [song.id]: "Re" };
    const songs = editorAgenda(snapshot, catalog)[0].sections.find(
      (s) => s.title === "Canciones",
    );
    expect(songs?.items[0].title).toBe(`${song.name} (Re)`);
    block.songKeys = {};
    expect(
      editorAgenda(snapshot, catalog)[0].sections.find(
        (s) => s.title === "Canciones",
      )?.items[0].title,
    ).toBe(song.name);
  });
});

describe("tiempo libre en la agenda", () => {
  it("se rotula «Libre» y conserva un nombre propio", () => {
    expect(freeTimeLabel("Tiempo libre")).toBe("Libre");
    expect(freeTimeLabel("  ")).toBe("Libre");
    expect(freeTimeLabel("Traslado")).toBe("Libre · Traslado");
  });
  it("marca el bloque libre, sin secciones, y corre los horarios", () => {
    const { snapshot, catalog } = demoEditor();
    const free = { ...freeBlock(), name: "Traslado", durationSeconds: 600 };
    snapshot.blocks = [snapshot.blocks[0], free, snapshot.blocks[1]];
    const agenda = editorAgenda(snapshot, catalog);
    expect(agenda.map((b) => b.free ?? false)).toEqual([false, true, false]);
    expect(agenda[1]).toMatchObject({
      name: "Traslado",
      people: [],
      teams: [],
    });
    const minutes = (label: string) => {
      const [h, m] = label.split(":").map(Number);
      return h * 60 + m;
    };
    expect(minutes(agenda[2].start) - minutes(agenda[1].start)).toBe(10);
    expect(agenda[1].end).toBe(agenda[2].start);
  });
});

describe("invitados de una sola vez en la agenda", () => {
  it("llegan a la actividad con su rótulo", () => {
    const { snapshot, catalog } = demoEditor();
    snapshot.blocks[0].guests = [
      { name: "Pr. Juan Ficticio", role: "Predicador" },
      { name: "Lic. Ana Ejemplo", role: "" },
    ];
    const agenda = editorAgenda(snapshot, catalog);
    expect(agenda[0].guests?.map(guestLabel)).toEqual([
      "Pr. Juan Ficticio · Predicador",
      "Lic. Ana Ejemplo",
    ]);
    expect(agenda[1].guests).toEqual([]);
    // A guest is never listed as a directory person.
    expect(agenda[0].people).toEqual([]);
  });
});
