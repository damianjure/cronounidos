import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  DRAFT_KEY_PREFIX,
  clearDraft,
  draftKey,
  readDraft,
  reconcileDraft,
  sendFailureMessage,
  withoutFields,
  saveDraft,
  sweepDrafts,
  type DraftStorage,
} from "@/lib/form-draft";

function fakeStorage(): DraftStorage & { dump(): Record<string, string> } {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

const fields: [string, string][] = [
  ["body", "Necesitamos dos micrófonos"],
  ["team", "a"],
  ["team", "b"],
];

describe("form-draft", () => {
  it("la clave lleva el usuario y el formulario", () => {
    expect(draftKey("u1", "pedidos")).toBe("crono:draft:u1:pedidos");
    expect(draftKey("u1", "pedidos").startsWith(DRAFT_KEY_PREFIX)).toBe(true);
    expect(draftKey("u1", "notas")).not.toBe(draftKey("u2", "notas"));
  });

  it("guarda y lee el borrador solo del mismo usuario", () => {
    const s = fakeStorage();
    saveDraft(s, "u1", "notas", fields);
    expect(readDraft(s, "u1", "notas")).toEqual(fields);
    expect(readDraft(s, "u2", "notas")).toBeNull();
    expect(readDraft(s, "u1", "pedidos")).toBeNull();
  });

  it("clearDraft borra solo el borrador propio", () => {
    const s = fakeStorage();
    saveDraft(s, "u1", "notas", fields);
    saveDraft(s, "u2", "notas", fields);
    clearDraft(s, "u1", "notas");
    expect(readDraft(s, "u1", "notas")).toBeNull();
    expect(readDraft(s, "u2", "notas")).not.toBeNull();
  });

  it("sweepDrafts borra todas las claves de borrador y nada más", () => {
    const s = fakeStorage();
    saveDraft(s, "u1", "notas", fields);
    saveDraft(s, "u2", "pedidos", fields);
    saveDraft(s, "u3", "notas", fields);
    s.setItem("otra-cosa", "x");
    sweepDrafts(s);
    expect(Object.keys(s.dump())).toEqual(["otra-cosa"]);
  });

  it("sweepDrafts no falla sin almacén o con el almacén roto", () => {
    expect(() => sweepDrafts(null)).not.toThrow();
    const broken = {
      length: 1,
      key: () => {
        throw new Error("denied");
      },
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    };
    expect(() => sweepDrafts(broken)).not.toThrow();
  });

  it("un borrador corrupto se ignora", () => {
    const s = fakeStorage();
    s.setItem(draftKey("u1", "notas"), "{no es json");
    expect(readDraft(s, "u1", "notas")).toBeNull();
    s.setItem(draftKey("u1", "notas"), JSON.stringify({ a: 1 }));
    expect(readDraft(s, "u1", "notas")).toBeNull();
  });

  it("reconcileDraft devuelve el borrador tras un error y lo borra tras el éxito", () => {
    const s = fakeStorage();
    saveDraft(s, "u1", "pedidos", fields);
    expect(reconcileDraft(s, "u1", "pedidos", true)).toEqual(fields);
    expect(readDraft(s, "u1", "pedidos")).not.toBeNull();
    expect(reconcileDraft(s, "u1", "pedidos", false)).toBeNull();
    expect(readDraft(s, "u1", "pedidos")).toBeNull();
  });

  it("el texto nunca viaja en la URL: ni acciones ni formulario lo ponen en el redirect", () => {
    for (const file of [
      "src/app/(interno)/notas/actions.ts",
      "src/app/(interno)/pedidos/actions.ts",
    ]) {
      const src = readFileSync(file, "utf8");
      expect(src).not.toMatch(/redirect\([^)]*(body|text)=/);
    }
    const form = readFileSync("src/components/draft-form.tsx", "utf8");
    expect(form).not.toMatch(
      /router\.(push|replace)|location\.(href|assign|replace)/,
    );
  });

  it("el cierre de sesión barre los borradores", () => {
    const src = readFileSync("src/components/logout-cleanup.tsx", "utf8");
    expect(src).toMatch(/sweepDrafts\(sessionStorage\)/);
  });

  it("notas y pedidos usan el formulario con borrador", () => {
    for (const file of [
      "src/components/notes/new-note-form.tsx",
      "src/components/requests/new-request-form.tsx",
    ]) {
      expect(readFileSync(file, "utf8")).toMatch(/<DraftForm/);
    }
  });
});

describe("fallos de envío (draft-form)", () => {
  it("un fallo de envío conserva el borrador; solo un envío bueno lo borra", () => {
    const s = fakeStorage();
    saveDraft(s, "u1", "notas", fields);
    // Sin ?error pero con mensaje de fallo: el texto sigue guardado.
    expect(reconcileDraft(s, "u1", "notas", false, true)).toEqual(fields);
    expect(readDraft(s, "u1", "notas")).toEqual(fields);
    // Envío bueno (sin error ni fallo): se borra.
    expect(reconcileDraft(s, "u1", "notas", false, false)).toBeNull();
    expect(readDraft(s, "u1", "notas")).toBeNull();
  });
  it("el mensaje distingue falta de conexión de una falla del servidor", () => {
    const offline = sendFailureMessage({
      onLine: false,
      error: new Error("x"),
    });
    const fetchFail = sendFailureMessage({
      onLine: true,
      error: new TypeError("Failed to fetch"),
    });
    const server = sendFailureMessage({
      onLine: true,
      error: new Error("boom"),
    });
    expect(offline).toMatch(/conexión/);
    expect(fetchFail).toBe(offline);
    expect(server).not.toMatch(/conexión/);
    expect(server).toMatch(/lo escrito sigue acá/);
  });
  it("withoutFields saca los campos por nombre", () => {
    expect(
      withoutFields(
        [
          ["a", "1"],
          ["clave", "x"],
          ["b", "2"],
        ],
        new Set(["clave"]),
      ),
    ).toEqual([
      ["a", "1"],
      ["b", "2"],
    ]);
  });
  it("draft-form usa unstable_rethrow, excluye type=password y guarda ante fallo", () => {
    const source = readFileSync("src/components/draft-form.tsx", "utf8");
    expect(source).toMatch(/unstable_rethrow/);
    expect(source).not.toMatch(/next\/dist/);
    expect(source).toMatch(/type === "password"/);
    expect(source).toMatch(/reconcileDraft\([^)]*Boolean\(message\)/s);
  });
});
