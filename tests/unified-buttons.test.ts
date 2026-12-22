import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { cssValue } from "./helpers/css-rules";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/confirmation-actions", () => ({
  respondAssignments: vi.fn(),
  answerLiveReplacement: vi.fn(),
}));
vi.mock("@/app/(interno)/invitation-offer-actions", () => ({
  respondOffer: vi.fn(),
}));
vi.mock("@/app/(interno)/responsible-proposal-actions", () => ({
  respondResponsible: vi.fn(),
}));
vi.mock("@/lib/rehearsal-actions", () => ({
  respondRehearsalInvitation: vi.fn(),
}));
vi.mock("@/components/submit-button", () => ({
  SubmitButton: ({
    children,
    variant = "default",
  }: {
    children: import("react").ReactNode;
    variant?: string;
  }) =>
    createElement(
      "button",
      { className: variant === "default" ? "button-primary" : "other" },
      children,
    ),
}));
vi.mock("@/components/ui/use-back-dismiss", () => ({
  useBackDismiss: () => ({ retire: async () => undefined }),
}));
vi.mock("@/components/request-rows", () => ({ RequestRows: () => null }));

import { ResponseCard } from "@/components/inicio/response-card";
import { RehearsalInvites } from "@/components/rehearsal-invites";
import { ResponsibleProposals } from "@/components/responsible-proposals";
import { ProposalsPanel } from "@/components/respuestas/confirm-tab";

// DESIGN.md «Estándar de pantalla», rule 4 (approved 22/12/2026).
const css = readFileSync("src/app/globals.css", "utf8");

describe("one button measure", () => {
  it.each([
    ["min-height", "var(--size-touch)"],
    ["padding", "var(--space-1) var(--space-4)"],
    ["border-radius", "var(--radius-sm)"],
    ["font-size", "var(--text-md)"],
    ["font-weight", "var(--weight-strong)"],
  ])(".button %s", (prop, value) => {
    expect(cssValue(".button", prop)).toBe(value);
  });

  it("has no screen-level vertical padding that would break 44 px", () => {
    expect(css).not.toContain("--space-button-compact");
  });

  it("leaves the live screens as they were", () => {
    expect(cssValue(":where([data-force-dark]) .button", "padding")).toBe(
      "var(--space-3) var(--space-4)",
    );
    expect(cssValue(":where([data-force-dark]) .button", "font-size")).toBe(
      "inherit",
    );
  });

  it("gives «Pedir puestos» a 44 px touch area", () => {
    const link = ".editor-team-posts > .title-action";
    expect(cssValue(link, "min-height")).toBe("var(--size-touch)");
    expect(cssValue(link, "display")).toBe("inline-flex");
  });
});

const primaries = (html: string) => html.match(/button-primary/g) ?? [];

const offer = {
  id: "00000000-0000-4000-8000-000000000001",
  team_id: "00000000-0000-4000-8000-000000000040",
  team: "Sonido",
  level: "collaborator" as const,
  invited_by: "Ana Ficticia",
  expires_at: "2099-12-01T00:00:00Z",
};
const rehearsal = (n: number) => ({
  invitation_id: `00000000-0000-4000-8000-00000000001${n}`,
  meeting_id: "00000000-0000-4000-8000-000000000020",
  title: "Ensayo ficticio",
  date: "2099-12-10",
  start_local_time: "19:00:00",
  previous_date: null,
  team_name: "Música",
  owner_team_name: "Alabanza",
});
const proposal = (n: number) => ({
  id: `00000000-0000-4000-8000-00000000003${n}`,
  team: "Jóvenes",
  proposedBy: null,
});

describe("only the first invitation has the filled button", () => {
  it("in a list of rehearsals or proposals", () => {
    const rehearsals = renderToStaticMarkup(
      createElement(RehearsalInvites, {
        invites: [rehearsal(1), rehearsal(2)],
      }),
    );
    expect(primaries(rehearsals)).toHaveLength(1);
    const proposals = renderToStaticMarkup(
      createElement(ResponsibleProposals, {
        proposals: [proposal(1), proposal(2)],
      }),
    );
    expect(primaries(proposals)).toHaveLength(1);
  });

  it("none when another card of the screen already has it", () => {
    for (const node of [
      createElement(RehearsalInvites, {
        invites: [rehearsal(1)],
        lead: false,
      }),
      createElement(ResponsibleProposals, {
        proposals: [proposal(1)],
        lead: false,
      }),
      createElement(ProposalsPanel, {
        proposals: [
          { id: "p", title: "Culto ficticio", date: "2099-12-10" } as never,
        ],
        lead: false,
      }),
    ])
      expect(primaries(renderToStaticMarkup(node))).toHaveLength(0);
  });

  it("across the invitations of Inicio's card", () => {
    const html = renderToStaticMarkup(
      ResponseCard({
        invitationCount: 2,
        proposals: [proposal(1)],
        offers: [offer],
        accepted: 0,
        requests: [],
        children: null,
      }),
    );
    expect(primaries(html)).toHaveLength(1);
  });
});
