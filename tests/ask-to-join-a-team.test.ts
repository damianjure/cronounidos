import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Ficha 7 (owner, 29/12/2026) on screen. Fictitious data only.
const m = vi.hoisted(() => ({ rpc: vi.fn(), revalidate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({ state: "approved", client: { rpc: m.rpc } }),
  accessContext: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ serverClient: vi.fn() }));
import { resolveTeamRequest } from "@/app/(interno)/team-request-actions";
import { JoinRequestCard } from "@/components/team-request-inbox";
import { TeamRequestForm } from "@/components/team-request-form";
import { responderMessages } from "@/lib/bandeja-mensajes";
import {
  noticeLink,
  noticeText,
  parseNoticeList,
} from "@/lib/notifications/model";
import { teamChoiceRows } from "@/lib/team-request";
import { loadJoinRequestsToAnswer } from "@/lib/team-request-inbox";

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const teams = [
  { id: id(1), name: "Música" },
  { id: id(2), name: "Sonido" },
  { id: id(3), name: "Cámara" },
  { id: id(4), name: "Letras" },
];
const info = {
  orgId: "o",
  offered: [id(3)],
  member: [id(1)],
  requested: [id(2)],
  teams,
};
beforeEach(() => vi.clearAllMocks());

describe("Mi cuenta", () => {
  it("each team says where the request is; a no wins over what was offered", () => {
    const rows = teamChoiceRows({
      ...info,
      declined: [id(3)],
      waiting: { [id(2)]: ["Paula"] },
    });
    expect(rows.map((r) => [r.name, r.state, r.status])).toEqual([
      ["Música", "member", undefined],
      ["Sonido", "checked", "Esperando a Paula"],
      ["Cámara", "declined", "No por ahora"],
      ["Letras", "unchecked", undefined],
    ]);
  });
  it("says who answers when nobody or several lead the team, or when it is not known", () => {
    const status = (waiting?: Record<string, string[]>) =>
      teamChoiceRows({ ...info, waiting }).find((r) => r.id === id(2))!.status;
    expect(status({ [id(2)]: [] })).toBe("Esperando a Admin");
    expect(status({ [id(2)]: ["Paula", "Leo"] })).toBe(
      "Esperando a Paula o Leo",
    );
    expect(status()).toBe("Esperando respuesta");
  });
  it("draws the state and «Volver a pedir» only after a no", () => {
    const html = renderToStaticMarkup(
      createElement(TeamRequestForm, {
        rows: teamChoiceRows({
          ...info,
          declined: [id(3)],
          waiting: { [id(2)]: ["Paula"] },
        }),
      }),
    );
    expect(html).toContain("Esperando a Paula");
    expect(html).toContain("No por ahora");
    expect(html.match(/Volver a pedir/g)).toHaveLength(1);
    const box = (n: number) =>
      html.match(new RegExp(`<input[^>]*value="${id(n)}"[^>]*>`))![0];
    expect(box(2)).toContain("checked");
    // Sending the form for another team must not ask this one again.
    expect(box(3)).not.toContain("checked");
  });
  it("the notice opens that part of the account", () => {
    expect(readFileSync("src/app/cuenta/page.tsx", "utf8")).toMatch(
      /id="account-teams"[\s\S]{0,200}openOnLoad=\{params\.abrir === "equipos"\}/,
    );
  });
});

describe("the answer in Leer", () => {
  const notice = (kind: string, payload: Record<string, unknown>) => {
    const [n] = parseNoticeList([
      {
        id: id(9),
        kind,
        assignment_id: null,
        meeting_id: null,
        payload_json: { title: "", date: "2026-12-29", ...payload },
        created_at: "2026-12-29T12:00:00+00:00",
        read_at: null,
      },
    ]);
    return {
      ...noticeText(n),
      href: noticeLink(n.kind, null, null, n.payload_json)?.href,
    };
  };
  const mine = { mine: true, team: "Sonido", person: "Paula Ferreyra" };
  it("no and yes", () => {
    expect(notice("join_request_declined", mine)).toEqual({
      title: "Sonido no te suma por ahora",
      detail: "Respondió Paula Ferreyra. Podés volver a pedirlo.",
      href: "/cuenta?abrir=equipos",
    });
    expect(notice("join_request_accepted", mine)).toEqual({
      title: "Ya sos parte de Sonido",
      detail: "Respondió Paula Ferreyra",
      href: "/cuenta?abrir=equipos",
    });
  });
  it("without the name of who answered, the rest still reads well", () => {
    expect(
      notice("join_request_declined", { mine: true, team: "Sonido" }).detail,
    ).toBe("Podés volver a pedirlo.");
  });
});

describe("Bandeja › Responder", () => {
  const request = {
    id: id(5),
    personName: "Tomás Benítez",
    teamId: id(2),
    teamName: "Sonido",
    askedBy: null,
    note: "Quiero aprender la consola",
  };
  it("draws who, the team, the note and both answers", () => {
    const html = renderToStaticMarkup(
      createElement(JoinRequestCard, { request }),
    );
    expect(html).toContain("Tomás Benítez quiere sumarse a Sonido");
    expect(html).toContain("«Quiero aprender la consola»");
    expect(html).toMatch(/value="approve"[^>]*>Aprobar/);
    expect(html).toMatch(/value="reject"[^>]*>Rechazar/);
    expect(html).toContain('name="volver" value="bandeja"');
  });
  it("asked by another Responsable, it says who asks", () => {
    const html = renderToStaticMarkup(
      createElement(JoinRequestCard, {
        request: { ...request, askedBy: "Carla Ríos", note: null },
      }),
    );
    expect(html).toContain("Carla Ríos pide sumar a Tomás Benítez a Sonido");
    expect(html).not.toContain("«");
  });
  it("reads the list and a failure is never an empty list", async () => {
    const client = { rpc: m.rpc } as never;
    m.rpc.mockResolvedValue({ data: [request], error: null });
    expect(await loadJoinRequestsToAnswer(client, "org")).toEqual({
      rows: [request],
      error: false,
    });
    expect(m.rpc).toHaveBeenCalledWith("join_requests_to_answer", {
      p_org: "org",
    });
    m.rpc.mockResolvedValue({ data: null, error: { message: "x" } });
    expect((await loadJoinRequestsToAnswer(client, "org")).error).toBe(true);
    m.rpc.mockRejectedValue(new Error("network"));
    expect((await loadJoinRequestsToAnswer(client, "org")).error).toBe(true);
  });

  const form = (decision: string, volver?: string) => {
    const f = new FormData();
    f.set("request", id(5));
    f.set("decision", decision);
    if (volver) f.set("volver", volver);
    return f;
  };
  it.each([
    ["approve", "sumar", "Solicitud aprobada. Le avisamos a quien la pidió."],
    [
      "reject",
      "no-sumar",
      "Solicitud rechazada. Le avisamos a quien la pidió.",
    ],
  ])("%s from the Bandeja says so on the same list", async (d, ok, text) => {
    m.rpc.mockResolvedValue({ error: null });
    await expect(resolveTeamRequest({}, form(d, "bandeja"))).rejects.toThrow(
      `redirect:/bandeja?tab=responder&ok=${ok}`,
    );
    expect(m.rpc).toHaveBeenCalledWith("resolve_team_request", {
      p_request: id(5),
      p_approve: d === "approve",
    });
    expect(responderMessages({ ok }, []).ok).toBe(text);
  });
  it("from Equipo it stays there, and the Bandeja is refreshed too", async () => {
    m.rpc.mockResolvedValue({ error: null });
    expect((await resolveTeamRequest({}, form("reject"))).success).toBeTruthy();
    expect(m.revalidate).toHaveBeenCalledWith("/bandeja");
    // Only that word leads anywhere: never an address from the form.
    expect(
      (await resolveTeamRequest({}, form("reject", "https://x.invalid")))
        .success,
    ).toBeTruthy();
  });
  it("a refused answer stays on the card", async () => {
    m.rpc.mockResolvedValue({ error: { message: "Request already decided" } });
    expect(
      (await resolveTeamRequest({}, form("approve", "bandeja"))).error,
    ).toBeTruthy();
  });
});
