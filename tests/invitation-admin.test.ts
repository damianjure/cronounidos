import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  confirms: [] as unknown[],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireAccess: m.access,
  requireAdmin: vi.fn(),
}));
vi.mock("@/lib/directory-invitation", () => ({
  sendDirectoryInvitation: vi.fn(),
}));
vi.mock("@/components/confirm-form", () => ({
  ConfirmForm: (props: { confirm: unknown; children: ReactNode }) => {
    m.confirms.push(props.confirm);
    return createElement("form", null, props.children);
  },
}));
import {
  cancelDirectoryInvitation,
  renewDirectoryInvitation,
} from "../src/app/(interno)/administracion/inline-actions";
import {
  DirectoryRequestControls,
  InvitationActions,
} from "../src/components/directory/access-forms";

const id = "92000000-0000-4000-8000-000000000001";
const form = (requestId: string = id) => {
  const f = new FormData();
  f.set("requestId", requestId);
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ data: true, error: null });
});

it("cancel and renew call their function with the organization from the session, never the form", async () => {
  const f = form();
  f.set("orgId", "attacker-org");
  expect(await cancelDirectoryInvitation({ message: "" }, f)).toMatchObject({
    ok: true,
  });
  expect(m.rpc).toHaveBeenCalledWith("cancel_directory_invitation", {
    p_org: "org",
    p_request: id,
  });
  expect(await renewDirectoryInvitation({ message: "" }, form())).toMatchObject(
    {
      ok: true,
      message: expect.stringContaining("30 días"),
    },
  );
  expect(m.rpc).toHaveBeenLastCalledWith("renew_directory_invitation", {
    p_org: "org",
    p_request: id,
  });
});
it("an invalid request id, a signed-out caller or a refusal never claims success", async () => {
  expect(
    (await cancelDirectoryInvitation({ message: "" }, form("x"))).ok,
  ).not.toBe(true);
  expect(m.rpc).not.toHaveBeenCalled();
  m.access.mockResolvedValue({ state: "pending" });
  expect((await renewDirectoryInvitation({ message: "" }, form())).ok).not.toBe(
    true,
  );
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  const r = await cancelDirectoryInvitation({ message: "" }, form());
  expect(r.ok).not.toBe(true);
  expect(JSON.stringify(r)).not.toContain("Forbidden");
  m.rpc.mockResolvedValue({ data: false, error: null });
  expect((await renewDirectoryInvitation({ message: "" }, form())).ok).not.toBe(
    true,
  );
});
it("the buttons for a live invitation, and the message for a cancelled one", () => {
  const html = renderToStaticMarkup(createElement(InvitationActions, { id }));
  expect(html).toContain("Renovar 30 días");
  expect(html).toContain("Cancelar invitación");
  // Cancelling cannot be undone, so it asks first; renewing does not.
  expect(m.confirms).toEqual([
    expect.objectContaining({
      title: "¿Cancelar la invitación?",
      confirmLabel: "Cancelar invitación",
      cancelLabel: "Volver",
      destructive: true,
    }),
  ]);
  expect(html.match(/name="requestId"/g)).toHaveLength(2);
  const cancelled = renderToStaticMarkup(
    createElement(DirectoryRequestControls, {
      id,
      email: "a@example.invalid",
      status: "cancelled",
      userKnown: true,
      summary: "Ana",
    }),
  );
  expect(cancelled).toContain("Invitación cancelada");
  expect(cancelled).not.toContain("<button");
});
it("explains the mark of what is required only where a field has it", () => {
  const html = (status: "draft" | "pending") =>
    renderToStaticMarkup(
      createElement(DirectoryRequestControls, {
        id,
        email: "a@example.invalid",
        status,
        userKnown: true,
        summary: "Ana",
      }),
    );
  expect(html("draft")).toContain("obligatori");
  expect(html("pending")).not.toContain("obligatori");
});
