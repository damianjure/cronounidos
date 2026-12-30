import { globSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Next travels its redirects as thrown errors: those must keep travelling.
vi.mock("next/navigation", () => ({
  unstable_rethrow: (error: unknown) => {
    if ((error as { digest?: string })?.digest?.startsWith("NEXT_"))
      throw error;
  },
}));
import { keepOnFailure, saveFailureMessage } from "@/lib/keep-on-failure";

const form = new FormData();
const offline = async () => {
  throw new TypeError("Failed to fetch");
};

describe("a save that never got an answer", () => {
  it("answers the form instead of throwing, and says what to do", async () => {
    const save = keepOnFailure<{ message: string }>(offline);
    await expect(save({ message: "" }, form)).resolves.toMatchObject({
      ok: false,
      message: "No se guardó. Revisá tu conexión: lo que escribiste sigue acá.",
    });
  });

  it("does not blame the connection when the server failed", () => {
    expect(saveFailureMessage(new Error("500"), true)).toBe(
      "No se guardó por un problema nuestro. Lo que escribiste sigue acá. Reintentá en un momento.",
    );
    expect(saveFailureMessage(new Error("500"), false)).toContain("conexión");
  });

  it("keeps the first step already stored, so a retry does not repeat it", async () => {
    const save = keepOnFailure<{ message: string; savedId?: string }>(offline);
    await expect(
      save({ message: "", savedId: "a1" }, form),
    ).resolves.toMatchObject({ savedId: "a1" });
  });

  it("drops the old field errors and the old «saved»", async () => {
    const save = keepOnFailure<{
      message: string;
      ok?: boolean;
      fieldErrors?: Record<string, string>;
    }>(offline);
    const after = await save(
      { message: "Guardado", ok: true, fieldErrors: { name: "Falta" } },
      form,
    );
    expect(after.ok).toBe(false);
    expect(after.fieldErrors).toBeUndefined();
  });

  it("lets the redirect of a good save through", async () => {
    const redirect = Object.assign(new Error("r"), { digest: "NEXT_REDIRECT" });
    const save = keepOnFailure<{ message: string }>(async () => {
      throw redirect;
    });
    await expect(save({ message: "" }, form)).rejects.toBe(redirect);
  });

  it("gives back the answer of the action untouched", async () => {
    const save = keepOnFailure<{ message: string }>(async () => ({
      message: "Falta el título.",
    }));
    await expect(save({ message: "" }, form)).resolves.toEqual({
      message: "Falta el título.",
    });
  });
});

// Walk of 29/12/2026: without connection the whole page was replaced and what
// was typed was lost. No DOM here, so every form is checked on the source.
const VISIBLE =
  /<textarea|<select|<input\b(?![^>]*type="hidden")|<(?:\w*Fields?|Checkbox|\w*Picker|Textarea|Input)\b/;

/** Forms sent by a server action, with something to fill in, left unguarded. */
function unguarded(source: string) {
  const guarded = source.includes("keepOnFailure");
  const stateful = new Set(
    [...source.matchAll(/const \[\w*, (\w+)[^\]]*\] = useActionState/g)].map(
      (m) => m[1],
    ),
  );
  return [...source.matchAll(/<form\b[\s\S]*?<\/form>/g)].flatMap(([block]) => {
    const action = /^<form\b[^<]*?\baction=\{(\w+)\}/.exec(block)?.[1];
    if (!action || !VISIBLE.test(block)) return [];
    return stateful.has(action) && guarded ? [] : [action];
  });
}

describe("every form where something is written survives a failed send", () => {
  it("finds a form that would lose the text", () => {
    expect(
      unguarded('<form action={save}><textarea name="note" /></form>'),
    ).toEqual(["save"]);
    expect(
      unguarded('<form action={go}><input type="hidden" name="id" /></form>'),
    ).toEqual([]);
  });

  it.each(["keep-form", "side-form"])("%s answers a failed send", (name) => {
    expect(readFileSync(`src/components/${name}.tsx`, "utf8")).toContain(
      "keepOnFailure<",
    );
  });

  // «Cancelar tarea» and «Eliminar tarea» ask first and carry a reason.
  it("the form that asks first is one of them", () => {
    const source = readFileSync("src/components/confirm-form.tsx", "utf8");
    expect(source).toContain("<KeepForm");
    expect(source).not.toMatch(/<form\b/);
  });

  it("no screen is left with one", () => {
    const left = globSync("src/**/*.tsx")
      .filter((file) => !/(keep|side)-form\.tsx$/.test(file))
      .flatMap((file) =>
        unguarded(readFileSync(file, "utf8")).map((name) => `${file} ${name}`),
      );
    expect(left).toEqual([]);
  });
});
