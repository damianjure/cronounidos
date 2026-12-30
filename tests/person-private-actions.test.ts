import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));

import {
  savePersonBirthday,
  savePersonNote,
} from "@/app/(interno)/personas/[id]/private-actions";
import {
  PersonBirthdayForm,
  PersonNoteForm,
} from "@/components/personas/person-private-forms";
import { DB_ERRORS, type DbErrorKey } from "@/lib/db-errors";

const person = "00000000-0000-4000-8000-000000000001";
const form = (values: Record<string, string>) => {
  const f = new FormData();
  f.set("personId", person);
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
};
const fails = (key: DbErrorKey) =>
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: DB_ERRORS[key].code, message: "x" },
  });
const note = (values: Record<string, string>) =>
  savePersonNote({ message: "" }, form(values));
const birthday = (values: Record<string, string>) =>
  savePersonBirthday({ message: "" }, form(values));

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ data: null, error: null });
});

describe("saving the internal note", () => {
  it("sends what the form was opened with, with plain line breaks", async () => {
    const r = await note({ note: " Nueva\r\nlínea ", expected: "Vieja\r\nl" });
    expect(m.rpc).toHaveBeenCalledWith("set_person_note_guarded", {
      p_org: "org",
      p_person: person,
      p_note: "Nueva\nlínea",
      p_expected: "Vieja\nl",
    });
    expect(r).toEqual({
      ok: true,
      expected: "Nueva\nlínea",
      message: "Nota guardada.",
    });
    expect(m.revalidate).toHaveBeenCalledWith(`/personas/${person}`);
  });
  it("an emptied note is deleted and says so", async () => {
    expect(await note({ note: "  ", expected: "Vieja" })).toMatchObject({
      ok: true,
      expected: "",
      message: "Nota borrada.",
    });
  });
  it("without what was on screen it writes nothing", async () => {
    expect((await note({ note: "" })).ok).toBeUndefined();
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("281 characters never reach the database", async () => {
    const r = await note({ note: "x".repeat(281), expected: "" });
    expect(r.fieldErrors?.note).toContain("280");
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("a change made meanwhile is told, and the old value is still what it expects", async () => {
    fails("personDataChanged");
    const r = await note({ note: "Mía", expected: "Vieja" });
    expect(r.ok).toBeUndefined();
    expect(r.message).toContain("otra persona lo cambió");
    expect(r.expected).toBe("Vieja");
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("a refusal and a dead connection never claim success", async () => {
    fails("forbidden");
    expect((await note({ note: "x", expected: "" })).message).toContain(
      "permiso",
    );
    m.rpc.mockRejectedValue(new Error("network"));
    expect((await note({ note: "x", expected: "" })).message).toContain(
      "Tus datos siguen acá",
    );
    m.access.mockResolvedValue({ state: "pending" });
    expect((await note({ note: "x", expected: "" })).message).toContain(
      "Tu sesión venció",
    );
  });
});

describe("saving the birthday of the ficha", () => {
  const old = '{"day":14,"month":3,"year":null}';
  it("sends the new one and the one on screen", async () => {
    const r = await birthday({
      day: "2",
      month: "7",
      year: "1990",
      expected: old,
    });
    expect(m.rpc).toHaveBeenCalledWith("set_person_birthday_guarded", {
      p_org: "org",
      p_person: person,
      p_day: 2,
      p_month: 7,
      p_year: 1990,
      p_expected_day: 14,
      p_expected_month: 3,
      p_expected_year: null,
    });
    expect(r).toMatchObject({
      ok: true,
      expected: '{"day":2,"month":7,"year":1990}',
    });
  });
  it("everything empty deletes it; half a date does not", async () => {
    expect(
      await birthday({ day: "", month: "", year: "", expected: old }),
    ).toMatchObject({ ok: true, message: "Cumpleaños borrado.", expected: "" });
    m.rpc.mockClear();
    for (const bad of [
      { day: "2", month: "", year: "" },
      { day: "31", month: "2", year: "" },
      { day: "", month: "", year: "1990" },
      { day: "x", month: "2", year: "" },
    ])
      expect(
        (await birthday({ ...bad, expected: "" })).fieldErrors?.birthday,
        JSON.stringify(bad),
      ).toBeTruthy();
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("without a readable «what was on screen» it writes nothing", async () => {
    for (const expected of ["{", '{"day":40,"month":1}'])
      expect(
        (await birthday({ day: "2", month: "7", year: "", expected })).ok,
      ).toBeUndefined();
    expect((await birthday({ day: "2", month: "7" })).ok).toBeUndefined();
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("the one the person typed in their account stays", async () => {
    fails("birthdayFromAccount");
    const r = await birthday({ day: "2", month: "7", year: "", expected: "" });
    expect(r.ok).toBeUndefined();
    expect(r.message).toContain("ya cargó su cumpleaños");
  });
});

describe("the forms", () => {
  it("carry the value they were opened with", () => {
    const noteHtml = renderToStaticMarkup(
      createElement(PersonNoteForm, { personId: person, note: "Hola" }),
    );
    expect(noteHtml).toMatch(/name="expected"[^>]*value="Hola"/);
    expect(noteHtml).toMatch(/<textarea[^>]*>Hola<\/textarea>/);
    const html = renderToStaticMarkup(
      createElement(PersonBirthdayForm, {
        personId: person,
        birthday: { day: 14, month: 3, year: null },
      }),
    );
    expect(html).toContain(
      'value="{&quot;day&quot;:14,&quot;month&quot;:3,&quot;year&quot;:null}"',
    );
    expect(html).toMatch(/<option value="3" selected="">marzo<\/option>/);
    expect(html).toMatch(/name="year"[^>]*value=""/);
  });
});
