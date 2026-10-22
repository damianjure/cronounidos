import { describe, expect, it } from "vitest";
import {
  consultationRevision,
  editorAgenda,
  resourceHref,
} from "../src/lib/agenda/model";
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
