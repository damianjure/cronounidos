import { describe, expect, it } from "vitest";
import {
  assignmentNotice,
  noticeLink,
  noticeText,
} from "@/lib/notifications/model";

const base = {
  id: "11111111-1111-4111-8111-111111111111",
  assignment_id: null,
  meeting_id: "22222222-2222-4222-8222-222222222222",
  created_at: "2026-10-28T12:00:00Z",
  read_at: null,
};
const parse = (kind: string, payload: object) =>
  assignmentNotice.parse({
    ...base,
    kind,
    payload_json: {
      title: "Celebración",
      date: "2026-11-01",
      time: "10:00",
      ...payload,
    },
  });

describe("avisos de repertorio, material y pedidos", () => {
  it("detalla canciones agregadas, quitadas y cambiadas al volver a compartir", () => {
    const t = noticeText(
      parse("repertoire_shared", {
        reshared: true,
        added: ["Tres"],
        removed: ["Dos"],
        changed: ["Uno"],
      }),
    );
    expect(t.title).toBe("Música actualizó el setlist compartido");
    expect(t.detail).toContain("Agregadas: Tres");
    expect(t.detail).toContain("Quitadas: Dos");
    expect(t.detail).toContain("Cambiadas: Uno");
  });
  it("avisa al Responsable del equipo reiniciada qué cambió y a dónde ir", () => {
    const n = parse("area_reset", {
      team: "Multimedia",
      added: ["Tres"],
      removed: ["Dos"],
      playlistChanged: true,
    });
    const t = noticeText(n);
    expect(t.title).toBe(
      "Multimedia volvió a Pendiente por un cambio de setlist",
    );
    expect(t.detail).toContain("Agregadas: Tres");
    expect(t.detail).toContain("Quitadas: Dos");
    expect(t.detail).toContain("Cambió la playlist");
    expect(noticeLink("area_reset", base.meeting_id)?.href).toBe(
      `/repertorio/${base.meeting_id}`,
    );
  });
  it("la primera vez avisa que hay setlist compartido", () => {
    const t = noticeText(
      parse("repertoire_shared", {
        reshared: false,
        added: ["Uno", "Dos"],
        removed: [],
        changed: [],
      }),
    );
    expect(t.title).toBe("Música compartió el setlist");
    expect(t.detail).toContain("Uno, Dos");
  });
  it("«alabanza habilitada» dice cuántas canciones hay y cuántas no tienen letra", () => {
    const many = noticeText(
      parse("alabanza_habilitada", { songsCount: 9, lyricsMissing: 2 }),
    );
    expect(many.title).toBe("Música habilitó la alabanza");
    expect(many.detail).toContain("9 canciones");
    expect(many.detail).toContain("2 sin letra");
    expect(many.detail).toContain("1 de noviembre de 2026");
    const one = noticeText(
      parse("alabanza_habilitada", { songsCount: 1, lyricsMissing: 0 }),
    );
    expect(one.detail).toContain("1 canción");
    expect(one.detail).toContain("todas con letra");
    // Lleva al repertorio: lo que Multimedia ya lee, sin letra en el aviso.
    expect(noticeLink("alabanza_habilitada", base.meeting_id)).toEqual({
      href: `/repertorio/${base.meeting_id}`,
      label: "Ver setlist",
    });
  });
  it("el recordatorio de letras dice cuántas faltan y lleva a cargarlas", () => {
    const many = noticeText(
      parse("lyrics_missing_reminder", { songsCount: 5, lyricsMissing: 3 }),
    );
    expect(many.title).toBe("Faltan letras para la reunión");
    expect(many.detail).toContain("3 canciones sin letra");
    expect(many.detail).toContain("1 de noviembre de 2026");
    const one = noticeText(
      parse("lyrics_missing_reminder", { songsCount: 5, lyricsMissing: 1 }),
    );
    expect(one.detail).toContain("1 canción sin letra");
    expect(noticeLink("lyrics_missing_reminder", base.meeting_id)).toEqual({
      href: `/repertorio/${base.meeting_id}`,
      label: "Cargar letras",
    });
  });
  it("material nuevo o modificado para Multimedia", () => {
    expect(
      noticeText(
        parse("material_new", { activity: "Alabanza", reshared: false }),
      ).title,
    ).toBe("Material nuevo en Alabanza");
    expect(
      noticeText(
        parse("material_new", { activity: "Alabanza", reshared: true }),
      ).title,
    ).toBe("Cambió el material de Alabanza");
  });
  it("pedido recibido y respondido", () => {
    const got = noticeText(
      parse("request_received", {
        person: "Ana",
        message: "Necesitamos la letra",
        team: "Multimedia",
      }),
    );
    expect(got.title).toBe("Ana te hizo un pedido");
    expect(got.detail).toContain("Necesitamos la letra");
    const ans = noticeText(
      parse("request_answered", {
        person: "Beto",
        message: "Va el jueves",
        requestId: "33333333-3333-4333-8333-333333333333",
      }),
    );
    expect(ans.title).toBe("Beto respondió tu pedido");
    expect(ans.detail).toContain("Va el jueves");
  });
});

describe("destino de los avisos nuevos", () => {
  const m = "22222222-2222-4222-8222-222222222222";
  it("lleva al repertorio, al material o a los pedidos", () => {
    expect(noticeLink("repertoire_shared", m)).toEqual({
      href: `/repertorio/${m}`,
      label: "Ver setlist",
    });
    expect(noticeLink("material_new", m)).toEqual({
      href: `/material/${m}`,
      label: "Ver material",
    });
    // The request waits in «Responder»; its answer is read in «Enviado».
    expect(noticeLink("request_received", m)).toEqual({
      href: "/bandeja?tab=responder",
      label: "Ver pedidos",
    });
    expect(noticeLink("request_answered", m)).toEqual({
      href: "/bandeja?tab=enviado",
      label: "Ver pedidos",
    });
    // The notice says which request: Enviado opens on it.
    const requestId = "33333333-3333-4333-8333-333333333333";
    expect(noticeLink("request_answered", m, null, { requestId })?.href).toBe(
      `/bandeja?tab=enviado#pedido-${requestId}`,
    );
    expect(noticeLink("assigned", m)).toBeNull();
  });
});
