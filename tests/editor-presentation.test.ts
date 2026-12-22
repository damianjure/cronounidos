import { describe, expect, it } from "vitest";
import { durationText } from "../src/lib/editor/presentation";
import {
  blockPresentation,
  countLabel,
  editorHeadingSummary,
  compactDate,
  editorSaveState,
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
      "18/10/2026 · 10:00–11:05 · 1 h 5 min",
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
    ).toBe("18/10/2026 · 10:00–00:30 (19/10/2026) · 14 h 30,5 min");
  });
  it("does not repeat in the heading what the status pill says", () => {
    expect(
      editorHeadingSummary({ ...base, published: true }),
    ).not.toHaveProperty("publication");
  });
  it("forecasts the planned end, marking another day", () => {
    expect(editorHeadingSummary(base).endForecast).toBe(
      "Finalización prevista 11:05 · 1 h 5 min",
    );
    expect(
      editorHeadingSummary({
        ...base,
        endLabel: "00:30",
        endDate: "2026-10-19",
        totalMinutes: 870.5,
      }).endForecast,
    ).toBe("Finalización prevista 00:30 (19/10/2026) · 14 h 30,5 min");
  });
  it.each([
    [{ busy: false, dirty: false }, "Guardado ✓"],
    [{ busy: false, dirty: true, autosave: false }, "Cambios sin guardar"],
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

describe("editorSaveState: un solo estado de guardado", () => {
  const base = {
    published: true,
    unpublishedChanges: false,
    busy: false,
    dirty: false,
  };
  it("published and saved: green, «Guardado ✓» off, Publicar not primary", () => {
    const state = editorSaveState(base);
    expect(state.chip).toEqual({
      tone: "ok",
      icon: "check",
      label: "Publicada · todo guardado",
    });
    expect(state.save.label).toBe("Guardado");
    expect(state.publishPrimary).toBe(false);
  });
  it("saved but not published yet: «Cambios sin publicar» and Publicar is primary", () => {
    const state = editorSaveState({ ...base, unpublishedChanges: true });
    expect(state.chip.label).toBe("Cambios sin publicar");
    expect(state.chip.tone).toBe("warn");
    expect(state.publishPrimary).toBe(true);
  });
  it("never published: «Borrador · sin publicar» and Publicar is primary", () => {
    const state = editorSaveState({
      ...base,
      published: false,
      unpublishedChanges: true,
    });
    expect(state.chip.label).toBe("Borrador · sin publicar");
    expect(state.publishPrimary).toBe(true);
  });
  it("waiting for the autosave: the title keeps the meeting state and the bar says «Guardando…»", () => {
    const state = editorSaveState({
      ...base,
      published: false,
      unpublishedChanges: true,
      dirty: true,
    });
    expect(state.chip.label).toBe("Borrador · sin publicar");
    expect(state.save).toEqual({ kind: "status", label: "Guardando…" });
    expect(state.publishPrimary).toBe(true);
  });
  it("saving: «Guardando…» as text, no button", () => {
    const state = editorSaveState({ ...base, busy: true, dirty: true });
    expect(state.chip.label).toBe("Guardando…");
    expect(state.save).toEqual({ kind: "status", label: "Guardando…" });
  });
  it("saved: the bar says «Guardado» as text", () => {
    expect(editorSaveState(base).save).toEqual({
      kind: "status",
      label: "Guardado",
    });
  });
  it("without autosave (demo) the manual button stays", () => {
    const edited = editorSaveState({ ...base, dirty: true, autosave: false });
    expect(edited.chip.label).toBe("Cambios sin guardar");
    expect(edited.save).toEqual({
      kind: "button",
      label: "Guardar ahora",
      disabled: false,
    });
    expect(editorSaveState({ ...base, autosave: false }).save).toEqual({
      kind: "button",
      label: "Guardado ✓",
      disabled: true,
    });
  });
});

describe("la fecha se dice una vez en el celular", () => {
  it("compactDate prints «Dom 22/11»", () => {
    expect(compactDate("2026-11-22")).toBe("Dom 22/11");
    expect(compactDate("2026-12-02")).toBe("Mié 02/12");
  });
  it("the compact schedule always carries the date, even when the title has it", () => {
    const input = {
      title: "Domingo 22 de noviembre",
      date: "2026-11-22",
      startLocalTime: "10:00",
      endLabel: "12:17",
      endDate: "2026-11-22",
      totalMinutes: 137,
      published: true,
      busy: false,
      dirty: false,
    };
    expect(editorHeadingSummary(input).schedule).toBe(
      "10:00–12:17 · 2 h 17 min",
    );
    expect(editorHeadingSummary({ ...input, compact: true }).schedule).toBe(
      "Dom 22/11 · 10:00–12:17 · 2 h 17 min",
    );
  });
  it("durationText shows minutes as text", () => {
    expect(durationText(1800)).toBe("30 min");
    expect(durationText(90)).toBe("1,5 min");
    expect(durationText(3900)).toBe("1 h 5 min");
    expect(durationText(7200)).toBe("2 h");
  });
});

// V08: a failed save restores the previous snapshot, so nothing looks dirty.
describe("a failed save never reads as saved", () => {
  const base = {
    published: true,
    unpublishedChanges: false,
    busy: false,
    dirty: false,
  };
  it.each([
    [{ saveFailed: true }, "No se guardó"],
    [{ saveFailed: true, unconfirmed: true }, "Guardado sin confirmar"],
  ])("%o", (failure, label) => {
    const state = editorSaveState({ ...base, ...failure });
    expect(state.chip).toMatchObject({ tone: "warn", label });
    expect(state.save.label).not.toContain("✓");
    expect(
      editorHeadingSummary({
        date: "2026-12-20",
        startLocalTime: "10:00",
        endLabel: "11:00",
        endDate: "2026-12-20",
        totalMinutes: 60,
        busy: false,
        dirty: false,
        ...failure,
      }).status,
    ).toBe(label);
  });
});

it("a failed save: «No se guardó» in red and «Reintentar»", () => {
  const state = editorSaveState({
    published: true,
    unpublishedChanges: false,
    busy: false,
    dirty: false,
    saveFailed: true,
  });
  expect(state.save).toEqual({
    kind: "button",
    label: "Reintentar",
    disabled: false,
    failed: true,
  });
  expect(state.failureLabel).toBe("No se guardó");
});
it("unconfirmed save keeps the manual «Guardar ahora»", () => {
  const state = editorSaveState({
    published: true,
    unpublishedChanges: false,
    busy: false,
    dirty: true,
    saveFailed: true,
    unconfirmed: true,
  });
  expect(state.save).toMatchObject({
    kind: "button",
    label: "Guardar ahora",
  });
});

it("keeps «sin confirmar» even with the edit still on screen", () => {
  const state = editorSaveState({
    published: true,
    unpublishedChanges: false,
    busy: false,
    dirty: true,
    saveFailed: true,
    unconfirmed: true,
  });
  expect(state.chip.label).toBe("Guardado sin confirmar");
});

it("drops the plain «Guardado» only when the chip already says it", () => {
  const base = { busy: false, dirty: false };
  expect(
    editorSaveState({ ...base, published: true, unpublishedChanges: false })
      .saveSaidByChip,
  ).toBe(true);
  expect(
    editorSaveState({ ...base, published: false, unpublishedChanges: false })
      .saveSaidByChip,
  ).toBe(false);
  expect(
    editorSaveState({ ...base, published: true, unpublishedChanges: true })
      .saveSaidByChip,
  ).toBe(false);
  expect(
    editorSaveState({
      ...base,
      published: true,
      unpublishedChanges: false,
      autosave: false,
    }).saveSaidByChip,
  ).toBe(false);
});
