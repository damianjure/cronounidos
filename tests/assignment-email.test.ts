import { afterEach, expect, it, vi } from "vitest";
import { mailConfig } from "@/lib/feedback/email";
import {
  assignmentMail,
  processAssignmentEmails,
  type AssignmentMessage,
} from "@/lib/notifications/assignment-email";

const origin = "https://crono.example.invalid";
const base: AssignmentMessage = {
  kind: "assigned",
  meetingId: "90000000-0000-4000-8000-000000000300",
  title: "Reunión general",
  date: "2099-01-04",
  time: "10:00",
  roles: ["Media · Operador de stream"],
};
const config = {
  sender: "crono@example.invalid",
  origin,
  apiKey: "fictitious-api-key-only",
};
const job = {
  id: "90000000-0000-4000-8000-000000000001",
  leaseToken: "90000000-0000-4000-8000-000000000002",
  recipient: "ana@example.invalid",
  sender: config.sender,
  origin,
  message: base,
};
afterEach(() => vi.restoreAllMocks());

it("is off unless its own switch is on", () => {
  const env = {
    FEEDBACK_EMAIL_ENABLED: "true",
    FEEDBACK_FROM_EMAIL: config.sender,
    BREVO_API_KEY: config.apiKey,
    APP_URL: origin,
  };
  expect(mailConfig(env, "ASSIGNMENT_EMAIL_ENABLED")).toBeNull();
  expect(
    mailConfig(
      { ...env, ASSIGNMENT_EMAIL_ENABLED: "true" },
      "ASSIGNMENT_EMAIL_ENABLED",
    ),
  ).not.toBeNull();
});

it.each([
  [base, "Te asignaron: Reunión general", `${origin}/bandeja?tab=responder`],
  [
    { ...base, kind: "schedule_changed", previousDate: "2098-12-28" },
    "Cambió la fecha u hora: Reunión general",
    `${origin}/bandeja?tab=responder`,
  ],
  [
    { ...base, kind: "removed" },
    "Cambio en tu participación: Reunión general",
    `${origin}/bandeja?tab=leer`,
  ],
  [
    {
      ...base,
      kind: "planner_unavailable_response",
      person: "Ana Ficticia",
    },
    "Alguien se bajó: Reunión general",
    `${origin}/bandeja?tab=responder`,
  ],
  [
    { ...base, kind: "meeting_cancelled" },
    "Se canceló: Reunión general",
    `${origin}/bandeja?tab=leer`,
  ],
] as const)("writes plain Spanish mail: %#", (message, subject, link) => {
  const mail = assignmentMail(message as AssignmentMessage, origin);
  expect(mail.subject).toBe(subject);
  expect(mail.text).toContain("domingo, 4 de enero");
  expect(mail.text).toContain("10:00");
  expect(mail.text).toContain(link);
});

it("sends each claimed job once through the simulated provider", async () => {
  const fetcher = vi.fn(async () =>
    Response.json({ messageId: "fictitious" }, { status: 201 }),
  );
  const rpc = vi.fn(async (name: string) => ({
    data: name === "claim_assignment_emails" ? [job] : null,
    error: null,
  }));
  const summary = await processAssignmentEmails(rpc, config, 5, fetcher);
  expect(summary).toEqual({
    processed: 1,
    accepted: 1,
    deferred: 0,
    failed: 0,
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
  const body = JSON.parse(
    (fetcher.mock.calls[0] as unknown as [string, RequestInit])[1]
      .body as string,
  );
  expect(body.headers.idempotencyKey).toBe(job.id);
  expect(body.to).toEqual([{ email: job.recipient }]);
  expect(rpc).toHaveBeenCalledWith("finish_assignment_email", {
    p_id: job.id,
    p_lease: job.leaseToken,
    p_outcome: "accepted",
    p_message_id: "fictitious",
  });
});

it("never sends a job frozen for another sender", async () => {
  const fetcher = vi.fn();
  const rpc = vi.fn(async (name: string) => ({
    data:
      name === "claim_assignment_emails"
        ? [{ ...job, sender: "otro@example.invalid" }]
        : null,
    error: null,
  }));
  const summary = await processAssignmentEmails(rpc, config, 5, fetcher);
  expect(summary.deferred).toBe(1);
  expect(fetcher).not.toHaveBeenCalled();
});

it("ends every assignment mail with the link to choose which notices to get", () => {
  for (const kind of [
    "assigned",
    "schedule_changed",
    "removed",
    "planner_unavailable_response",
    "meeting_cancelled",
    "availability_asked",
  ] as const) {
    const { text } = assignmentMail({ ...base, kind }, origin);
    expect(
      text.endsWith(
        `Elegir qué avisos recibir: ${origin}/cuenta?abrir=notificaciones`,
      ),
    ).toBe(true);
  }
});
