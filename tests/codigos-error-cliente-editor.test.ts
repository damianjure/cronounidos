// PR C, grupo 1 (editor, publicación y versión): cada decisión que antes miraba
// el texto del error de la base ahora lee el código. Se prueba con el código
// (migración aplicada) y con el texto viejo (respaldo vivo): el resultado
// visible es el mismo.
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ rpc: vi.fn(), access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
  unstable_rethrow: (error: unknown) => {
    throw error;
  },
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/editor/server", () => {
  const context = async () => ({
    orgId: "org",
    client: { rpc: m.rpc, from: unreadableTable },
  });
  return { editorContext: context, meetingEditorContext: context };
});
import { z } from "zod";
import { readableError } from "@/lib/editor/model";
import { cancelErrorMessage } from "@/lib/editor/cancel-message";
import { readCierreSection } from "@/lib/cierre-read";
import { sendObservation } from "@/app/(interno)/cronograma/[id]/observacion/actions";
import { setCierreParticipation } from "@/app/(interno)/cronograma/[id]/cierre/attendance-actions";
import {
  createMeeting,
  loadPublishCheck,
} from "@/app/(interno)/cronograma/actions";
import type { DbErrorKey } from "@/lib/db-errors";
import { unreadableTable } from "./helpers/unreadable-table";
import { dbErrorVariants, otherDbError } from "./helpers/db-error-variants";

const meeting = "11111111-1111-4111-8111-111111111111";
const team = "22222222-2222-4222-8222-222222222222";
const person = "33333333-3333-4333-8333-333333333333";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  m.rpc.mockReset();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
});

describe("readableError (editor/model.ts)", () => {
  const cases: [DbErrorKey, RegExp][] = [
    ["versionConflict", /Otra persona modificó la reunión/],
    ["publishPermissionRequired", /No tenés permiso para publicar/],
    ["reviewOutOfDate", /cambió después de enviarse a revisión/],
    ["draftRevisionRequired", /./],
    ["noPendingReview", /Ya no hay cambios pendientes de revisión/],
    ["forbidden", /No tenés permisos suficientes para editar/],
    ["personUnavailable", /marcó que no está disponible/],
  ];
  for (const [key, expected] of cases)
    for (const { label, error } of dbErrorVariants(key))
      it(`${key} por ${label}`, () => {
        expect(readableError(error)).toMatch(expected);
        // y no cae en el mensaje genérico
        expect(readableError(error)).not.toMatch(
          /^No se pudo guardar\. Se restauró/,
        );
      });
  it("un error ajeno sigue en el mensaje genérico", () => {
    expect(readableError(otherDbError)).toMatch(
      /^No se pudo guardar\. Se restauró/,
    );
  });
});

describe("cancelErrorMessage (editor/cancel-message.ts)", () => {
  for (const { label, error } of dbErrorVariants("meetingClosed"))
    it(`reunión cerrada por ${label}`, () =>
      expect(cancelErrorMessage(error)).toMatch(
        /ya estaba cerrada o cancelada/,
      ));
  for (const { label, error } of dbErrorVariants("liveRevisionFrozen"))
    it(`ya empezó en vivo por ${label}`, () =>
      expect(cancelErrorMessage(error)).toMatch(/ya empezó en vivo/));
  it("un error ajeno dice que revise permisos o cambios", () =>
    expect(cancelErrorMessage(otherDbError)).toMatch(/No se pudo cancelar/));
});

describe("readCierreSection (cierre-read.ts)", () => {
  const read = (error: { code?: string; message: string }) =>
    readCierreSection(async () => ({ data: null, error }), z.object({}));
  for (const { label, error } of dbErrorVariants("forbidden"))
    it(`sin permiso por ${label} → forbidden`, async () =>
      expect(await read(error as { message: string })).toEqual({
        kind: "forbidden",
      }));
  it("un error ajeno → failure", async () =>
    expect(await read(otherDbError)).toEqual({ kind: "failure" }));
});

describe("sendObservation (observacion/actions.ts)", () => {
  const send = () =>
    sendObservation(form({ meetingId: meeting, body: "Falta un micrófono" }));
  const base = `/cronograma/${meeting}/observacion`;
  const cases: [DbErrorKey, string][] = [
    ["meetingClosed", "cerrada"],
    ["forbidden", "permiso"],
  ];
  for (const [key, flag] of cases)
    for (const { label, error } of dbErrorVariants(key))
      it(`${key} por ${label} → ?error=${flag}`, async () => {
        m.rpc.mockResolvedValue({ error });
        await expect(send()).rejects.toThrow(`${base}?error=${flag}`);
      });
  it("un error ajeno → ?error=guardar", async () => {
    m.rpc.mockResolvedValue({ error: otherDbError });
    await expect(send()).rejects.toThrow(`${base}?error=guardar`);
  });
});

describe("setCierreParticipation (cierre/attendance-actions.ts)", () => {
  const save = () =>
    setCierreParticipation(
      form({
        meetingId: meeting,
        teamId: team,
        personId: person,
        state: "partial",
      }),
    );
  for (const { label, error } of dbErrorVariants("forbidden"))
    it(`sin permiso por ${label}`, async () => {
      m.rpc.mockResolvedValue({ error });
      expect(await save()).toEqual({
        message: "No tenés permiso para corregir esta participación.",
      });
    });
  it("un error ajeno → mensaje genérico", async () => {
    m.rpc.mockResolvedValue({ error: otherDbError });
    expect(await save()).toEqual({
      message:
        "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    });
  });
});

describe("loadPublishCheck (cronograma/actions.ts)", () => {
  const summary = {
    recipients: 3,
    positions: { unassigned: 1, pending: 2, criticalUnassigned: 0 },
  };
  const answers = (summaryError: unknown, clashes: unknown) =>
    m.rpc.mockImplementation(async (name: string) =>
      name === "get_staffing_conflicts"
        ? clashes
        : summaryError
          ? { data: null, error: summaryError }
          : { data: summary, error: null },
    );
  for (const { label, error } of dbErrorVariants("forbidden")) {
    it(`sin permiso de planificar por ${label} → «forbidden»`, async () => {
      answers(error, { data: null, error });
      expect((await loadPublishCheck(meeting)).preview).toEqual({
        ok: false,
        message: "forbidden",
      });
    });
    it(`sin permiso para ver solapamientos por ${label} → no los inventa`, async () => {
      answers(null, { data: null, error });
      expect((await loadPublishCheck(meeting)).preview).toEqual({
        ok: true,
        preview: summary,
      });
    });
  }
  it("un error ajeno en los solapamientos pide reintentar", async () => {
    answers(null, { data: null, error: otherDbError });
    expect((await loadPublishCheck(meeting)).preview).toMatchObject({
      ok: false,
    });
  });
});

describe("createMeeting: por qué no se creó (cronograma/actions.ts)", () => {
  const create = async (error: unknown, extra: Record<string, string> = {}) => {
    m.rpc.mockImplementation(async (fn: string) =>
      fn === "meeting_time_overlaps" || fn === "template_past_deadlines"
        ? { data: [], error: null }
        : { data: null, error },
    );
    return createMeeting(
      { message: "" },
      form({
        title: "Reunión",
        date: "2029-11-04",
        startLocalTime: "10:00",
        ...extra,
      }),
    );
  };
  for (const { label, error } of dbErrorVariants("seriesArchived"))
    it(`serie archivada por ${label}`, async () => {
      const r = await create(error, { seriesName: "Vieja" });
      expect(r.fieldErrors).toHaveProperty("seriesName");
      expect(r.fieldErrors?.seriesName).toMatch(/archivada/);
    });
  const cases: [DbErrorKey, RegExp][] = [
    ["pastDeadline", /plazos de la plantilla ya pasaron/],
    ["invalidDeadline", /fecha límite no puede haber pasado/],
    ["retryInputChanged", /ya creó una reunión con otros datos/],
    ["forbidden", /No tenés permisos suficientes para editar/],
  ];
  for (const [key, expected] of cases)
    for (const { label, error } of dbErrorVariants(key))
      it(`${key} por ${label}`, async () => {
        const r = await create(error);
        expect(r.message).toMatch(expected);
        if (key === "pastDeadline" || key === "invalidDeadline")
          expect(r.fieldErrors).toHaveProperty("pastDue");
      });
  it("un error ajeno dice que no se guardó nada", async () => {
    const r = await create(otherDbError);
    expect(r.message).not.toMatch(
      /plazos de la plantilla|fecha límite|otros datos|permisos suficientes/,
    );
    expect(r.fieldErrors).not.toHaveProperty("pastDue");
  });
});
