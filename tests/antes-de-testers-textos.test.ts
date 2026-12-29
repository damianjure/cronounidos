// Texts approved by the owner on 26/12/2026 (odd/tasks/antes-de-testers.md, T5b).
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  cookie: vi.fn(),
  form: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: m.cookie }) }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { profile_completed_at: null, birth_date: null },
          }),
        }),
      }),
    }),
  }),
}));
vi.mock("@/lib/profile-photo", () => ({ avatarUrls: async () => new Map() }));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
vi.mock("@/app/completar-perfil/actions", () => ({ completeProfile: vi.fn() }));
vi.mock("@/app/(interno)/notas/actions", () => ({ sendNote: vi.fn() }));
vi.mock("@/app/(interno)/pedidos/actions", () => ({ answerRequest: vi.fn() }));
vi.mock("@/components/profile-form", () => ({
  ProfileForm: (props: Record<string, unknown>) => {
    m.form(props);
    return null;
  },
}));
vi.mock("@/components/team-choice", () => ({ TeamChoice: () => null }));

import CompleteProfile from "../src/app/completar-perfil/page";
import { NewNoteSheet } from "@/components/notes/new-note-form";
import { RequestItem } from "@/components/requests/request-item";
import { TeamCoverageHead } from "@/components/meeting/personas-summary";
import { staffingMessages } from "@/lib/staffing/model";
import { dayOffer } from "@/lib/worship/day";
import { personLabel } from "@/lib/people-label";

const source = (path: string) => readFileSync(path, "utf8");

describe("S8: who came by a team link is not reviewed", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    m.access.mockResolvedValue({
      state: "pending",
      membership: "none",
      user: { id: "u", app_metadata: {} },
    });
  });
  const render = async () =>
    renderToStaticMarkup(
      await CompleteProfile({ searchParams: Promise.resolve({}) }),
    );

  it("with a link it only says the data can be changed", async () => {
    m.cookie.mockReturnValue({ value: "a".repeat(64) });
    const html = await render();
    expect(html).toContain(">Podés cambiarlos después.<");
    expect(html).not.toContain("Admin los revisa");
    expect(m.form.mock.calls[0][0].inReview).toBe(false);
  });

  it("without a link keeps today's texts", async () => {
    const html = await render();
    expect(html).toContain("Admin los revisa. Podés cambiarlos después.");
    expect(m.form.mock.calls[0][0].inReview).toBe(true);
  });
});

describe("S14: a repeated name is told apart by its team", () => {
  const all = [{ name: "Juan Pérez" }, { name: "Juan Pérez" }, { name: "Ana" }];
  it("adds the team only when the name repeats", () => {
    expect(personLabel("Juan Pérez", all, ["Alabanza"])).toBe(
      "Juan Pérez · Alabanza",
    );
    expect(personLabel("Ana", all, ["Alabanza"])).toBe("Ana");
    expect(personLabel("Juan Pérez", all, [])).toBe("Juan Pérez");
  });
});

describe("S17: a received request says who sends it", () => {
  const request = {
    id: "r",
    meetingId: "m",
    meetingTitle: "Culto dominical",
    date: "2099-01-04",
    body: "¿Pueden proyectar?",
    state: "pending" as const,
    answer: null,
    sender: "Ana López",
    to: "Multimedia",
    answeredBy: null,
    canAnswer: true,
  };
  const render = (over: object, folder: "me-piden" | "pedi" = "me-piden") =>
    renderToStaticMarkup(
      h(RequestItem, { request: { ...request, ...over }, folder }),
    ).replaceAll("<!-- -->", "");

  it("names the sender", () => {
    expect(render({})).toContain(
      "De Ana López para Multimedia · Culto dominical",
    );
  });
  it("keeps «Para» without a sender and for one's own request", () => {
    for (const over of [{ sender: null }, { mine: true, alone: true }]) {
      const html = render(over);
      expect(html).toContain("<small>Para Multimedia · Culto dominical");
      expect(html).not.toContain("De ");
    }
  });
});

describe("S21: «Nueva nota» writes first and folds the mentions", () => {
  it("orders Nota, Para, Reunión and a folded «Mencionar a»", () => {
    const html = renderToStaticMarkup(
      h(NewNoteSheet, {
        userId: "u",
        data: {
          canSend: true,
          teams: [{ id: "t", name: "Música" }],
          teamsTruncated: false,
          meetings: [],
          reach: [],
          candidates: [{ userId: "a", name: "Ana", teams: ["Música"] }],
        },
      }),
    );
    const at = (text: string) => {
      const i = html.indexOf(text);
      expect(i, text).toBeGreaterThan(-1);
      return i;
    };
    expect(at('name="body"')).toBeLessThan(at(">Para</legend>"));
    expect(at(">Para</legend>")).toBeLessThan(at('name="meetingId"'));
    expect(at('name="meetingId"')).toBeLessThan(at("<details"));
    expect(html).toContain(
      '<details class="fold-form"><summary>Mencionar a (opcional)</summary>',
    );
    const fold = html.slice(at("<details"), at("</details>"));
    expect(fold).toContain('name="mention"');
    expect(fold).toContain("Con menciones, solo la leen");
  });
});

describe("S23: approved texts", () => {
  const team = {
    id: "t",
    name: "Cámara",
    total: 2,
    confirmed: 0,
    open: [{ role: "Cámara" }],
  };
  const head = renderToStaticMarkup(
    h(TeamCoverageHead, { team: team as never }),
  ).replaceAll("<!-- -->", "");

  it("«Nadie confirmó», and «0 de 2» is not read with «confirmados» again", () => {
    expect(head).toContain("Nadie confirmó");
    expect(head).toContain("0 de 2");
    expect(head).not.toContain("confirmados");
  });
  it("speaks of assigning without a gender", () => {
    expect(staffingMessages.disponibilidad).toBe(
      "No está disponible ese día. Para asignar igual, escribí el motivo.",
    );
    expect(source("src/components/meeting/assign-picker.tsx")).toContain(
      'label="Motivo para asignar igual"',
    );
    expect(source("src/components/team/team-availability.tsx")).toContain(
      "Podés asignar igual, con un motivo.",
    );
  });
  it("another draft of the day just says where it opens", () => {
    const offer = dayOffer([
      {
        id: "m",
        title: "Borrador",
        status: "draft",
        publishedRevisionId: null,
        draftRevisionId: "d",
        ownerTeamId: null,
        meetingTypeId: null,
        live: false,
        worshipBlock: false,
      },
    ]);
    expect(offer?.hint).toBe("Se abre en el editor.");
  });
  it("announces the added activity without a gender", () => {
    expect(source("src/components/editor/quick-add.tsx")).toContain(
      "setAnnounce(`Se agregó «${clean}» al final.`);",
    );
  });
});
