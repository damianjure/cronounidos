import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  buildDayPrograms,
  dayOffer,
  type DayMeetingRow,
  type DayProgramRow,
} from "@/lib/worship/day";
import { DayProgramNotice } from "@/components/editor/creation-notices";
import { readNewMeetingSource } from "./helpers/editor-sources";

// Alabanza (S7) · «Si ese día no hay programa». Música deja un borrador con la
// actividad Alabanza puesta y, cuando Coordinación arma ese día, la pantalla de
// «Nueva reunión» le ofrece retomarlo en el editor que ya tiene, sin permiso
// nuevo y sin que queden dos reuniones. La decisión es una función pura; la
// lectura y el botón se verifican por su forma (abajo).
vi.mock("@/app/(interno)/cronograma/nueva/preview-actions", () => ({
  creationPreview: vi.fn(),
  meetingsOnDay: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.ComponentProps<"a">) =>
    React.createElement("a", props, children),
}));
vi.mock("@/app/(interno)/cronograma/actions", () => ({
  createMeeting: vi.fn(),
  baseAnswerSummary: vi.fn(),
  worshipDayOffer: vi.fn(),
}));
vi.mock("@/lib/rehearsal-actions", () => ({ createTeamRehearsal: vi.fn() }));

const WORSHIP_DRAFT = "00000000-0000-4000-8000-0000000000a1";
const OTHER_MEETING = "00000000-0000-4000-8000-0000000000b2";
const WORSHIP_TYPE = "00000000-0000-4000-8000-0000000000c3";

const program = (extra: Partial<DayProgramRow> = {}): DayProgramRow => ({
  id: WORSHIP_DRAFT,
  title: "Reunión de domingo",
  status: "draft",
  publishedRevisionId: null,
  draftRevisionId: "00000000-0000-4000-8000-0000000000d4",
  ownerTeamId: null,
  meetingTypeId: null,
  live: false,
  worshipBlock: true,
  ...extra,
});

describe("el borrador de Alabanza del día se ofrece para retomar", () => {
  it("ofrece retomar ese borrador con su título y el editor de esa reunión", () => {
    const offer = dayOffer([program()]);
    expect(offer).not.toBeNull();
    expect(offer?.kind).toBe("worship-draft");
    expect(offer?.heading).toBe("Ya hay un borrador de Alabanza para ese día");
    expect(offer?.title).toBe("Reunión de domingo");
    expect(offer?.action).toBe("Retomar ese borrador");
    expect(offer?.href).toBe(`/cronograma/${WORSHIP_DRAFT}`);
    expect(offer?.meetingId).toBe(WORSHIP_DRAFT);
  });

  it("el día sin reuniones no ofrece nada", () => {
    expect(dayOffer([])).toBeNull();
  });

  it("sin tipo elegido en el alta igual se ofrece", () => {
    const offer = dayOffer([program({ meetingTypeId: WORSHIP_TYPE })], null);
    expect(offer?.kind).toBe("worship-draft");
  });

  it("con el mismo tipo elegido se ofrece", () => {
    const offer = dayOffer(
      [program({ meetingTypeId: WORSHIP_TYPE })],
      WORSHIP_TYPE,
    );
    expect(offer?.kind).toBe("worship-draft");
  });
});

describe("solo un borrador de Alabanza se ofrece para retomar", () => {
  it("un borrador de Coordinación (sin la actividad Alabanza) no se retoma", () => {
    const offer = dayOffer([program({ worshipBlock: false })]);
    expect(offer?.kind).toBe("other-draft");
    expect(offer?.action).not.toBe("Retomar ese borrador");
    expect(offer?.heading).toBe("Ese día ya tiene un borrador");
    expect(offer?.href).toBe(`/cronograma/${WORSHIP_DRAFT}`);
  });

  it("un borrador de Alabanza de otro tipo no se retoma para este tipo", () => {
    const offer = dayOffer(
      [program({ meetingTypeId: WORSHIP_TYPE })],
      "00000000-0000-4000-8000-0000000000e5",
    );
    expect(offer?.kind).toBe("other-draft");
    expect(offer?.action).not.toBe("Retomar ese borrador");
  });

  it("una reunión publicada dice que el día ya tiene programa y ofrece abrirlo", () => {
    const offer = dayOffer([
      program({
        id: OTHER_MEETING,
        title: "Culto publicado",
        status: "published",
        publishedRevisionId: "00000000-0000-4000-8000-0000000000f6",
        draftRevisionId: null,
      }),
    ]);
    expect(offer?.kind).toBe("scheduled");
    expect(offer?.heading).toBe("Ese día ya tiene programa");
    expect(offer?.action).toBe("Abrir esa reunión");
    expect(offer?.href).toBe(`/cronograma/${OTHER_MEETING}`);
  });

  it("una reunión en vivo cuenta como programa ya armado, no como borrador", () => {
    const offer = dayOffer([
      program({
        id: OTHER_MEETING,
        status: "published",
        publishedRevisionId: "00000000-0000-4000-8000-0000000000f6",
        draftRevisionId: null,
        live: true,
        worshipBlock: false,
      }),
    ]);
    expect(offer?.kind).toBe("scheduled");
    expect(offer?.action).toBe("Abrir esa reunión");
  });

  it("un ensayo de equipo no se ofrece: es privado y no arma el día", () => {
    const offer = dayOffer([
      program({
        title: "Ensayo de Técnica",
        ownerTeamId: "00000000-0000-4000-8000-000000000017",
      }),
    ]);
    expect(offer).toBeNull();
  });

  it("una reunión cancelada no cuenta", () => {
    expect(dayOffer([program({ status: "cancelled" })])).toBeNull();
  });

  it("el borrador de Alabanza gana sobre otro programa del día", () => {
    const offer = dayOffer([
      program({
        id: OTHER_MEETING,
        status: "published",
        publishedRevisionId: "00000000-0000-4000-8000-0000000000f6",
        draftRevisionId: null,
        worshipBlock: false,
      }),
      program(),
    ]);
    expect(offer?.kind).toBe("worship-draft");
    expect(offer?.meetingId).toBe(WORSHIP_DRAFT);
  });
});

describe("el día se arma de sus filas, no de una corazonada", () => {
  const meeting = (extra: Partial<DayMeetingRow> = {}): DayMeetingRow => ({
    id: WORSHIP_DRAFT,
    title: "Reunión de domingo",
    status: "draft",
    published_revision_id: null,
    draft_revision_id: "00000000-0000-4000-8000-0000000000d4",
    owner_team_id: null,
    meeting_type_id: null,
    ...extra,
  });

  it("marca el bloque de Alabanza solo cuando la revisión vigente lo lleva", () => {
    const [draft] = buildDayPrograms({
      meetings: [meeting()],
      worshipRevisionIds: ["00000000-0000-4000-8000-0000000000d4"],
    });
    expect(draft.worshipBlock).toBe(true);
    expect(draft.draftRevisionId).toBe("00000000-0000-4000-8000-0000000000d4");
  });

  it("un borrador de otras actividades no lleva la marca", () => {
    const [draft] = buildDayPrograms({
      meetings: [meeting()],
      worshipRevisionIds: [],
    });
    expect(draft.worshipBlock).toBe(false);
  });

  it("la revisión vigente es el borrador si lo hay y, si no, la publicada", () => {
    const [published, draft] = buildDayPrograms({
      meetings: [
        meeting({
          status: "published",
          published_revision_id: "pub",
          draft_revision_id: "dft",
        }),
        meeting({
          status: "published",
          published_revision_id: "pub2",
          draft_revision_id: null,
        }),
      ],
      worshipRevisionIds: ["pub2"],
    });
    // Con borrador de edición manda el borrador (lo que se ve en el editor).
    expect(published.worshipBlock).toBe(false);
    expect(draft.worshipBlock).toBe(true);
  });

  it("en vivo sale de la tabla de la reunión en vivo", () => {
    const [first] = buildDayPrograms({
      meetings: [meeting()],
      liveMeetingIds: [WORSHIP_DRAFT],
    });
    expect(first.live).toBe(true);
  });
});

describe("retomar abre la reunión y no crea otra", () => {
  it("el aviso es un enlace al editor de ese borrador", () => {
    const offer = dayOffer([program()]);
    const html = renderToStaticMarkup(
      React.createElement(DayProgramNotice, { offer }),
    );
    expect(html).toContain("Ya hay un borrador de Alabanza para ese día");
    expect(html).toContain("Reunión de domingo");
    expect(html).toContain("Retomar ese borrador");
    expect(html).toContain(`href="/cronograma/${WORSHIP_DRAFT}"`);
    // Retomar es navegar: no hay un formulario ni un botón de envío adentro.
    expect(html).not.toContain("<form");
    expect(html).not.toContain('type="submit"');
  });

  it("el día publicado ofrece abrir el programa, no crear otro", () => {
    const html = renderToStaticMarkup(
      React.createElement(DayProgramNotice, {
        offer: dayOffer([
          program({
            id: OTHER_MEETING,
            status: "published",
            publishedRevisionId: "00000000-0000-4000-8000-0000000000f6",
            draftRevisionId: null,
          }),
        ]),
      }),
    );
    expect(html).toContain("Ese día ya tiene programa");
    expect(html).toContain(`href="/cronograma/${OTHER_MEETING}"`);
  });

  it("la aclaración va antes y el botón en su propio renglón", () => {
    const offer = dayOffer([program({ status: "published" })]);
    const html = renderToStaticMarkup(
      React.createElement(DayProgramNotice, { offer }),
    );
    expect(html).toContain('class="notice same-day"');
    expect(html).toMatch(
      new RegExp(
        `<p>${offer?.hint}</p><div class="same-day-actions"><a [^>]*>${offer?.action}</a></div>`,
      ),
    );
  });

  it("sin oferta no se dibuja nada", () => {
    expect(
      renderToStaticMarkup(
        React.createElement(DayProgramNotice, { offer: null }),
      ),
    ).toBe("");
  });
});

// La pantalla resuelve la oferta con la fecha que el formulario ya tiene y la
// acción solo lee con la misma puerta del alta: nada nuevo que permitir.
describe("la oferta se resuelve con la fecha del formulario y la puerta de siempre", () => {
  const read = (path: string) => readFileSync(path, "utf8");
  const actions = read("src/app/(interno)/cronograma/actions.ts");
  const start = actions.indexOf("export async function worshipDayOffer");
  const source =
    start < 0
      ? ""
      : actions.slice(start, actions.indexOf("\nexport ", start + 1));

  it("la acción de la oferta existe y no escribe nada", () => {
    expect(start).toBeGreaterThan(-1);
    expect(source).toMatch(/from\("meetings"\)/);
    expect(source).toMatch(/eq\("kind", "worship"\)/);
    for (const write of [".insert(", ".update(", ".delete(", ".rpc("])
      expect(source).not.toContain(write);
  });

  it("usa la puerta del editor: quien ya la pasa ve la oferta y nadie más", () => {
    expect(source).toMatch(/editorContext\(\)/);
    expect(source).not.toContain("accessContext(");
    expect(source).not.toContain("service_role");
  });

  it("el formulario pide la oferta con la fecha que ya tiene", () => {
    const form = readNewMeetingSource();
    expect(form).toMatch(/worshipDayOffer\(/);
    // Copying another meeting brings its own program: nothing is offered then.
    expect(form).toMatch(
      /\[\s*values\.date,\s*values\.meetingTypeId,\s*copying\s*\]/,
    );
    expect(form).toMatch(/<DayProgramNotice offer=\{/);
  });

  it("crear igual sigue igual: el alta de siempre no cambia", () => {
    const form = read("src/components/editor/new-meeting-form.tsx");
    // UX 1b: the form wraps the action to keep one id per attempt.
    expect(form).toMatch(/return await createMeeting\(previousState, data\)/);
    expect(form).toMatch(
      /pending\s*\? "Creando…"\s*: retrying\s*\? "Reintentar"\s*: `\$\{copying \? "Crear copia" : "Crear borrador"\}/,
    );
  });
});
