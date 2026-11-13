import { describe, expect, it } from "vitest";
import {
  blockPresentation,
  countLabel,
  editorHeadingSummary,
  searchText,
} from "../src/lib/editor/presentation";
describe("presentation only: configurable types and search", () => {
  it("ignores case, accents and edge spaces without modifying catalog identities", () => {
    expect(searchText("  CANCIÓN Ágil ")).toBe("cancion agil");
    expect(searchText("Ñandú")).toBe("nandu");
  });
  it("always supports unknown custom types", () => {
    expect(blockPresentation("Actividad inventada").kind).toBe("activity");
    expect(blockPresentation("").kind).toBe("activity");
  });
  it.each([
    ["Alabanza y Adoración", "music"],
    ["Predicación", "message"],
    ["Anuncios", "announcement"],
    ["Prueba de sonido", "audio"],
  ])("suggests icon for %s, not a schema or permission", (name, kind) => {
    expect(blockPresentation(name).kind).toBe(kind);
    expect(Object.keys(blockPresentation(name)).sort()).toEqual([
      "description",
      "kind",
    ]);
  });
});
describe("editor heading summary", () => {
  const base = {
    date: "2026-10-18",
    startLocalTime: "10:00",
    endLabel: "11:05",
    endDate: "2026-10-18",
    totalMinutes: 65,
    published: false,
    busy: false,
    dirty: false,
  };
  it("condenses date, time range and duration into one line", () => {
    expect(editorHeadingSummary(base).schedule).toBe(
      "18/10/2026 · 10:00–11:05 · 65 min",
    );
  });
  it("shows only the start when there are no activities yet", () => {
    expect(
      editorHeadingSummary({
        ...base,
        endLabel: "—",
        endDate: "",
        totalMinutes: 0,
      }).schedule,
    ).toBe("18/10/2026 · 10:00 · sin actividades");
  });
  it("marks an end on another day without hiding the planned time", () => {
    expect(
      editorHeadingSummary({
        ...base,
        endLabel: "00:30",
        endDate: "2026-10-19",
        totalMinutes: 870.5,
      }).schedule,
    ).toBe("18/10/2026 · 10:00–00:30 (19/10/2026) · 870,5 min");
  });
  it("keeps the publication state separate from the edit state", () => {
    expect(editorHeadingSummary(base)).toMatchObject({
      draftBadge: "Borrador · sin publicar",
      // The pill already says there is no published version.
      publication: "",
    });
    expect(editorHeadingSummary({ ...base, published: true })).toMatchObject({
      draftBadge: "Borrador · hay versión publicada",
      publication: "La versión publicada no cambia hasta que publiques.",
    });
  });
  it("says «Publicada» when the draft has no changes beyond the published version", () => {
    expect(
      editorHeadingSummary({
        ...base,
        published: true,
        unpublishedChanges: false,
      }),
    ).toMatchObject({
      draftBadge: "Publicada · sin cambios pendientes",
      publication: "",
    });
    expect(
      editorHeadingSummary({
        ...base,
        published: true,
        unpublishedChanges: true,
      }).draftBadge,
    ).toBe("Borrador · hay versión publicada");
  });
  it("forecasts the planned end, marking another day", () => {
    expect(editorHeadingSummary(base).endForecast).toBe(
      "Finalización prevista 11:05 · 65 min",
    );
    expect(
      editorHeadingSummary({
        ...base,
        endLabel: "00:30",
        endDate: "2026-10-19",
        totalMinutes: 870.5,
      }).endForecast,
    ).toBe("Finalización prevista 00:30 (19/10/2026) · 870,5 min");
  });
  it.each([
    [{ busy: false, dirty: false }, "Guardado ✓"],
    [{ busy: false, dirty: true }, "Cambios sin guardar"],
    [{ busy: true, dirty: true }, "Guardando…"],
  ])("reports edit state %o as %s", (state, label) => {
    expect(editorHeadingSummary({ ...base, ...state }).status).toBe(label);
  });
});
describe("counts read as words, not as (s) suffixes", () => {
  it("uses the singular for one and the plural for the rest", () => {
    expect(countLabel(1, "persona", "personas")).toBe("1 persona");
    expect(countLabel(2, "persona", "personas")).toBe("2 personas");
    expect(countLabel(0, "recurso", "recursos")).toBe("0 recursos");
  });
});

describe("titleHasDate", () => {
  it("detects a date already written in the title", async () => {
    const { titleHasDate } = await import("@/lib/schedule-list");
    expect(
      titleHasDate("ENP 2026 · Viernes 6 de noviembre", "2026-11-06"),
    ).toBe(true);
    expect(titleHasDate("Reunión de oración", "2026-11-06")).toBe(false);
    expect(titleHasDate("ENP · 7 de noviembre", "2026-11-06")).toBe(false);
  });
});
