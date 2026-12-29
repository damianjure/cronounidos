import { expect, it, vi } from "vitest";
import { MAIL_KINDS, type MailKind } from "@/lib/mail/kinds";
import { outboxMail, processMailOutbox } from "@/lib/mail/outbox";

const origin = "https://crono.example.invalid";
const config = {
  sender: "crono@example.invalid",
  origin,
  apiKey: "fictitious-api-key-only",
};
const page = (title: string) => ({
  preheader: title,
  kicker: "Prueba",
  title,
  blocks: [{ kind: "p" as const, text: "Cuerpo de prueba." }],
  action: null,
});
// Test kinds: they exist only here.
const kinds: Record<string, MailKind> = {
  test_account: {
    class: "account",
    render: () => ({ subject: "Cuenta", text: "Texto", page: page("Cuenta") }),
  },
  test_notice: {
    class: "notice",
    render: (p) => {
      if (!p || typeof p !== "object" || !("n" in p)) throw new Error("bad");
      return { subject: "Aviso", text: "Texto", page: page("Aviso") };
    },
  },
};
const job = (kind: string, cls: string, payload: unknown = {}) => ({
  id: "92000000-0000-4000-8000-000000000001",
  leaseToken: "92000000-0000-4000-8000-000000000002",
  recipient: "ana@example.invalid",
  sender: config.sender,
  origin,
  kind,
  class: cls,
  payload,
});
const rpcFor = (jobs: unknown[]) =>
  vi.fn(async (name: string) => ({
    data: name === "claim_mail_emails" ? jobs : null,
    error: null,
  }));
const created = () =>
  vi.fn(async () =>
    Response.json({ messageId: "fictitious" }, { status: 201 }),
  ) as unknown as typeof fetch;

it("ships the kinds of tanda 2 (account), tanda 3, 4 and 5 (notice) and tanda 6 (bulk), avisos tanda 1, 2 and 3 (notice) and nothing else", () => {
  expect(Object.keys(MAIL_KINDS).sort()).toEqual([
    "account_approved",
    "assignment_no_answer",
    "days",
    "google_identity",
    "invitation_expired",
    "invitation_expiring",
    "meeting_reminder",
    "request",
    "review",
    "team_cancelled",
    "team_left_posts",
    "team_pending",
    "team_published",
    "week",
  ]);
  const classes = Object.fromEntries(
    Object.entries(MAIL_KINDS).map(([k, v]) => [k, v.class]),
  );
  expect(classes).toEqual({
    account_approved: "account",
    assignment_no_answer: "notice",
    days: "bulk",
    google_identity: "account",
    invitation_expired: "notice",
    invitation_expiring: "account",
    meeting_reminder: "notice",
    team_cancelled: "notice",
    team_left_posts: "notice",
    team_pending: "notice",
    team_published: "notice",
    review: "notice",
    request: "notice",
    week: "bulk",
  });
});

it("hands the recipient address to the kind", () => {
  const seen = vi.fn();
  const spy: MailKind = {
    class: "account",
    render: (_p, _o, recipient) => {
      seen(recipient);
      return { subject: "S", text: "T", page: page("S") };
    },
  };
  outboxMail(spy, {}, origin, "account", "ana@example.invalid");
  expect(seen).toHaveBeenCalledWith("ana@example.invalid");
});

it("account mail has no link to the mute list; notices and bulk keep it", () => {
  const account = outboxMail(kinds.test_account, {}, origin, "account");
  const notice = outboxMail(kinds.test_notice, { n: 1 }, origin, "notice");
  for (const mail of [account, notice]) expect(mail.subject).toBeTruthy();
  expect(account.text).not.toContain("Elegir qué avisos recibir");
  expect(account.html).not.toContain("Elegir qué avisos recibir");
  expect(notice.text).toContain(
    `Elegir qué avisos recibir: ${origin}/cuenta?abrir=notificaciones`,
  );
  expect(notice.html).toContain("Elegir qué avisos recibir");
});

it("claims the classes it is asked for, sends, and closes the job", async () => {
  const fetcher = created();
  const rpc = rpcFor([job("test_account", "account")]);
  const summary = await processMailOutbox(
    rpc,
    config,
    ["account"],
    3,
    kinds,
    fetcher,
  );
  expect(summary).toEqual({
    processed: 1,
    accepted: 1,
    deferred: 0,
    failed: 0,
  });
  expect(rpc).toHaveBeenCalledWith("claim_mail_emails", {
    p_sender: config.sender,
    p_origin: origin,
    p_limit: 3,
    p_classes: ["account"],
  });
  const body = JSON.parse(
    (fetcher as unknown as { mock: { calls: [string, RequestInit][] } }).mock
      .calls[0][1].body as string,
  );
  expect(body.headers.idempotencyKey).toBe(job("a", "account").id);
  expect(rpc).toHaveBeenCalledWith("finish_mail_email", {
    p_id: job("a", "account").id,
    p_lease: job("a", "account").leaseToken,
    p_outcome: "accepted",
    p_message_id: "fictitious",
  });
});

it("a provider failure is reported back for retry, not lost", async () => {
  const fetcher = vi.fn(
    async () => new Response("", { status: 503 }),
  ) as unknown as typeof fetch;
  const rpc = rpcFor([job("test_notice", "notice", { n: 1 })]);
  expect(
    await processMailOutbox(rpc, config, ["notice"], 5, kinds, fetcher),
  ).toEqual({ processed: 1, accepted: 0, deferred: 1, failed: 0 });
  expect(rpc).toHaveBeenCalledWith(
    "finish_mail_email",
    expect.objectContaining({ p_outcome: "retry" }),
  );
});

it("never sends an unknown kind, a bad payload, or a class the database does not agree on", async () => {
  for (const bad of [
    job("not_registered", "notice"),
    job("test_notice", "notice", null),
    job("test_notice", "bulk", { n: 1 }),
  ]) {
    const fetcher = vi.fn();
    const rpc = rpcFor([bad]);
    expect(
      await processMailOutbox(
        rpc,
        config,
        ["notice", "bulk"],
        5,
        kinds,
        fetcher as unknown as typeof fetch,
      ),
    ).toEqual({ processed: 1, accepted: 0, deferred: 0, failed: 1 });
    expect(fetcher).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith(
      "finish_mail_email",
      expect.objectContaining({ p_outcome: "rejected" }),
    );
  }
});

it("never sends a job frozen for another sender", async () => {
  const fetcher = vi.fn();
  const rpc = rpcFor([
    { ...job("test_account", "account"), sender: "otro@example.invalid" },
  ]);
  await processMailOutbox(
    rpc,
    config,
    ["account"],
    5,
    kinds,
    fetcher as unknown as typeof fetch,
  );
  expect(fetcher).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledWith(
    "finish_mail_email",
    expect.objectContaining({ p_outcome: "configuration_changed" }),
  );
});

it("stops the batch when the provider rejects the key or the credit", async () => {
  const rpc = rpcFor([
    job("test_account", "account"),
    job("test_account", "account"),
  ]);
  const fetcher = vi.fn(
    async () => new Response("{}", { status: 402 }),
  ) as unknown as typeof fetch;
  expect(
    await processMailOutbox(rpc, config, ["account"], 5, kinds, fetcher),
  ).toEqual({
    processed: 2,
    accepted: 0,
    deferred: 2,
    failed: 0,
    providerBlocked: true,
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(
    (rpc.mock.calls as unknown as [string, { p_outcome?: string }][])
      .slice(1)
      .map((c) => c[1].p_outcome),
  ).toEqual(["provider_blocked", "provider_blocked"]);
});
